import { isValidObjectId, Types } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { hasAppliedUpliftSlab } from "@/lib/quotations/selling-price.service";
import { quotationDraftUpdateSchema } from "@/lib/quotations/schemas";
import { canAccessQuotation } from "@/lib/quotations/access";
import { Client } from "@/models/Client";
import { CompanySettings } from "@/models/CompanySettings";
import { CostingSnapshotModel } from "@/models/costing/CostingSnapshot";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";
import { Product } from "@/models/Product";
import { Quotation } from "@/models/Quotation";
import { User } from "@/models/User";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    await connectToDatabase();
    const quotation = await Quotation.findById(id).lean();
    if (!quotation || !canAccessQuotation(quotation, actor.id, actor.role)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    const creator = await User.findById(quotation.createdBy)
      .select("name")
      .lean();
    const lineItems = quotation.lineItems ?? [];
    const lineCostSnapshots =
      actor.role === "ADMIN" && lineItems.length > 0
        ? await CostingSnapshotModel.find({
            _id: {
              $in: lineItems
                .map((lineItem) => lineItem.costingSnapshot)
                .filter(Boolean),
            },
          }).lean()
        : [];
    const lineCostsById = new Map(
      lineCostSnapshots.map((snapshot) => [snapshot._id.toString(), snapshot]),
    );
    const linePricingConfigurationIds = lineCostSnapshots
      .map((snapshot) => snapshot.pricingConfiguration)
      .filter(Boolean);
    const linePricingConfigurations = linePricingConfigurationIds.length
      ? await PricingConfigurationModel.find({
          _id: { $in: linePricingConfigurationIds },
        })
          .select("configuration")
          .lean()
      : [];
    const linePricingById = new Map(
      linePricingConfigurations.map((pricingConfiguration) => [
        pricingConfiguration._id.toString(),
        pricingConfiguration.configuration,
      ]),
    );
    const lineCostDetailsById = new Map(
      lineCostSnapshots.map((snapshot) => {
        const metrics =
          snapshot.calculationMetrics &&
          typeof snapshot.calculationMetrics === "object" &&
          !Array.isArray(snapshot.calculationMetrics)
            ? (snapshot.calculationMetrics as Record<string, unknown>)
            : undefined;
        const machineId = metrics?.printingMachineId;
        const pricingConfiguration = snapshot.pricingConfiguration
          ? linePricingById.get(snapshot.pricingConfiguration.toString()) as
              | { printing?: { machines?: Array<{ id: string; name: string }> } }
              | undefined
          : undefined;
        const machineName =
          typeof machineId === "string"
            ? pricingConfiguration?.printing?.machines?.find(
                (machine) => machine.id === machineId,
              )?.name
            : undefined;
        return [
          snapshot._id.toString(),
          {
            totalJobCost: snapshot.totalJobCost,
            totalJobCostExact: snapshot.totalJobCostExact,
            moduleCosts: snapshot.moduleCosts,
            pricingVersion: snapshot.pricingVersion,
            calculationMetrics:
              metrics && machineName
                ? { ...metrics, printingMachineName: machineName }
                : snapshot.calculationMetrics,
          },
        ];
      }),
    );
    const hasFinalPrice =
      quotation.finalSellingPrice !== undefined &&
      hasAppliedUpliftSlab(quotation.sellingPriceSnapshot);
    const detail: Record<string, unknown> = {
      _id: quotation._id.toString(),
      quotationNumber: quotation.quotationNumber,
      clientId: quotation.client?.toString(),
      client: quotation.clientSnapshot,
      product: quotation.productSnapshot
        ? { ...quotation.productSnapshot, productId: quotation.productSnapshot.productId?.toString() }
        : undefined,
      lineItems: (quotation.lineItems ?? []).map((lineItem) => {
        const line: Record<string, unknown> = {
          _id: lineItem._id.toString(),
          product: lineItem.productSnapshot
            ? {
                ...lineItem.productSnapshot,
                productId: lineItem.productSnapshot.productId?.toString(),
              }
            : undefined,
          productionSpecifications: lineItem.productionSpecifications,
          costed: Boolean(lineItem.costingSnapshot),
        };
        const snapshot = lineItem.costingSnapshot
          ? lineCostsById.get(lineItem.costingSnapshot.toString())
          : undefined;
        if (actor.role === "ADMIN" && snapshot) {
          line.costingSnapshot = lineCostDetailsById.get(snapshot._id.toString());
        }
        return line;
      }),
      items: quotation.items,
      salesPersonName: quotation.salesPersonName,
      productionSpecifications: quotation.productionSpecifications,
      status: quotation.status,
      statusHistory: quotation.statusHistory,
      approvalRequired: quotation.approvalRequired,
      rejectionReason: quotation.rejectionReason,
      reviewedAt: quotation.reviewedAt,
      validUntil: quotation.validUntil,
      notes: quotation.notes,
      createdBy: creator ? { id: creator._id.toString(), name: creator.name } : null,
      updatedBy: quotation.updatedBy?.toString(),
      createdAt: quotation.createdAt,
      updatedAt: quotation.updatedAt,
      revision: quotation.revision,
      rootQuotation: quotation.rootQuotation?.toString(),
      previousRevision: quotation.previousRevision?.toString(),
    };
    if (actor.role === "ADMIN") {
      detail.finalSellingPrice = quotation.finalSellingPrice;
      detail.grandTotal = quotation.grandTotal;
      detail.sellingPriceSnapshot = quotation.sellingPriceSnapshot;
    } else if (hasFinalPrice) {
      detail.finalSellingPrice = quotation.finalSellingPrice;
    }
    if (actor.role === "ADMIN" && quotation.costingSnapshot) {
      const snapshot = await CostingSnapshotModel.findById(
        quotation.costingSnapshot,
      ).lean();
      if (snapshot) {
        const metrics =
          snapshot.calculationMetrics &&
          typeof snapshot.calculationMetrics === "object" &&
          !Array.isArray(snapshot.calculationMetrics)
            ? (snapshot.calculationMetrics as Record<string, unknown>)
            : undefined;
        const machineId = metrics?.printingMachineId;
        let machineName: string | undefined;
        if (typeof machineId === "string") {
          const pricing = await PricingConfigurationModel.findById(
            snapshot.pricingConfiguration,
          )
            .select("configuration")
            .lean();
          const configuration = pricing?.configuration as
            | { printing?: { machines?: Array<{ id: string; name: string }> } }
            | undefined;
          machineName = configuration?.printing?.machines?.find(
            (machine) => machine.id === machineId,
          )?.name;
        }
        detail.costingSnapshot = {
          ...snapshot,
          calculationMetrics:
            metrics && machineName
              ? { ...metrics, printingMachineName: machineName }
              : snapshot.calculationMetrics,
        };
      }
    }
    return NextResponse.json({ quotation: detail });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser("ADMIN");
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }

    await connectToDatabase();
    const quotation = await Quotation.findById(id)
      .select("quotationNumber status")
      .lean();
    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }

    const result = await Quotation.deleteOne({ _id: id });
    if (result.deletedCount !== 1) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "quotation.deleted",
      entityType: "Quotation",
      entityId: id,
      details: {
        quotationNumber: quotation.quotationNumber,
        status: quotation.status,
        costingSnapshotsPreserved: true,
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    const parsed = quotationDraftUpdateSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;
    await connectToDatabase();
    const quotation = await Quotation.findById(id);
    if (!quotation || !canAccessQuotation(quotation, actor.id, actor.role)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    if (
      actor.role !== "ADMIN" &&
      quotation.createdBy.toString() !== actor.id
    ) {
      return NextResponse.json(
        { error: "Only the quotation creator or an administrator can edit this draft." },
        { status: 403 },
      );
    }
    if (quotation.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Approved or submitted quotations must be revised, not overwritten." },
        { status: 409 },
      );
    }

    const updates = parsed.data;
    if (updates.addProductLine) {
      if (!Array.isArray(quotation.lineItems)) {
        return NextResponse.json(
          { error: "The quotation schema has not reloaded yet. Restart the application server, then try adding the product again." },
          { status: 503 },
        );
      }
      const lineInput = updates.addProductLine;
      if (lineInput.productId && !isValidObjectId(lineInput.productId)) {
        return NextResponse.json({ error: "Select a valid product." }, { status: 400 });
      }
      const product = lineInput.productId
        ? await Product.findOne({ _id: lineInput.productId, active: true })
            .select("name description")
            .lean()
        : null;
      if (lineInput.productId && !product) {
        return NextResponse.json({ error: "Product not found or inactive." }, { status: 404 });
      }
      if (!quotation.lineItems.length && quotation.productSnapshot) {
        quotation.lineItems.push({
          ...(quotation.product ? { product: quotation.product } : {}),
          productSnapshot: quotation.productSnapshot,
          productionSpecifications: quotation.productionSpecifications,
          costingSnapshot: quotation.costingSnapshot,
        });
      }
      const sourceLine = lineInput.copyFromLineId
        ? quotation.lineItems.id(lineInput.copyFromLineId)
        : lineInput.copyPrevious
          ? quotation.lineItems[quotation.lineItems.length - 1]
          : undefined;
      if (lineInput.copyFromLineId && !sourceLine) {
        return NextResponse.json({ error: "The product to copy could not be found in this quotation." }, { status: 404 });
      }
      const productSnapshot = product
        ? {
            productId: product._id,
            name: product.name,
            description: lineInput.productDescription ?? product.description ?? "",
            dimensions: lineInput.productDimensions ?? "",
            ...(lineInput.productImageData !== undefined
              ? { imageData: lineInput.productImageData }
              : {}),
          }
        : {
            name: lineInput.productName!,
            description: lineInput.productDescription ?? "",
            dimensions: lineInput.productDimensions ?? "",
            ...(lineInput.productImageData !== undefined
              ? { imageData: lineInput.productImageData }
              : {}),
          };
      const createdLine = quotation.lineItems.create({
        ...(product ? { product: product._id } : {}),
        productSnapshot,
        ...(sourceLine?.productionSpecifications
          ? { productionSpecifications: sourceLine.productionSpecifications }
          : {}),
      });
      quotation.lineItems.push(createdLine);
      quotation.updatedBy = new Types.ObjectId(actor.id);
      await quotation.save();
      await writeAuditLog({
        actorId: actor.id,
        action: "quotation.product_line_added",
        entityType: "Quotation",
        entityId: quotation._id.toString(),
        details: { quotationNumber: quotation.quotationNumber },
      });
      return NextResponse.json({
        quotation: {
          _id: quotation._id.toString(),
          lineItemId: createdLine._id.toString(),
        },
      });
    }
    if (updates.salesPersonName !== undefined) {
      const companySettings = await CompanySettings.findOne({ key: "company" }).select("salesPersons").lean();
      if (!(companySettings?.salesPersons ?? []).includes(updates.salesPersonName)) {
        return NextResponse.json({ error: "Select a salesperson configured by an administrator." }, { status: 400 });
      }
      quotation.salesPersonName = updates.salesPersonName;
    }
    if (updates.clientId) {
      const clientFilter =
        actor.role === "ADMIN"
          ? { _id: updates.clientId, active: true }
          : {
              _id: updates.clientId,
              active: true,
              $or: [{ createdBy: actor.id }, { assignedEmployees: actor.id }],
            };
      const client = await Client.findOne(clientFilter)
        .select("name companyName email phone address")
        .lean();
      if (!client) {
        return NextResponse.json(
          { error: "Client not found or you do not have access to it." },
          { status: 404 },
        );
      }
      quotation.client = client._id;
      quotation.clientSnapshot = {
        name: client.name,
        companyName: client.companyName,
        email: client.email,
        phone: client.phone,
        address: client.address,
      };
    }
    if (updates.productId !== undefined) {
      if (updates.productId === null) {
        quotation.product = undefined;
        quotation.productSnapshot = {
          name: updates.productName ?? quotation.productSnapshot?.name ?? "Product",
          description:
            updates.productDescription ??
            quotation.productSnapshot?.description ??
            "",
          dimensions:
            updates.productDimensions ??
            quotation.productSnapshot?.dimensions ??
            "",
          imageData: updates.productImageData === undefined
            ? quotation.productSnapshot?.imageData
            : updates.productImageData ?? undefined,
        };
      } else {
        if (!isValidObjectId(updates.productId)) {
          return NextResponse.json({ error: "Select a valid product." }, { status: 400 });
        }
        const product = await Product.findOne({
          _id: updates.productId,
          active: true,
        })
          .select("name description")
          .lean();
        if (!product) {
          return NextResponse.json({ error: "Product not found or inactive." }, { status: 404 });
        }
        quotation.product = product._id;
        quotation.productSnapshot = {
          productId: product._id,
          name: product.name,
          description: updates.productDescription ?? product.description ?? "",
          dimensions: updates.productDimensions ?? "",
          ...(updates.productImageData !== undefined ? { imageData: updates.productImageData ?? undefined } : {}),
        };
      }
    } else if (updates.productName || updates.productDescription || updates.productDimensions) {
      quotation.productSnapshot = {
        productId: quotation.productSnapshot?.productId,
        name: updates.productName ?? quotation.productSnapshot?.name ?? "Product",
        description:
          updates.productDescription ??
          quotation.productSnapshot?.description ??
          "",
        dimensions:
          updates.productDimensions ??
          quotation.productSnapshot?.dimensions ??
          "",
        imageData: updates.productImageData === undefined
          ? quotation.productSnapshot?.imageData
          : updates.productImageData ?? undefined,
      };
    }
    if (updates.notes !== undefined) quotation.notes = updates.notes;
    if (updates.permittedViewers !== undefined) {
      if (actor.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Only administrators can grant quotation access." },
          { status: 403 },
        );
      }
      const activeEmployees = await User.countDocuments({
        _id: { $in: updates.permittedViewers },
        role: "EMPLOYEE",
        active: true,
      });
      if (activeEmployees !== new Set(updates.permittedViewers).size) {
        return NextResponse.json(
          { error: "Access grants can include only active employee accounts." },
          { status: 400 },
        );
      }
      quotation.permittedViewers = updates.permittedViewers.map(
        (userId) => new Types.ObjectId(userId),
      );
    }
    quotation.updatedBy = new Types.ObjectId(actor.id);
    const needsRecalculation =
      updates.clientId !== undefined ||
      updates.productId !== undefined ||
      updates.productName !== undefined ||
      updates.productDescription !== undefined ||
      updates.productDimensions !== undefined;
    if (needsRecalculation) {
      quotation.costingSnapshot = undefined;
      quotation.productionSpecifications = undefined;
      quotation.sellingPriceSnapshot = undefined;
      quotation.finalSellingPrice = undefined;
      quotation.grandTotal = 0;
      quotation.set("items", []);
      for (const lineItem of quotation.lineItems ?? []) {
        lineItem.costingSnapshot = undefined;
        lineItem.productionSpecifications = undefined;
      }
      if (quotation.lineItems?.[0] && quotation.productSnapshot) {
        quotation.lineItems[0].product = quotation.product;
        quotation.lineItems[0].productSnapshot = quotation.productSnapshot;
      }
    }
    quotation.statusHistory.push({
      status: "DRAFT",
      action: "Draft updated",
      actor: new Types.ObjectId(actor.id),
      at: new Date(),
    });
    await quotation.save();
    await writeAuditLog({
      actorId: actor.id,
      action: "quotation.draft_updated",
      entityType: "Quotation",
      entityId: quotation._id.toString(),
    });
    return NextResponse.json({
      quotation: {
        _id: quotation._id.toString(),
        quotationNumber: quotation.quotationNumber,
        status: quotation.status,
        lineItemId: quotation.lineItems?.[0]?._id.toString(),
        lineItemIds: (quotation.lineItems ?? []).map((lineItem) => lineItem._id.toString()),
        updatedAt: quotation.updatedAt,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
