import {
  model,
  models,
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const quotationItemSchema = new Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 300 },
    quantity: { type: Number, required: true, min: 1 },
    quotedAmount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const quotationStatusEventSchema = new Schema(
  {
    status: {
      type: String,
      enum: [
        "DRAFT",
        "PENDING_APPROVAL",
        "APPROVED",
        "REJECTED",
        "SENT_TO_CLIENT",
        "ACCEPTED",
        "DECLINED",
        "EXPIRED",
        "SENT",
      ],
      required: true,
    },
    action: { type: String, required: true, maxlength: 100 },
    actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, trim: true, maxlength: 1000 },
    at: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const clientSnapshotSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 150 },
    companyName: { type: String, maxlength: 150 },
    email: { type: String, maxlength: 254 },
    phone: { type: String, maxlength: 40 },
    address: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const productSnapshotSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product" },
    name: { type: String, required: true, maxlength: 150 },
    description: { type: String, maxlength: 1000 },
    dimensions: { type: String, maxlength: 200 },
    imageData: { type: String, maxlength: 2_800_000 },
  },
  { _id: false },
);

const quotationLineItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product" },
    productSnapshot: { type: productSnapshotSchema, required: true },
    productionSpecifications: { type: Schema.Types.Mixed },
    costingSnapshot: { type: Schema.Types.ObjectId, ref: "CostingSnapshot" },
  },
  { timestamps: false },
);

const pdfMetadataSchema = new Schema(
  {
    generatedAt: { type: Date, required: true },
    generatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    fileName: { type: String, required: true, maxlength: 200 },
    sha256: { type: String, required: true, maxlength: 64 },
  },
  { _id: false },
);

const quotationSchema = new Schema(
  {
    quotationNumber: { type: String, required: true, unique: true },
    client: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    salesPersonName: { type: String, trim: true, maxlength: 150 },
    clientSnapshot: { type: clientSnapshotSchema },
    product: { type: Schema.Types.ObjectId, ref: "Product" },
    productSnapshot: { type: productSnapshotSchema },
    lineItems: { type: [quotationLineItemSchema], default: [] },
    productionSpecifications: { type: Schema.Types.Mixed },
    costingSnapshot: { type: Schema.Types.ObjectId, ref: "CostingSnapshot" },
    sellingPriceSnapshot: { type: Schema.Types.Mixed },
    finalSellingPrice: { type: String },
    items: { type: [quotationItemSchema], default: [] },
    grandTotal: { type: Number, required: true, min: 0, default: 0 },
    status: {
      type: String,
      enum: [
        "DRAFT",
        "PENDING_APPROVAL",
        "APPROVED",
        "REJECTED",
        "SENT_TO_CLIENT",
        "ACCEPTED",
        "DECLINED",
        "EXPIRED",
        "SENT",
      ],
      required: true,
      default: "DRAFT",
    },
    statusHistory: { type: [quotationStatusEventSchema], default: [] },
    approvalRequired: { type: Boolean, default: true, required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    rejectedBy: { type: Schema.Types.ObjectId, ref: "User" },
    rejectionReason: { type: String, trim: true, maxlength: 1000 },
    reviewedAt: { type: Date },
    validUntil: { type: Date },
    notes: { type: String, trim: true, maxlength: 2000 },
    permittedViewers: [{ type: Schema.Types.ObjectId, ref: "User" }],
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    revision: { type: Number, required: true, default: 1 },
    rootQuotation: { type: Schema.Types.ObjectId, ref: "Quotation" },
    previousRevision: { type: Schema.Types.ObjectId, ref: "Quotation" },
    pdfMetadata: { type: [pdfMetadataSchema], default: [] },
  },
  { timestamps: true },
);

quotationSchema.index({ createdBy: 1, createdAt: -1 });
quotationSchema.index({ client: 1, createdAt: -1 });
quotationSchema.index({ status: 1, createdAt: -1 });
quotationSchema.index({ permittedViewers: 1, createdAt: -1 });
quotationSchema.index({ "productSnapshot.name": 1, createdAt: -1 });

export type QuotationRecord = InferSchemaType<typeof quotationSchema>;
export const Quotation: Model<QuotationRecord> =
  (models.Quotation as Model<QuotationRecord> | undefined) ??
  model<QuotationRecord>("Quotation", quotationSchema);
