import { z } from "zod";
import { DIMENSION_UNITS } from "@/lib/dimension-units";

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
      blockCharges: z.object({
        SMALL: optionalRate.default(null),
        BIG: optionalRate.default(null),
      }).default({ SMALL: null, BIG: null }),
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
    bufferSheets: z.number().int().nonnegative().default(200),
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
  carriage: z.object({}).default({}),
  labourAndJsc: z.object({
    enabled: z.boolean(),
    labourFixedCharge: optionalRate,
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
    approvalRequired: z.boolean().default(true),
  }).default({
    upliftSlabs: [],
    defaultSlabId: null,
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

const costingSpecificationsBaseSchema = z.object({
    dimensionUnit: z.enum(DIMENSION_UNITS).default("INCHES"),
    paper: z.object({
      presetId: z.string().trim().min(1).max(64).optional(),
      length: positive,
      breadth: positive,
      gsm: positive,
      numberOfSheets: z.number().int().positive().max(10_000_000),
      totalBoxes: z.number().int().positive().max(1_000_000_000_000),
      paperType: paperTypeSchema,
    }),
    printing: z.object({
      side: z.enum(["NONE", "SINGLE_SIDE", "BOTH_SIDES"]),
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
    laminationDoubleSide: z.boolean().default(false),
    treatment: z.object({
      hotFoiling: requiredChoice.extend({
        ...optionalDimension.shape,
        patches: z.array(z.object({ length: positive, breadth: positive })).max(20).optional(),
        blockRequired: z.boolean().default(false),
        blockType: z.enum(["SMALL", "BIG"]).optional(),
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
      sides: z.number().int().positive(),
    })).max(20).default([]),
  });

const validateCostingSpecifications = (
  input: z.infer<typeof costingSpecificationsBaseSchema>,
  context: z.RefinementCtx,
) => {
  if (input.treatment.hotFoiling.required) {
    const patches = input.treatment.hotFoiling.patches;
    if (patches?.length) {
      patches.forEach((patch, index) => {
        if (!patch.length) {
          context.addIssue({ code: "custom", path: ["treatment", "hotFoiling", "patches", index, "length"], message: `Foil patch ${index + 1} length is required.` });
        }
        if (!patch.breadth) {
          context.addIssue({ code: "custom", path: ["treatment", "hotFoiling", "patches", index, "breadth"], message: `Foil patch ${index + 1} breadth is required.` });
        }
      });
    } else {
      if (!input.treatment.hotFoiling.length) {
        context.addIssue({ code: "custom", path: ["treatment", "hotFoiling", "length"], message: "Foiling length is required." });
      }
      if (!input.treatment.hotFoiling.breadth) {
        context.addIssue({ code: "custom", path: ["treatment", "hotFoiling", "breadth"], message: "Foiling breadth is required." });
      }
    }
    if (input.treatment.hotFoiling.blockRequired && !input.treatment.hotFoiling.blockType) {
      context.addIssue({ code: "custom", path: ["treatment", "hotFoiling", "blockType"], message: "Select a hot foiling block type." });
    }
  }
  if (input.corrosion.required && !input.corrosion.type) {
    context.addIssue({ code: "custom", path: ["corrosion", "type"], message: "Select a corrosion type." });
  }
  if (input.dieCutting.newDieRequired && !input.dieCutting.dieType) {
    context.addIssue({ code: "custom", path: ["dieCutting", "dieType"], message: "Select a new die type." });
  }
};

export const costingInputSchema = costingSpecificationsBaseSchema
  .extend({
    quotationId: z.string().min(1),
    lineItemId: z.string().min(1).optional(),
  })
  .superRefine(validateCostingSpecifications);

export const costingPreviewInputSchema = costingSpecificationsBaseSchema
  .extend({
    printing: costingSpecificationsBaseSchema.shape.printing.extend({
      machineId: z.string().trim().min(1).max(64).optional(),
    }),
    rateOverrides: z.object({
      paperRatePerKg: nonNegative,
      hotFoilingBlockCharge: nonNegative.optional(),
      dieCreationCharge: nonNegative.optional(),
      embossBlockCharge: nonNegative.optional(),
    }),
  })
  .superRefine((input, context) => {
    const { rateOverrides, ...specifications } = input;
    validateCostingSpecifications(specifications, context);

    if (
      specifications.treatment.hotFoiling.required &&
      specifications.treatment.hotFoiling.blockRequired &&
      rateOverrides.hotFoilingBlockCharge === undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["rateOverrides", "hotFoilingBlockCharge"],
        message: "Enter the hot foiling block charge.",
      });
    }
    if (
      specifications.dieCutting.newDieRequired &&
      rateOverrides.dieCreationCharge === undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["rateOverrides", "dieCreationCharge"],
        message: "Enter the new die charge.",
      });
    }
    if (
      specifications.dieCutting.embossBlockRequired &&
      rateOverrides.embossBlockCharge === undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["rateOverrides", "embossBlockCharge"],
        message: "Enter the emboss block charge.",
      });
    }
  });
