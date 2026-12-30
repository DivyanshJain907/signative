import { isValidObjectId, Types } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { CostingRuleError } from "@/lib/costing/errors";
import { connectToDatabase } from "@/lib/db";
import { pricingConfigurationSchema } from "@/lib/costing/schemas";
import {
  selectUpliftSlab,
} from "@/lib/quotations/selling-price.service";
import { calculateMultiLineSellingPrice } from "@/lib/quotations/multi-product-pricing.service";
import { finalizeQuotationSchema } from "@/lib/quotations/schemas";
import { CompanySettings } from "@/models/CompanySettings";
import { CostingSnapshotModel } from "@/models/costing/CostingSnapshot";
import { Quotation } from "@/models/Quotation";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    const parsed = finalizeQuotationSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;
    await connectToDatabase();
    const quotation = await Quotation.findOne({
      _id: id,
      ...(actor.role === "ADMIN"
        ? {}
        : { createdBy: actor.id }),
    });
    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    if (quotation.status !== "DRAFT") {
      return NextResponse.json({ error: "Only draft quotations can be finalized." }, { status: 409 });
    }
    const lineItems = quotation.lineItems ?? [];
    const quotationLines = lineItems.length
      ? lineItems
      : quotation.costingSnapshot
        ? [
            {
              _id: quotation._id,
              productSnapshot: quotation.productSnapshot,
              productionSpecifications: quotation.productionSpecifications,
              costingSnapshot: quotation.costingSnapshot,
            },
          ]
        : [];
    if (quotationLines.length === 0 || quotationLines.some((line) => !line.costingSnapshot)) {
      return NextResponse.json(
        { error: "Complete production costing for every product before finalizing this quotation." },
        { status: 409 },
      );
    }

    const snapshotIds = quotationLines.map((line) => line.costingSnapshot!);
    const [snapshots, activePricing, settings] = await Promise.all([
      CostingSnapshotModel.find({ _id: { $in: snapshotIds } }).lean(),
      PricingConfigurationModel.findOne({ isActive: true }).lean(),
      CompanySettings.findOne({ key: "company" })
        .select("quotationValidityDays")
        .lean(),
    ]);
    const snapshotsById = new Map(
      snapshots.map((snapshot) => [snapshot._id.toString(), snapshot]),
    );
    const lineSnapshots = quotationLines.map((line) =>
      snapshotsById.get(line.costingSnapshot!.toString()),
    );
    if (lineSnapshots.some((snapshot) => !snapshot)) {
      return NextResponse.json(
        { error: "A linked product costing snapshot could not be found." },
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
      throw new CostingRuleError(
        "The active pricing configuration is invalid. An administrator must review it.",
        "MISSING_PRICING",
      );
    }
    const pricing = configResult.data;
    const slab = selectUpliftSlab(
      parsed.data.upliftSlabId,
      actor.role,
      pricing,
    );
    const calculation = calculateMultiLineSellingPrice(
      lineSnapshots.map(
        (snapshot) => snapshot!.totalJobCostExact ?? snapshot!.totalJobCost,
      ),
      slab.percentage,
      pricing,
    );
    const approvalRequired = pricing.sellingPrice.approvalRequired;
    const status = approvalRequired ? "PENDING_APPROVAL" : "APPROVED";
    const now = new Date();
    const items = quotationLines.map((line, index) => {
      const snapshot = lineSnapshots[index]!;
      const quantity = Math.max(
        1,
        Number(
          snapshot.inputs.paper.totalBoxes ??
            Number(snapshot.inputs.paper.numberOfSheets) *
              Number(snapshot.inputs.paper.boxesPerSheet),
        ),
      );
      const productName = line.productSnapshot?.name ?? "Packaging product";
      const dimensions = line.productSnapshot?.dimensions;
      return {
        description: dimensions ? `${productName} · ${dimensions}` : productName,
        quantity,
        quotedAmount: Number(calculation.lineSellingPrices[index]),
      };
    });
    quotation.costingSnapshot = quotationLines[0].costingSnapshot;
    quotation.productionSpecifications =
      quotationLines[0].productionSpecifications ??
      lineSnapshots[0]!.inputs;
    quotation.status = status;
    quotation.approvalRequired = approvalRequired;
    quotation.sellingPriceSnapshot = {
      pricingConfiguration: activePricing._id.toString(),
      pricingVersion: activePricing.version,
      upliftSlabId: slab.id,
      upliftSlabName: slab.name,
      upliftPercentage: slab.percentage,
      productionCost: calculation.productionCost,
      sellingPrice: calculation.sellingPrice,
      profitAmount: calculation.profitAmount,
      calculatedAt: now,
    };
    quotation.finalSellingPrice = calculation.sellingPrice;
    quotation.grandTotal = Number(calculation.sellingPrice);
    quotation.set("items", items);
    quotation.validUntil = new Date(
      now.getTime() +
        (settings?.quotationValidityDays ?? 30) * 24 * 60 * 60 * 1000,
    );
    quotation.updatedBy = new Types.ObjectId(actor.id);
    if (status === "APPROVED") {
      quotation.approvedBy = new Types.ObjectId(actor.id);
      quotation.reviewedAt = now;
    }
    quotation.statusHistory.push({
      status,
      action: approvalRequired ? "Submitted for approval" : "Finalized",
      actor: new Types.ObjectId(actor.id),
      at: now,
    });
    await quotation.save();
    await writeAuditLog({
      actorId: actor.id,
      action: approvalRequired ? "quotation.submitted_for_approval" : "quotation.finalized",
      entityType: "Quotation",
      entityId: quotation._id.toString(),
      details: { quotationNumber: quotation.quotationNumber, status },
    });
    return NextResponse.json({
      quotation: {
        _id: quotation._id.toString(),
        quotationNumber: quotation.quotationNumber,
        status: quotation.status,
        validUntil: quotation.validUntil,
        finalSellingPrice: calculation.sellingPrice,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
