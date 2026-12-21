import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { canAccessQuotation } from "@/lib/quotations/access";
import { hasAppliedUpliftSlab } from "@/lib/quotations/selling-price.service";
import { QuotationRevisionModel } from "@/models/QuotationRevision";
import { Quotation } from "@/models/Quotation";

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
    const revisions = await QuotationRevisionModel.find({ quotationRoot: rootId })
      .sort({ revision: 1 })
      .lean();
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
      if (actor.role === "ADMIN") {
        result.sellingPriceSnapshot = snapshot.sellingPriceSnapshot;
        result.costingSnapshotId = snapshot.costingSnapshot;
        result.finalSellingPrice = snapshot.finalSellingPrice;
      } else if (
        snapshot.finalSellingPrice !== undefined &&
        hasAppliedUpliftSlab(snapshot.sellingPriceSnapshot)
      ) {
        result.finalSellingPrice = snapshot.finalSellingPrice;
      }
      return result;
    });
    return NextResponse.json({ revisions: history });
  } catch (error) {
    return handleApiError(error);
  }
}
