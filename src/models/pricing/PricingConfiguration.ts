import {
  model,
  models,
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const pricingConfigurationSchema = new Schema(
  {
    version: { type: Number, required: true, min: 1, immutable: true },
    isActive: { type: Boolean, required: true, default: true },
    effectiveFrom: { type: Date, required: true, immutable: true },
    name: { type: String, required: true, maxlength: 120, immutable: true },
    configuration: { type: Schema.Types.Mixed, required: true, immutable: true },
    changeSummary: { type: String, required: true, maxlength: 1000, immutable: true },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

pricingConfigurationSchema.index({ version: 1 }, { unique: true });
pricingConfigurationSchema.index(
  { isActive: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);

type PricingConfigurationRecord = InferSchemaType<
  typeof pricingConfigurationSchema
>;
export const PricingConfigurationModel: Model<PricingConfigurationRecord> =
  (models.PricingConfiguration as
    | Model<PricingConfigurationRecord>
    | undefined) ??
  model<PricingConfigurationRecord>(
    "PricingConfiguration",
    pricingConfigurationSchema,
  );
