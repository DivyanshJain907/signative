import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { pricingConfigurationSchema } from "@/lib/costing/schemas";
import { createQuotationCopy } from "@/lib/quotations/revision.service";
import { quotationRevisionSchema } from "@/lib/quotations/schemas";
import { Quotation } from "@/models/Quotation";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    const parsed = quotationRevisionSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;
    await connectToDatabase();
    const quotation = await Quotation.findById(id);
    if (
      !quotation ||
      (actor.role !== "ADMIN" &&
        quotation.createdBy.toString() !== actor.id)
    ) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    if (!["PENDING_APPROVAL", "APPROVED", "SENT_TO_CLIENT", "ACCEPTED"].includes(quotation.status)) {
      return NextResponse.json(
        { error: "Only priced or client-submitted quotations can be revised." },
        { status: 409 },
      );
    }
    const activePricing = await PricingConfigurationModel.findOne({
      isActive: true,
    })
      .select("configuration")
      .lean();
    const pricing = activePricing
      ? pricingConfigurationSchema.safeParse(activePricing.configuration)
      : null;
    if (activePricing && pricing && !pricing.success) {
      return NextResponse.json(
        { error: "The active pricing configuration must be reviewed by an administrator." },
        { status: 409 },
      );
    }
    const copy = await createQuotationCopy(
      quotation,
      actor.id,
      "REVISION",
      parsed.data.changeSummary,
      pricing?.success ? pricing.data.sellingPrice.approvalRequired : true,
    );
    await writeAuditLog({
      actorId: actor.id,
      action: "quotation.revised",
      entityType: "Quotation",
      entityId: copy._id,
      details: {
        sourceQuotation: quotation.quotationNumber,
        revision: copy.revision,
        changeSummary: parsed.data.changeSummary,
      },
    });
    return NextResponse.json(
      {
        quotation: {
          _id: copy._id,
          quotationNumber: copy.quotationNumber,
          status: copy.status,
          revision: copy.revision,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
