import { z } from "zod";

const quotationProductLineSchema = z
  .object({
    productId: z.string().min(1).optional(),
    productName: z.string().trim().min(1).max(150).optional(),
    productDescription: z.string().trim().max(1000).optional(),
    productDimensions: z.string().trim().max(200).optional(),
    productImageData: z.string().max(2_800_000).regex(/^data:image\/(png|jpeg);base64,/, "Upload a PNG or JPEG product image under 2 MB.").optional(),
    copyFromLineId: z.string().min(1).optional(),
    copyPrevious: z.boolean().optional(),
  })
  .refine((value) => value.productId || value.productName, {
    path: ["productName"],
    message: "Select a product or provide a product name.",
  });

export const quotationDraftSchema = z
  .object({
    clientId: z.string().min(1),
    salesPersonName: z.string().trim().min(1).max(150),
    productId: z.string().min(1).optional(),
    productName: z.string().trim().min(1).max(150).optional(),
    productDescription: z.string().trim().max(1000).optional(),
    productDimensions: z.string().trim().max(200).optional(),
    productImageData: z.string().max(2_800_000).regex(/^data:image\/(png|jpeg);base64,/, "Upload a PNG or JPEG product image under 2 MB.").optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((value) => value.productId || value.productName, {
    path: ["productName"],
    message: "Select a product or provide a product name.",
  });

export const quotationDraftUpdateSchema = z
  .object({
    clientId: z.string().min(1).optional(),
    salesPersonName: z.string().trim().min(1).max(150).optional(),
    productId: z.string().min(1).nullable().optional(),
    productName: z.string().trim().min(1).max(150).optional(),
    productDescription: z.string().trim().max(1000).optional(),
    productDimensions: z.string().trim().max(200).optional(),
    productImageData: z.string().max(2_800_000).regex(/^data:image\/(png|jpeg);base64,/, "Upload a PNG or JPEG product image under 2 MB.").nullable().optional(),
    addProductLine: quotationProductLineSchema.optional(),
    notes: z.string().trim().max(2000).optional(),
    permittedViewers: z.array(z.string().min(1)).max(100).optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

export const finalizeQuotationSchema = z.object({
  upliftSlabId: z.string().trim().min(1).max(64).optional(),
});

export const quotationReviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reason: z.string().trim().max(1000).optional(),
});

export const quotationStatusSchema = z.object({
  status: z.enum(["SENT_TO_CLIENT", "ACCEPTED", "DECLINED", "EXPIRED"]),
  reason: z.string().trim().max(1000).optional(),
});

export const quotationRevisionSchema = z.object({
  changeSummary: z.string().trim().min(2).max(1000),
});
