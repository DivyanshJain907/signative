import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { pricingConfigurationSchema } from "@/lib/costing/schemas";
import { canAccessQuotation } from "@/lib/quotations/access";
import { QuotationRevisionModel } from "@/models/QuotationRevision";
import { Quotation } from "@/models/Quotation";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";

type RouteContext = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    await connectToDatabase();
    const current = await Quotation.findById(id)
      .select("rootQuotation createdBy permittedViewers")
      .lean();
    if (!current || !canAccessQuotation(current, actor.id, actor.role)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    const rootId = current.rootQuotation?.toString() ?? id;
    const [revisions, activePricing] = await Promise.all([
      QuotationRevisionModel.find({ quotationRoot: rootId })
        .sort({ revision: 1 })
        .lean(),
      actor.role === "EMPLOYEE"
        ? PricingConfigurationModel.findOne({ isActive: true })
            .select("configuration")
            .lean()
        : Promise.resolve(null),
    ]);
    const parsed = activePricing
      ? pricingConfigurationSchema.safeParse(activePricing.configuration)
      : null;
    const canSeePrice =
      actor.role === "ADMIN" ||
      (parsed?.success === true &&
        parsed.data.sellingPrice.employeeCanViewSellingPrice);
    const history = revisions.map((revision) => {
      const snapshot = revision.snapshot as Record<string, unknown>;
      const result: Record<string, unknown> = {
        revision: revision.revision,
        quotationNumber: snapshot.quotationNumber,
        client: snapshot.clientSnapshot,
        product: snapshot.productSnapshot,
        status: snapshot.status,
        changedBy: revision.changedBy.toString(),
        changeSummary: revision.changeSummary,
        createdAt: revision.createdAt,
      };
      if (canSeePrice) result.finalSellingPrice = snapshot.finalSellingPrice;
      if (actor.role === "ADMIN") {
        result.sellingPriceSnapshot = snapshot.sellingPriceSnapshot;
        result.costingSnapshotId = snapshot.costingSnapshot;
      }
      return result;
    });
    return NextResponse.json({ revisions: history });
  } catch (error) {
    return handleApiError(error);
  }
}
