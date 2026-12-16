import { model, models, Schema, type Model } from "mongoose";

type QuotationCounterRecord = {
  financialYear: string;
  sequence: number;
};

const quotationCounterSchema = new Schema<QuotationCounterRecord>(
  {
    financialYear: { type: String, required: true },
    sequence: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

quotationCounterSchema.index({ financialYear: 1 }, { unique: true });

export const QuotationCounter: Model<QuotationCounterRecord> =
  (models.QuotationCounter as Model<QuotationCounterRecord> | undefined) ??
  model<QuotationCounterRecord>("QuotationCounter", quotationCounterSchema);
