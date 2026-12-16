import { isValidObjectId, Types } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { quotationReviewSchema } from "@/lib/quotations/schemas";
import { Quotation } from "@/models/Quotation";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser("ADMIN");
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    const parsed = quotationReviewSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;
    await connectToDatabase();
    const quotation = await Quotation.findById(id);
    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    if (quotation.status !== "PENDING_APPROVAL") {
      return NextResponse.json(
        { error: "Only quotations pending approval can be reviewed." },
        { status: 409 },
      );
    }
    const now = new Date();
    quotation.status = parsed.data.decision;
    quotation.reviewedAt = now;
    quotation.updatedBy = new Types.ObjectId(actor.id);
    if (parsed.data.decision === "APPROVED") {
      quotation.approvedBy = new Types.ObjectId(actor.id);
      quotation.rejectedBy = undefined;
      quotation.rejectionReason = undefined;
    } else {
      quotation.rejectedBy = new Types.ObjectId(actor.id);
      quotation.rejectionReason = parsed.data.reason;
      quotation.approvedBy = undefined;
    }
    quotation.statusHistory.push({
      status: parsed.data.decision,
      action: parsed.data.decision === "APPROVED" ? "Approved" : "Rejected",
      actor: new Types.ObjectId(actor.id),
      reason: parsed.data.reason,
      at: now,
    });
    await quotation.save();
    await writeAuditLog({
      actorId: actor.id,
      action: `quotation.${parsed.data.decision.toLowerCase()}`,
      entityType: "Quotation",
      entityId: quotation._id.toString(),
      details: { reason: parsed.data.reason },
    });
    return NextResponse.json({
      quotation: {
        _id: quotation._id.toString(),
        quotationNumber: quotation.quotationNumber,
        status: quotation.status,
        reviewedAt: quotation.reviewedAt,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
