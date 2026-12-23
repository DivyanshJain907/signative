import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

const companySettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "company" },
    companyName: { type: String, required: true, default: "SIGNATIVE" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    address: { type: String, default: "" },
    salesPersons: { type: [{ type: String, trim: true, maxlength: 150 }], default: [] },
    quotationPrefix: { type: String, required: true, default: "SGN" },
    quotationValidityDays: { type: Number, min: 1, max: 365, default: 30 },
    paymentTerms: { type: String, maxlength: 1000, default: "" },
    deliveryTerms: { type: String, maxlength: 1000, default: "" },
    quotationConditions: { type: String, maxlength: 3000, default: "" },
    authorizedSignatory: { type: String, maxlength: 100, default: "" },
    taxEnabled: { type: Boolean, default: false },
    taxLabel: { type: String, maxlength: 40, default: "GST" },
    taxRatePercent: { type: Number, min: 0, max: 100, default: 0 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

type CompanySettingsRecord = InferSchemaType<typeof companySettingsSchema>;
export const CompanySettings: Model<CompanySettingsRecord> =
  (models.CompanySettings as Model<CompanySettingsRecord> | undefined) ??
  model<CompanySettingsRecord>("CompanySettings", companySettingsSchema);
