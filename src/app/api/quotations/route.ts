import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { hasAppliedUpliftSlab } from "@/lib/quotations/selling-price.service";
import { nextQuotationNumber } from "@/lib/quotations/numbering";
import { quotationDraftSchema } from "@/lib/quotations/schemas";
import { pricingConfigurationSchema } from "@/lib/costing/schemas";
import { Client } from "@/models/Client";
import { Product } from "@/models/Product";
import { Quotation } from "@/models/Quotation";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";
import { CompanySettings } from "@/models/CompanySettings";

const quotationStatuses = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "SENT_TO_CLIENT",
  "ACCEPTED",
  "DECLINED",
  "EXPIRED",
] as const;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: Request) {
  try {
    const actor = await requireUser();
    await connectToDatabase();
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, Number.parseInt(params.get("limit") ?? "20", 10) || 20),
    );
    const listQuery = Quotation.find();
    if (actor.role !== "ADMIN") {
      listQuery.and([
        {
          $or: [
            { createdBy: actor.id },
            { permittedViewers: actor.id },
          ],
        },
      ]);
    }

    const status = params.get("status");
    if (status && quotationStatuses.includes(status as (typeof quotationStatuses)[number])) {
      listQuery.where("status").equals(status);
    }
    if (actor.role === "ADMIN" && params.get("employeeId")) {
      if (mongoose.isValidObjectId(params.get("employeeId"))) {
        listQuery.where("createdBy").equals(params.get("employeeId")!);
      }
    }
    if (params.get("product")) {
      const productExpression = new RegExp(escapeRegex(params.get("product")!), "i");
      listQuery.and([
        {
          $or: [
            { "productSnapshot.name": productExpression },
            { "lineItems.productSnapshot.name": productExpression },
          ],
        },
      ]);
    }
    const query = params.get("q")?.trim();
    if (query) {
      const expression = new RegExp(escapeRegex(query), "i");
      listQuery.and([
        {
          $or: [
            { quotationNumber: expression },
            { "clientSnapshot.name": expression },
            { "clientSnapshot.companyName": expression },
            { salesPersonName: expression },
          ],
        },
      ]);
    }
    const dateFilter: { $gte?: Date; $lte?: Date } = {};
    const from = params.get("from");
    const to = params.get("to");
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
      dateFilter.$gte = new Date(`${from}T00:00:00.000+05:30`);
    }
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
      dateFilter.$lte = new Date(`${to}T23:59:59.999+05:30`);
    }
    if (!dateFilter.$gte && from && !Number.isNaN(Date.parse(from))) {
      dateFilter.$gte = new Date(from);
    }
    if (!dateFilter.$lte && to && !Number.isNaN(Date.parse(to))) {
      dateFilter.$lte = new Date(to);
    }
    if (dateFilter.$gte) {
      listQuery.where("createdAt").gte(dateFilter.$gte.getTime());
    }
    if (dateFilter.$lte) {
      listQuery.where("createdAt").lte(dateFilter.$lte.getTime());
    }

    const filter = listQuery.getFilter();
    const [records, total] = await Promise.all([
      listQuery
        .select(
          "quotationNumber client clientSnapshot.name clientSnapshot.companyName productSnapshot.name productSnapshot.description productSnapshot.dimensions lineItems.productSnapshot.name salesPersonName status createdBy updatedBy createdAt updatedAt notes finalSellingPrice grandTotal items sellingPriceSnapshot approvalRequired validUntil revision",
        )
        .populate("client", "name companyName")
        .populate("createdBy", "name")
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Quotation.countDocuments(filter),
    ]);

    const quotations = records.map((record) => {
      const productNames = (record.lineItems ?? [])
        .map((lineItem) => lineItem.productSnapshot?.name)
        .filter((name): name is string => Boolean(name));
      const response: Record<string, unknown> = {
        _id: record._id.toString(),
        quotationNumber: record.quotationNumber,
        client: record.clientSnapshot ?? record.client,
        product: productNames.length > 1
          ? {
              ...record.productSnapshot,
              name: productNames.join(", "),
            }
          : record.productSnapshot,
        salesPersonName: record.salesPersonName,
        status: record.status,
        createdBy: record.createdBy,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        revision: record.revision,
        validUntil: record.validUntil,
        notes: record.notes,
      };
      if (actor.role === "ADMIN") {
        response.finalSellingPrice = record.finalSellingPrice;
        response.grandTotal = record.grandTotal;
        response.items = record.items;
      } else if (
        record.finalSellingPrice !== undefined &&
        hasAppliedUpliftSlab(record.sellingPriceSnapshot)
      ) {
        response.finalSellingPrice = record.finalSellingPrice;
      }
      return response;
    });

    return NextResponse.json({
      quotations,
      pagination: {
        page,
        limit: pageSize,
        total,
        pages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  let session: mongoose.ClientSession | undefined;
  try {
    const actor = await requireUser();
    if (!Quotation.schema.path("lineItems")) {
      return NextResponse.json(
        { error: "The quotation schema has not reloaded yet. Restart the application server, then create the quotation again." },
        { status: 503 },
      );
    }
    const parsed = quotationDraftSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;
    if (
      parsed.data.productId &&
      !mongoose.isValidObjectId(parsed.data.productId)
    ) {
      return NextResponse.json({ error: "Select a valid product." }, { status: 400 });
    }

    await connectToDatabase();
    const companySettings = await CompanySettings.findOne({ key: "company" }).select("salesPersons").lean();
    if (!(companySettings?.salesPersons ?? []).includes(parsed.data.salesPersonName)) {
      return NextResponse.json({ error: "Select a salesperson configured by an administrator." }, { status: 400 });
    }
    const clientFilter =
      actor.role === "ADMIN"
        ? { _id: parsed.data.clientId, active: true }
        : {
            _id: parsed.data.clientId,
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

    const product = parsed.data.productId
      ? await Product.findOne({ _id: parsed.data.productId, active: true })
          .select("name description")
          .lean()
      : null;
    if (parsed.data.productId && !product) {
      return NextResponse.json(
        { error: "Product not found or no longer active." },
        { status: 404 },
      );
    }
    const activePricing = await PricingConfigurationModel.findOne({
      isActive: true,
    })
      .select("configuration")
      .lean();
    const pricing = activePricing
      ? pricingConfigurationSchema.safeParse(activePricing.configuration)
      : null;
    if (activePricing && pricing && !pricing.success) {
      return NextResponse.json(
        {
          error: "The active pricing configuration must be reviewed by an administrator.",
          details: pricing.error.issues.map((issue) =>
            `${issue.path.join(".") || "configuration"}: ${issue.message}`,
          ),
        },
        { status: 409 },
      );
    }
    const approvalRequired =
      pricing?.success
        ? pricing.data.sellingPrice.approvalRequired
        : true;

    const quotationNumber = await nextQuotationNumber();
    const now = new Date();
    session = await mongoose.startSession();
    let quotation: InstanceType<typeof Quotation> | undefined;
    await session.withTransaction(async () => {
      const [created] = await Quotation.create(
        [
          {
            quotationNumber,
            salesPersonName: parsed.data.salesPersonName,
            client: client._id,
            clientSnapshot: {
              name: client.name,
              companyName: client.companyName,
              email: client.email,
              phone: client.phone,
              address: client.address,
            },
            ...(product
              ? {
                  product: product._id,
                  productSnapshot: {
                    productId: product._id,
                    name: product.name,
                    description:
                      parsed.data.productDescription ?? product.description,
                    dimensions: parsed.data.productDimensions,
                    imageData: parsed.data.productImageData,
                  },
                }
              : {
                  productSnapshot: {
                    name: parsed.data.productName!,
                    description: parsed.data.productDescription,
                    dimensions: parsed.data.productDimensions,
                    imageData: parsed.data.productImageData,
                  },
                }),
            lineItems: [
              {
                ...(product ? { product: product._id } : {}),
                productSnapshot: product
                  ? {
                      productId: product._id,
                      name: product.name,
                      description:
                        parsed.data.productDescription ?? product.description,
                      dimensions: parsed.data.productDimensions,
                      imageData: parsed.data.productImageData,
                    }
                  : {
                      name: parsed.data.productName!,
                      description: parsed.data.productDescription,
                      dimensions: parsed.data.productDimensions,
                      imageData: parsed.data.productImageData,
                    },
              },
            ],
            status: "DRAFT",
            approvalRequired,
            notes: parsed.data.notes,
            createdBy: actor.id,
            updatedBy: actor.id,
            statusHistory: [
              {
                status: "DRAFT",
                action: "Draft created",
                actor: actor.id,
                at: now,
              },
            ],
          },
        ],
        { session },
      );
      quotation = created;
    });

    if (!quotation) throw new Error("Quotation draft was not created.");
    await writeAuditLog({
      actorId: actor.id,
      action: "quotation.created",
      entityType: "Quotation",
      entityId: quotation._id.toString(),
      details: { quotationNumber, status: quotation.status },
    });
    return NextResponse.json(
      {
        quotation: {
          _id: quotation._id.toString(),
          quotationNumber: quotation.quotationNumber,
          client: quotation.clientSnapshot,
          product: quotation.productSnapshot,
          lineItemId: quotation.lineItems?.[0]?._id.toString(),
          salesPersonName: quotation.salesPersonName,
          status: quotation.status,
          createdAt: quotation.createdAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  } finally {
    await session?.endSession();
  }
}
