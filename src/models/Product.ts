import {
  model,
  models,
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    sku: { type: String, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 1000 },
    active: { type: Boolean, required: true, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

productSchema.index({ sku: 1 }, { unique: true, sparse: true });
type ProductRecord = InferSchemaType<typeof productSchema>;
export const Product: Model<ProductRecord> =
  (models.Product as Model<ProductRecord> | undefined) ??
  model<ProductRecord>("Product", productSchema);
