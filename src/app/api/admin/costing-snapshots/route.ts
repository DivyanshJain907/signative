import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { CostingSnapshotModel } from "@/models/costing/CostingSnapshot";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";
import { Quotation } from "@/models/Quotation";
import { User } from "@/models/User";

export async function GET() {
  try {
    await requireUser("ADMIN");
    await connectToDatabase();
    const snapshots = await CostingSnapshotModel.find()
      .populate({
        path: "quotation",
        select: "quotationNumber",
        model: Quotation,
      })
      .populate({
        path: "employee",
        select: "name username",
        model: User,
      })
      .populate({
        path: "pricingConfiguration",
        select: "version name",
        model: PricingConfigurationModel,
      })
      .sort({ calculatedAt: -1 })
      .limit(100)
      .lean();
    return NextResponse.json({ snapshots });
  } catch (error) {
    return handleApiError(error);
  }
}
