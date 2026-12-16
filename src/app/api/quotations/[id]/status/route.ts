import { isValidObjectId, Types } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { quotationStatusSchema } from "@/lib/quotations/schemas";
import { Quotation } from "@/models/Quotation";

type RouteContext = { params: Promise<{ id: string }> };

const transitions: Record<string, string[]> = {
  APPROVED: ["SENT_TO_CLIENT", "EXPIRED"],
  SENT_TO_CLIENT: ["ACCEPTED", "DECLINED", "EXPIRED"],
};

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser("ADMIN");
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    const parsed = quotationStatusSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;
    await connectToDatabase();
    const quotation = await Quotation.findById(id);
    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    if (!transitions[quotation.status]?.includes(parsed.data.status)) {
      return NextResponse.json(
        { error: `Cannot change status from ${quotation.status} to ${parsed.data.status}.` },
        { status: 409 },
      );
    }
    const now = new Date();
    quotation.status = parsed.data.status;
    quotation.updatedBy = new Types.ObjectId(actor.id);
    quotation.statusHistory.push({
      status: parsed.data.status,
      action: parsed.data.status.replaceAll("_", " "),
      actor: new Types.ObjectId(actor.id),
      reason: parsed.data.reason,
      at: now,
    });
    await quotation.save();
    await writeAuditLog({
      actorId: actor.id,
      action: `quotation.${parsed.data.status.toLowerCase()}`,
      entityType: "Quotation",
      entityId: quotation._id.toString(),
      details: { reason: parsed.data.reason },
    });
    return NextResponse.json({
      quotation: {
        _id: quotation._id.toString(),
        quotationNumber: quotation.quotationNumber,
        status: quotation.status,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
