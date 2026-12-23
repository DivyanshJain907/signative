import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(32)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .transform((value) => value.toLowerCase());

export const passwordSchema = z.string();

export const userCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  username: usernameSchema,
  password: passwordSchema,
  role: z.enum(["ADMIN", "EMPLOYEE"]).default("EMPLOYEE"),
  active: z.boolean().default(true),
});

export const userUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    password: passwordSchema.optional(),
    active: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

export const clientSchema = z.object({
  name: z.string().trim().min(2).max(150),
  companyName: z.string().trim().max(150).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(500).optional(),
  assignedEmployees: z.array(z.string()).default([]),
  active: z.boolean().default(true),
});

export const productSchema = z.object({
  name: z.string().trim().min(2).max(150),
  sku: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((value) => value || undefined),
  description: z.string().trim().max(1000).optional(),
  active: z.boolean().default(true),
});

export const quotationSchema = z.object({
  clientId: z.string().min(1),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(300),
        quantity: z.number().int().positive().max(1_000_000),
        quotedAmount: z.number().nonnegative().max(1_000_000_000),
      }),
    )
    .min(1)
    .max(100),
  grandTotal: z.number().nonnegative().max(10_000_000_000),
  notes: z.string().trim().max(2000).optional(),
  status: z.enum(["DRAFT", "SENT"]).default("DRAFT"),
});

export const settingsSchema = z.object({
  companyName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(254).or(z.literal("")),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(500),
  salesPersons: z.array(z.string().trim().min(1).max(150)).max(100).default([])
    .refine((names) => new Set(names.map((name) => name.toLocaleLowerCase())).size === names.length, "Salesperson names must be unique."),
  quotationPrefix: z.string().trim().min(1).max(10).regex(/^[A-Z0-9-]+$/),
  quotationValidityDays: z.number().int().min(1).max(365).default(30),
  paymentTerms: z.string().trim().max(1000).default(""),
  deliveryTerms: z.string().trim().max(1000).default(""),
  quotationConditions: z.string().trim().max(3000).default(""),
  authorizedSignatory: z.string().trim().max(100).default(""),
  taxEnabled: z.boolean().default(false),
  taxLabel: z.string().trim().min(1).max(40).default("GST"),
  taxRatePercent: z.number().finite().min(0).max(100).default(0),
});
