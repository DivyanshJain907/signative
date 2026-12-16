import {
  model,
  models,
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const quotationRevisionSchema = new Schema(
  {
    quotationRoot: {
      type: Schema.Types.ObjectId,
      ref: "Quotation",
      required: true,
      immutable: true,
    },
    sourceQuotation: {
      type: Schema.Types.ObjectId,
      ref: "Quotation",
      required: true,
      immutable: true,
    },
    revision: { type: Number, required: true, immutable: true },
    snapshot: { type: Schema.Types.Mixed, required: true, immutable: true },
    changedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    changeSummary: { type: String, required: true, maxlength: 1000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

quotationRevisionSchema.index({ quotationRoot: 1, revision: -1 });

type QuotationRevisionRecord = InferSchemaType<typeof quotationRevisionSchema>;
export const QuotationRevisionModel: Model<QuotationRevisionRecord> =
  (models.QuotationRevision as Model<QuotationRevisionRecord> | undefined) ??
  model<QuotationRevisionRecord>(
    "QuotationRevision",
    quotationRevisionSchema,
  );
