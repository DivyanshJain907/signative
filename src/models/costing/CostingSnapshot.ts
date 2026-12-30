import {
  model,
  models,
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const costingSnapshotSchema = new Schema(
  {
    quotation: {
      type: Schema.Types.ObjectId,
      ref: "Quotation",
      required: true,
      immutable: true,
    },
    lineItem: {
      type: Schema.Types.ObjectId,
      immutable: true,
    },
    employee: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    pricingConfiguration: {
      type: Schema.Types.ObjectId,
      ref: "PricingConfiguration",
      required: true,
      immutable: true,
    },
    pricingVersion: { type: Number, required: true, immutable: true },
    inputs: { type: Schema.Types.Mixed, required: true, immutable: true },
    moduleCosts: { type: Schema.Types.Mixed, required: true, immutable: true },
    calculationMetrics: {
      type: Schema.Types.Mixed,
      required: true,
      immutable: true,
    },
    totalJobCost: { type: String, required: true, immutable: true },
    totalJobCostExact: { type: String, immutable: true },
    calculatedAt: { type: Date, required: true, immutable: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

costingSnapshotSchema.index({ quotation: 1, calculatedAt: -1 });
costingSnapshotSchema.index({ employee: 1, calculatedAt: -1 });

type CostingSnapshotRecord = InferSchemaType<typeof costingSnapshotSchema>;
export const CostingSnapshotModel: Model<CostingSnapshotRecord> =
  (models.CostingSnapshot as Model<CostingSnapshotRecord> | undefined) ??
  model<CostingSnapshotRecord>(
    "CostingSnapshot",
    costingSnapshotSchema,
  );
