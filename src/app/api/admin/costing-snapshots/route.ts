import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { CostingSnapshotModel } from "@/models/costing/CostingSnapshot";

export async function GET() {
  try {
    await requireUser("ADMIN");
    await connectToDatabase();
    const snapshots = await CostingSnapshotModel.find()
      .populate("quotation", "quotationNumber")
      .populate("employee", "name username")
      .populate("pricingConfiguration", "version name")
      .sort({ calculatedAt: -1 })
      .limit(100)
      .lean();
    return NextResponse.json({ snapshots });
  } catch (error) {
    return handleApiError(error);
  }
}
