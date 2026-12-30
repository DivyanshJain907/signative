import mongoose from "mongoose";
import { Types } from "mongoose";
import { nextQuotationNumber } from "@/lib/quotations/numbering";
import { QuotationRevisionModel } from "@/models/QuotationRevision";
import { Quotation, type QuotationRecord } from "@/models/Quotation";

type QuotationCopySource = Pick<
  QuotationRecord,
  | "quotationNumber"
  | "client"
  | "clientSnapshot"
  | "product"
  | "productSnapshot"
  | "lineItems"
  | "salesPersonName"
  | "productionSpecifications"
  | "costingSnapshot"
  | "sellingPriceSnapshot"
  | "finalSellingPrice"
  | "status"
  | "validUntil"
  | "revision"
  | "rootQuotation"
  | "notes"
> & { _id: Types.ObjectId };

type QuotationCopyResult = {
  _id: string;
  quotationNumber: string;
  status: string;
  revision: number;
};

export async function createQuotationCopy(
  source: QuotationCopySource,
  actorId: string,
  kind: "REVISION" | "DUPLICATE",
  changeSummary: string,
  approvalRequired: boolean,
) {
  const nextEditNumber = Math.max(1, source.revision);
  const quotationNumber =
    kind === "REVISION"
      ? `${source.quotationNumber.replace(/\/E\d+$/, "")}/E${nextEditNumber}`
      : await nextQuotationNumber();
  const now = new Date();
  const rootId =
    source.rootQuotation?.toString() ?? source._id.toString();
  const nextRevision = kind === "REVISION" ? source.revision + 1 : 1;
  const session = await mongoose.startSession();
  let created: QuotationCopyResult | undefined;
  try {
    await session.withTransaction(async () => {
      if (kind === "REVISION") {
        await QuotationRevisionModel.create(
          [
            {
              quotationRoot: rootId,
              sourceQuotation: source._id,
              revision: source.revision,
              snapshot: {
                quotationNumber: source.quotationNumber,
                client: source.client,
                clientSnapshot: source.clientSnapshot,
                product: source.product,
                productSnapshot: source.productSnapshot,
                lineItems: source.lineItems ?? [],
                salesPersonName: source.salesPersonName,
                productionSpecifications: source.productionSpecifications,
                costingSnapshot: source.costingSnapshot,
                sellingPriceSnapshot: source.sellingPriceSnapshot,
                finalSellingPrice: source.finalSellingPrice,
                status: source.status,
                validUntil: source.validUntil,
              },
              changedBy: actorId,
              changeSummary,
            },
          ],
          { session },
        );
      }

      const [copy] = await Quotation.create(
        [
          {
            quotationNumber,
            client: source.client,
            clientSnapshot: source.clientSnapshot,
            product: source.product,
            productSnapshot: source.productSnapshot,
            lineItems: (source.lineItems ?? []).map((lineItem) => ({
              ...(lineItem.product ? { product: lineItem.product } : {}),
              productSnapshot: lineItem.productSnapshot,
              productionSpecifications: lineItem.productionSpecifications,
            })),
            salesPersonName: source.salesPersonName,
            productionSpecifications: source.productionSpecifications,
            status: "DRAFT",
            approvalRequired,
            notes: source.notes,
            createdBy: actorId,
            updatedBy: actorId,
            ...(kind === "REVISION"
              ? {
                  revision: nextRevision,
                  rootQuotation: rootId,
                  previousRevision: source._id,
                }
              : {}),
            statusHistory: [
              {
                status: "DRAFT",
                action:
                  kind === "REVISION"
                    ? `Revision created: ${changeSummary}`
                    : `Duplicated from ${source.quotationNumber}`,
                actor: actorId,
                at: now,
              },
            ],
          },
        ],
        { session },
      );
      created = {
        _id: copy._id.toString(),
        quotationNumber: copy.quotationNumber,
        status: copy.status,
        revision: copy.revision,
      };
    });
    if (!created) throw new Error("Quotation draft could not be created.");
    return created;
  } finally {
    await session.endSession();
  }
}
