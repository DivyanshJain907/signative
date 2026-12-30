import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

const ratesPerKgSchema = new Schema(
  {
    SBS: { type: Number, min: 0, default: null },
    WHITE_BACK_DUPLEX: { type: Number, min: 0, default: null },
    GREY_BACK_DUPLEX: { type: Number, min: 0, default: null },
    ART_PAPER: { type: Number, min: 0, default: null },
    ART_CARD: { type: Number, min: 0, default: null },
  },
  { _id: false },
);

const calculatorPaperRatesSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "calculator" },
    ratesPerKg: { type: ratesPerKgSchema, default: () => ({}) },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

type CalculatorPaperRatesRecord = InferSchemaType<
  typeof calculatorPaperRatesSchema
>;
export const CalculatorPaperRatesModel: Model<CalculatorPaperRatesRecord> =
  (models.CalculatorPaperRates as
    | Model<CalculatorPaperRatesRecord>
    | undefined) ??
  model<CalculatorPaperRatesRecord>(
    "CalculatorPaperRates",
    calculatorPaperRatesSchema,
  );
