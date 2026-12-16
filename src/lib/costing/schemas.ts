import { z } from "zod";

const nonNegative = z.number().finite().nonnegative();
const positive = z.number().finite().positive();
const optionalRate = nonNegative.nullable();

export const paperTypeSchema = z.enum([
  "SBS",
  "WHITE_BACK_DUPLEX",
  "GREY_BACK_DUPLEX",
  "ART_PAPER",
  "ART_CARD",
]);

const paperPresetSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(100),
  productLength: positive.nullable(),
  productBreadth: positive.nullable(),
  paperLength: positive,
  paperBreadth: positive,
  gsm: positive,
  paperType: paperTypeSchema,
  boxesPerSheet: z.number().int().positive(),
  printingMachineId: z.string().trim().min(1).max(64).nullable(),
});

const printingMachineSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(100),
  paperLength: positive,
  paperBreadth: positive,
  machineLength: positive,
  machineBreadth: positive,
  printingLength: positive,
  printingBreadth: positive,
  allowRotation: z.boolean().default(false),
  rates: z.array(
    z.object({
      chargeableSheets: z.number().int().positive(),
      rate: nonNegative,
    }),
  ),
});

const nullablePricingPolicy = z.enum(["UNRESOLVED", "APPLY_MINIMUM", "IGNORE_MINIMUM"]);

export const pricingConfigurationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  effectiveFrom: z.string().datetime(),
  reviewNotes: z.array(z.string().trim().min(1).max(500)).default([]),
  currency: z.literal("INR").default("INR"),
  rounding: z.object({
    decimalPlaces: z.number().int().min(0).max(4).default(2),
    mode: z.enum(["HALF_UP", "HALF_EVEN"]).default("HALF_UP"),
  }),
  paper: z.object({
    ratesPerKg: z.record(paperTypeSchema, optionalRate),
    presets: z.array(paperPresetSchema),
  }),
  printing: z.object({
    bufferSheets: z.number().int().nonnegative(),
    slabSize: z.number().int().positive(),
    minimumSlab: z.number().int().positive(),
    machines: z.array(printingMachineSchema),
  }),
  lamination: z.object({
    rates: z.record(z.string(), optionalRate),
  }),
  treatment: z.object({
    allowedCombinations: z.array(z.array(z.enum([
      "HOT_FOILING",
      "HYBRID_UV",
      "SPOT_UV",
      "VARNISH",
    ])).min(2).max(4)),
    hotFoiling: z.object({
      ratePerSquareInch: optionalRate,
      minimumProcessingCharge: optionalRate,
      positiveCharge: optionalRate,
      zincBlockRatePerSquareInch: optionalRate,
      blockCreationCharge: optionalRate,
    }),
    hybridUv: z.object({
      ratePerSquareInch: optionalRate,
      minimumProcessingCharge: optionalRate,
      minimumPolicy: nullablePricingPolicy,
      blanketCharge: optionalRate,
      plateCharge: optionalRate,
      demonstratedChargeForReview: optionalRate,
    }),
    spotUv: z.object({
      ratePerSheetByPaperSize: z.record(z.string(), nonNegative),
      minimumProcessingCharge: optionalRate,
      minimumPolicy: nullablePricingPolicy,
      positiveCharge: optionalRate,
      frameCharge: optionalRate,
      fixedAdjustment: nonNegative,
    }),
    varnish: z.object({
      enabled: z.boolean(),
      ratePerSquareInch: optionalRate,
    }),
  }),
  corrosion: z.object({
    ratesPerSquareInch: z.object({
      WHITE: optionalRate,
      BROWN: optionalRate,
    }),
  }),
  dieCutting: z.object({
    ratePerThousandImpressions: z.object({
      LESS_TECHNICAL: optionalRate,
      TECHNICAL: optionalRate,
      MORE_TECHNICAL: optionalRate,
    }),
    dieCreationCharges: z.object({
      NORMAL: optionalRate,
      HARD: optionalRate,
    }),
    embossBlockCharge: optionalRate,
    embossPositiveCharge: optionalRate,
    rubberBlockRatePerSquareInch: optionalRate,
    embossingRatePerThousandImpressions: optionalRate,
    impressionRateStep: z.number().int().positive(),
    maximumConfiguredImpressions: z.number().int().positive(),
  }),
  pasting: z.object({
    windowPerThousandBoxes: z.object({
      THREE_TO_FIVE_INCH: optionalRate,
      SIX_TO_TEN_INCH: optionalRate,
    }),
    sidePerThousandBoxes: z.object({
      AUTOMATIC: optionalRate,
      MANUAL: optionalRate,
    }),
    bottomPerThousandBoxes: z.object({
      FOUR_TO_SEVEN_INCH: optionalRate,
      EIGHT_TO_TWELVE_INCH: optionalRate,
    }),
    sideTapePerThousandBoxes: z.object({
      THREE_TO_FIVE_INCH: optionalRate,
      SIX_TO_TEN_INCH: optionalRate,
    }),
  }),
  pvcPet: z.object({
    factors: z.object({
      PVC_150_MICRON: optionalRate,
      PVC_250_MICRON: optionalRate,
      PET_250_MICRON: optionalRate,
      PET_300_MICRON: optionalRate,
    }),
  }),
  carriage: z.object({
    rate: optionalRate,
  }),
  labourAndJsc: z.object({
    enabled: z.boolean(),
    labourFixedCharge: optionalRate,
    jscFixedCharge: optionalRate,
  }),
  sellingPrice: z.object({
    upliftSlabs: z.array(z.object({
      id: z.string().trim().min(1).max(64),
      name: z.string().trim().min(1).max(100),
      percentage: nonNegative.max(1000),
      active: z.boolean(),
      employeeSelectable: z.boolean(),
    })).default([]),
    defaultSlabId: z.string().trim().min(1).max(64).nullable().default(null),
    employeeCanViewSellingPrice: z.boolean().default(false),
    approvalRequired: z.boolean().default(true),
  }).default({
    upliftSlabs: [],
    defaultSlabId: null,
    employeeCanViewSellingPrice: false,
    approvalRequired: true,
  }),
});

