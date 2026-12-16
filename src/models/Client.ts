import {
  model,
  models,
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const clientSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    companyName: { type: String, trim: true, maxlength: 150 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40 },
    address: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    assignedEmployees: [{ type: Schema.Types.ObjectId, ref: "User" }],
    active: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
);

clientSchema.index({ name: 1 });
type ClientRecord = InferSchemaType<typeof clientSchema>;
export const Client: Model<ClientRecord> =
  (models.Client as Model<ClientRecord> | undefined) ??
  model<ClientRecord>("Client", clientSchema);
