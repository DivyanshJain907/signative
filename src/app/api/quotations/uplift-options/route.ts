import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { employeeUpliftOptions } from "@/lib/quotations/selling-price.service";
import { pricingConfigurationSchema } from "@/lib/costing/schemas";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";

export async function GET() {
  try {
    const actor = await requireUser();
    await connectToDatabase();
    const activePricing = await PricingConfigurationModel.findOne({
      isActive: true,
    })
      .select("configuration")
      .lean();
    if (!activePricing) {
      return NextResponse.json({ options: [], canSelect: false });
    }
    const parsed = pricingConfigurationSchema.safeParse(
      activePricing.configuration,
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Pricing configuration is invalid and requires administrator review." },
        { status: 409 },
      );
    }
    const pricing = parsed.data;
    const options =
      actor.role === "ADMIN"
        ? pricing.sellingPrice.upliftSlabs
            .filter((slab) => slab.active)
            .map(({ id, name, percentage }) => ({ id, name, percentage }))
        : employeeUpliftOptions(pricing);
    return NextResponse.json({
      options,
      canSelect:
        actor.role === "ADMIN" ||
        pricing.sellingPrice.upliftSlabs.some(
          (slab) => slab.active && slab.employeeSelectable,
        ),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