const requiredChoice = z.object({
  required: z.boolean(),
});

const optionalDimension = z.object({
  length: positive.optional(),
  breadth: positive.optional(),
});

export const costingInputSchema = z
  .object({
    quotationId: z.string().min(1),
    paper: z.object({
      presetId: z.string().trim().min(1).max(64).optional(),
      length: positive,
      breadth: positive,
      gsm: positive,
      numberOfSheets: z.number().int().positive().max(10_000_000),
      boxesPerSheet: z.number().int().positive().max(100_000),
      paperType: paperTypeSchema,
    }),
    printing: z.object({
      side: z.enum(["SINGLE_SIDE", "BOTH_SIDES"]),
    }),
    laminations: z.array(z.enum([
      "GLOSSY",
      "MATT",
      "THERMAL",
      "VELVET",
      "THREE_D_HOLOGRAPHIC",
      "GOLD_FOIL_MATT",
      "GOLD_FOIL_GLOSSY",
    ])).default([]),
    treatment: z.object({
      hotFoiling: requiredChoice.extend({
        ...optionalDimension.shape,
        positiveRequired: z.boolean().default(false),
        blockRequired: z.boolean().default(false),
      }),
      hybridUv: requiredChoice.extend({
        blanketRequired: z.boolean().default(false),
        plateRequired: z.boolean().default(false),
      }),
      spotUv: requiredChoice.extend({
        positiveRequired: z.boolean().default(false),
        frameRequired: z.boolean().default(false),
      }),
      varnishRequired: z.boolean().default(false),
    }),
    corrosion: requiredChoice.extend({
      type: z.enum(["WHITE", "BROWN"]).optional(),
    }),
    dieCutting: z.object({
      complexity: z.enum(["LESS_TECHNICAL", "TECHNICAL", "MORE_TECHNICAL"]),
      newDieRequired: z.boolean().default(false),
      dieType: z.enum(["NORMAL", "HARD"]).optional(),
      embossBlockRequired: z.boolean().default(false),
      embossingRequired: z.boolean().default(false),
      embossPositiveRequired: z.boolean().default(false),
      rubberBlockRequired: z.boolean().default(false),
      rubberBlockLength: positive.optional(),
      rubberBlockBreadth: positive.optional(),
    }),
    pasting: z.object({
      window: z.enum(["NONE", "THREE_TO_FIVE_INCH", "SIX_TO_TEN_INCH"]).default("NONE"),
      side: z.enum(["NONE", "AUTOMATIC", "MANUAL"]).default("NONE"),
      bottom: z.enum(["NONE", "FOUR_TO_SEVEN_INCH", "EIGHT_TO_TWELVE_INCH"]).default("NONE"),
      sideTape: z.enum(["NONE", "THREE_TO_FIVE_INCH", "SIX_TO_TEN_INCH"]).default("NONE"),
    }),
    pvcPet: z.array(z.object({
      material: z.enum([
        "PVC_150_MICRON",
        "PVC_250_MICRON",
        "PET_250_MICRON",
        "PET_300_MICRON",
      ]),
      length: positive,
      breadth: positive,
      sides: z.union([z.literal(1), z.literal(2), z.literal(4)]),
    })).max(20).default([]),
    carriageRequired: z.boolean().default(true),
  })
  .superRefine((input, context) => {
    if (input.treatment.hotFoiling.required) {
      if (!input.treatment.hotFoiling.length) {
        context.addIssue({ code: "custom", path: ["treatment", "hotFoiling", "length"], message: "Foiling length is required." });
      }
      if (!input.treatment.hotFoiling.breadth) {
        context.addIssue({ code: "custom", path: ["treatment", "hotFoiling", "breadth"], message: "Foiling breadth is required." });
      }
    }
    if (input.corrosion.required && !input.corrosion.type) {
      context.addIssue({ code: "custom", path: ["corrosion", "type"], message: "Select a corrosion type." });
    }
    if (input.dieCutting.newDieRequired && !input.dieCutting.dieType) {
      context.addIssue({ code: "custom", path: ["dieCutting", "dieType"], message: "Select a new die type." });
    }
    if (input.dieCutting.rubberBlockRequired) {
      if (!input.dieCutting.rubberBlockLength) {
        context.addIssue({ code: "custom", path: ["dieCutting", "rubberBlockLength"], message: "Rubber block length is required." });
      }
      if (!input.dieCutting.rubberBlockBreadth) {
        context.addIssue({ code: "custom", path: ["dieCutting", "rubberBlockBreadth"], message: "Rubber block breadth is required." });
      }
    }
  });
