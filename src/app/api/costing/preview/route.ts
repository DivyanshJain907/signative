import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { calculateConfiguredJobCost } from "@/lib/costing/final-cost.service";
import { configuredMoney } from "@/lib/costing/decimal";
import { connectToDatabase } from "@/lib/db";
import {
  costingPreviewInputSchema,
  pricingConfigurationSchema,
} from "@/lib/costing/schemas";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";

export async function POST(request: Request) {
  try {
    await requireUser("ADMIN");
    const parsedInput = costingPreviewInputSchema.safeParse(await request.json());
    if (!parsedInput.success) throw parsedInput.error;

    await connectToDatabase();
    const activePricing = await PricingConfigurationModel.findOne({
      isActive: true,
    }).lean();
    if (!activePricing) {
      return NextResponse.json(
        {
          error:
            "No active pricing configuration exists. Ask an administrator to publish one.",
        },
        { status: 409 },
      );
    }

    const configResult = pricingConfigurationSchema.safeParse(
      activePricing.configuration,
    );
    if (!configResult.success) {
      return NextResponse.json(
        {
          error:
            "The active pricing configuration is invalid. An administrator must review it.",
          pricingVersion: activePricing.version,
          details: configResult.error.issues.map((issue) =>
            `${issue.path.join(".") || "configuration"}: ${issue.message}`,
          ),
        },
        { status: 409 },
      );
    }

    const {
      rateOverrides,
      printing: { machineId: printingMachineId, ...printing },
      ...otherSpecifications
    } = parsedInput.data;
    const specifications = { ...otherSpecifications, printing };
    const pricing = configResult.data;
    const blockCharges = { ...pricing.treatment.hotFoiling.blockCharges };
    if (
      specifications.treatment.hotFoiling.required &&
      specifications.treatment.hotFoiling.blockRequired &&
      specifications.treatment.hotFoiling.blockType &&
      rateOverrides.hotFoilingBlockCharge !== undefined
    ) {
      blockCharges[specifications.treatment.hotFoiling.blockType] =
        rateOverrides.hotFoilingBlockCharge;
    }

    const dieCreationCharges = { ...pricing.dieCutting.dieCreationCharges };
    if (
      specifications.dieCutting.newDieRequired &&
      specifications.dieCutting.dieType &&
      rateOverrides.dieCreationCharge !== undefined
    ) {
      dieCreationCharges[specifications.dieCutting.dieType] =
        rateOverrides.dieCreationCharge;
    }
    const embossBlockCharge =
      specifications.dieCutting.embossBlockRequired &&
      rateOverrides.embossBlockCharge !== undefined
        ? rateOverrides.embossBlockCharge
        : pricing.dieCutting.embossBlockCharge;

    const previewPricing = {
      ...pricing,
      paper: {
        ...pricing.paper,
        ratesPerKg: {
          ...pricing.paper.ratesPerKg,
          [specifications.paper.paperType]: rateOverrides.paperRatePerKg,
        },
      },
      treatment: {
        ...pricing.treatment,
        hotFoiling: {
          ...pricing.treatment.hotFoiling,
          blockCharges,
        },
      },
      dieCutting: {
        ...pricing.dieCutting,
        dieCreationCharges,
        embossBlockCharge,
      },
    };
    const result = calculateConfiguredJobCost(
      specifications,
      previewPricing,
      printingMachineId,
    );
    return NextResponse.json({
      pricingVersion: activePricing.version,
      moduleCosts: Object.fromEntries(
        Object.entries(result.moduleCosts).map(([name, amount]) => [
          name,
          configuredMoney(amount, configResult.data),
        ]),
      ),
      totalJobCost: configuredMoney(result.total, configResult.data),
      metrics: result.metrics,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
