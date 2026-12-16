import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { pricingConfigurationSchema } from "@/lib/costing/schemas";
import { createQuotationCopy } from "@/lib/quotations/revision.service";
import { canAccessQuotation } from "@/lib/quotations/access";
import { Quotation } from "@/models/Quotation";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";

type RouteContext = { params: Promise<{ id: string }> };
export async function POST(_request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    await connectToDatabase();
    const quotation = await Quotation.findById(id);
    if (!quotation || !canAccessQuotation(quotation, actor.id, actor.role)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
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
      "DUPLICATE",
      "",
      pricing?.success ? pricing.data.sellingPrice.approvalRequired : true,
    );
    await writeAuditLog({
      actorId: actor.id,
      action: "quotation.duplicated",
      entityType: "Quotation",
      entityId: copy._id.toString(),
      details: { sourceQuotation: quotation.quotationNumber },
    });
    return NextResponse.json(
      {
        quotation: {
          _id: copy._id,
          quotationNumber: copy.quotationNumber,
          status: copy.status,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
