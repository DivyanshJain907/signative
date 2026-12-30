import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { calculateConfiguredJobCost } from "@/lib/costing/final-cost.service";
import { CostingRuleError } from "@/lib/costing/errors";
import { configuredMoney } from "@/lib/costing/decimal";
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
        .select("quotationNumber createdBy status lineItems"),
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
    const lineItems = quotation.lineItems ?? [];
    if (quotation.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Production specifications can only be changed on a draft quotation." },
        { status: 409 },
      );
    }
    const lineItemId =
      parsedInput.data.lineItemId ??
      (lineItems.length === 1
        ? lineItems[0]._id.toString()
        : undefined);
    if (lineItems.length > 1 && !lineItemId) {
      return NextResponse.json(
        { error: "Select a product line in the multi-product quotation before costing." },
        { status: 409 },
      );
    }
    if (lineItemId && !quotation.lineItems?.id(lineItemId)) {
      return NextResponse.json(
        { error: "Product line not found in this quotation." },
        { status: 404 },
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
    let result: ReturnType<typeof calculateConfiguredJobCost>;
    try {
      result = calculateConfiguredJobCost(parsedInput.data, pricing);
    } catch (error) {
      if (actor.role === "EMPLOYEE" && error instanceof CostingRuleError) {
        return NextResponse.json(
          {
            error: error.message,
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
      ...(lineItemId
        ? { lineItem: lineItemId }
        : {}),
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
    if (lineItemId) {
      const firstLineItem = lineItems[0]?._id.toString() === lineItemId;
      const updateFields: Record<string, unknown> = {
        "lineItems.$.costingSnapshot": snapshot._id,
        "lineItems.$.productionSpecifications": parsedInput.data,
        updatedBy: actor.id,
      };
      if (firstLineItem) {
        updateFields.costingSnapshot = snapshot._id;
        updateFields.productionSpecifications = parsedInput.data;
      }
      const updateResult = await Quotation.updateOne(
        {
          _id: quotation._id,
          status: "DRAFT",
          "lineItems._id": parsedInput.data.lineItemId,
        },
        { $set: updateFields },
      );
      if (updateResult.modifiedCount !== 1) {
        return NextResponse.json(
          { error: "Product line could not be updated with its costing snapshot." },
          { status: 409 },
        );
      }
    } else {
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
    }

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
