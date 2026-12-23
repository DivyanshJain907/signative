import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { calculateJobCost } from "@/lib/costing/final-cost.service";
import { CostingRuleError } from "@/lib/costing/errors";
import { configuredMoney } from "@/lib/costing/decimal";
import { normalizeCostingDimensions } from "@/lib/costing/normalize-dimensions";
import { connectToDatabase } from "@/lib/db";
import { costingInputSchema, pricingConfigurationSchema } from "@/lib/costing/schemas";
import { CostingSnapshotModel } from "@/models/costing/CostingSnapshot";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";
import { Quotation } from "@/models/Quotation";

export async function POST(request: Request) {
  try {
    const actor = await requireUser();
    const parsedInput = costingInputSchema.safeParse(await request.json());
    if (!parsedInput.success) throw parsedInput.error;
    if (!isValidObjectId(parsedInput.data.quotationId)) {
      throw new CostingRuleError(
        "Select a valid quotation.",
        "INVALID_COSTING_INPUT",
        400,
      );
    }

    await connectToDatabase();
    const [quotation, activePricing] = await Promise.all([
      Quotation.findById(parsedInput.data.quotationId)
        .select("quotationNumber createdBy status")
        .lean(),
      PricingConfigurationModel.findOne({ isActive: true }).lean(),
    ]);
    if (
      !quotation ||
      (actor.role === "EMPLOYEE" &&
        quotation.createdBy.toString() !== actor.id)
    ) {
      return NextResponse.json(
        { error: "Quotation not found or you do not have access to it." },
        { status: 404 },
      );
    }
    if (quotation.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Production specifications can only be changed on a draft quotation." },
        { status: 409 },
      );
    }
    if (!activePricing) {
      throw new CostingRuleError(
        "No active pricing configuration exists. Ask an administrator to publish one.",
        "MISSING_PRICING",
      );
    }

    const configResult = pricingConfigurationSchema.safeParse(
      activePricing.configuration,
    );
    if (!configResult.success) {
      return NextResponse.json(
        {
          error: "The active pricing configuration is invalid. An administrator must review it.",
          pricingVersion: activePricing.version,
          details: configResult.error.issues.map((issue) =>
            `${issue.path.join(".") || "configuration"}: ${issue.message}`,
          ),
        },
        { status: 409 },
      );
    }
    const pricing = configResult.data;
    let input = normalizeCostingDimensions(parsedInput.data);

    if (input.paper.presetId) {
      const preset = pricing.paper.presets.find(
        (candidate) => candidate.id === input.paper.presetId,
      );
      if (!preset) {
        throw new CostingRuleError(
          "The selected product preset is no longer available.",
          "INVALID_COSTING_INPUT",
          400,
        );
      }
      input = {
        ...input,
        paper: {
          ...input.paper,
          length: preset.paperLength,
          breadth: preset.paperBreadth,
          gsm: preset.gsm,
          paperType: preset.paperType,
        },
      };
    }

    let result: ReturnType<typeof calculateJobCost>;
    try {
      result = calculateJobCost(input, pricing);
    } catch (error) {
      if (actor.role === "EMPLOYEE" && error instanceof CostingRuleError) {
        return NextResponse.json(
          {
            error:
              error.code === "INVALID_COSTING_INPUT"
                ? error.message
                : "This costing selection is not currently configured. Contact an administrator.",
            code: error.code,
          },
          { status: error.status },
        );
      }
      throw error;
    }
    const calculatedAt = new Date();
    const roundedModuleCosts = Object.fromEntries(
      Object.entries(result.moduleCosts).map(([name, amount]) => [
        name,
        configuredMoney(amount, pricing),
      ]),
    );
    const snapshot = await CostingSnapshotModel.create({
      quotation: quotation._id,
      employee: actor.id,
      pricingConfiguration: activePricing._id,
      pricingVersion: activePricing.version,
      inputs: parsedInput.data,
      moduleCosts: Object.fromEntries(
        Object.entries(result.moduleCosts).map(([name, amount]) => [
          name,
          amount.toString(),
        ]),
      ),
      calculationMetrics: result.metrics,
      totalJobCost: configuredMoney(result.total, pricing),
      totalJobCostExact: result.total.toString(),
      calculatedAt,
    });
    await Quotation.updateOne(
      { _id: quotation._id, status: "DRAFT" },
      {
        $set: {
          costingSnapshot: snapshot._id,
          productionSpecifications: parsedInput.data,
          updatedBy: actor.id,
        },
      },
    );

    await writeAuditLog({
      actorId: actor.id,
      action: "costing_snapshot.created",
      entityType: "CostingSnapshot",
      entityId: snapshot._id.toString(),
      details: {
        quotationNumber: quotation.quotationNumber,
        pricingVersion: activePricing.version,
      },
    });

    if (actor.role === "ADMIN") {
      return NextResponse.json({
        snapshotId: snapshot._id.toString(),
        quotationNumber: quotation.quotationNumber,
        pricingVersion: activePricing.version,
        calculatedAt,
        moduleCosts: roundedModuleCosts,
        totalJobCost: configuredMoney(result.total, pricing),
        metrics: result.metrics,
      });
    }

    return NextResponse.json(
      {
        snapshotId: snapshot._id.toString(),
        quotationNumber: quotation.quotationNumber,
        calculatedAt,
        saved: true,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
