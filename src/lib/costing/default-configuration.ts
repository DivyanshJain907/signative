import type { PricingConfiguration } from "@/types/costing";

export const DEFAULT_PRICING_CONFIGURATION: PricingConfiguration = {
  name: "SIGNATIVE Phase 2 — owner supplied rates",
  effectiveFrom: "2026-04-01T00:00:00.000Z",
  currency: "INR",
  reviewNotes: [
    "Printing machine rate slabs and the Cake Box, Pastry Box, Carry Bag, Sandwich Box, and Serving Tray presets must be imported from the workbook.",
    "3D Holographic lamination rate is missing and must be configured by an admin.",
    "Hybrid UV minimum charge behavior (workbook ₹1,800 versus owner-demonstrated ₹2,500) is unresolved; calculator blocks this option until an admin confirms a policy.",
    "Spot UV minimum charge behavior is unresolved; calculator blocks this option until an admin confirms a policy.",
    "Treatment combinations are not assumed. Admin must explicitly allow each combination.",
    "Paper weight is converted from the inch-based gram calculation to kilograms before applying the configured per-kg paper rate.",
  ],
  rounding: {
    decimalPlaces: 2,
    mode: "HALF_UP",
  },
  paper: {
    ratesPerKg: {
      SBS: 80,
      WHITE_BACK_DUPLEX: 56,
      GREY_BACK_DUPLEX: 50,
      ART_PAPER: 82,
      ART_CARD: 87,
    },
    presets: [],
  },
  printing: {
    bufferSheets: 200,
    slabSize: 1000,
    minimumSlab: 1000,
    machines: [
      {
        id: "MACHINE_1",
        name: "15 × 20 / 19 × 26",
        paperLength: 15,
        paperBreadth: 20,
        machineLength: 19,
        machineBreadth: 26,
        printingLength: 18.5,
        printingBreadth: 25.5,
        allowRotation: false,
        rates: [],
      },
      {
        id: "MACHINE_2",
        name: "20 × 30",
        paperLength: 20,
        paperBreadth: 30,
        machineLength: 20,
        machineBreadth: 30,
        printingLength: 19.5,
        printingBreadth: 29.5,
        allowRotation: false,
        rates: [],
      },
      {
        id: "MACHINE_3",
        name: "22 × 32 / 25 × 37",
        paperLength: 22,
        paperBreadth: 32,
        machineLength: 25,
        machineBreadth: 37,
        printingLength: 24.5,
        printingBreadth: 36.5,
        allowRotation: false,
        rates: [],
      },
      {
        id: "MACHINE_4",
        name: "28 × 40",
        paperLength: 28,
        paperBreadth: 40,
        machineLength: 28,
        machineBreadth: 40,
        printingLength: 27,
        printingBreadth: 39,
        allowRotation: false,
        rates: [],
      },
    ],
  },
  lamination: {
    rates: {
      GLOSSY: 0.34,
      MATT: 0.45,
      THERMAL: 0.67,
      VELVET: 2.6,
      THREE_D_HOLOGRAPHIC: null,
      GOLD_FOIL_MATT: 2,
      GOLD_FOIL_GLOSSY: 1.4,
    },
  },
  treatment: {
    allowedCombinations: [],
    hotFoiling: {
      ratePerSquareInch: 0.0175,
      minimumProcessingCharge: 1500,
      positiveCharge: 150,
      zincBlockRatePerSquareInch: 12,
      blockCreationCharge: 2000,
    },
    hybridUv: {
      ratePerSquareInch: 0.7,
      minimumProcessingCharge: 1800,
      minimumPolicy: "UNRESOLVED",
      blanketCharge: 1500,
      plateCharge: 600,
      demonstratedChargeForReview: 2500,
    },
    spotUv: {
      ratePerSheetByPaperSize: {
        "13x19 to 18.5x25.5": 2.75,
        "19x26 to 21.5x27.5": 3,
        "22x28 and above": 4,
      },
      minimumProcessingCharge: 1800,
      minimumPolicy: "UNRESOLVED",
      positiveCharge: null,
      frameCharge: null,
      fixedAdjustment: 0,
    },
    varnish: {
      enabled: true,
      ratePerSquareInch: 0.0017,
    },
  },
  corrosion: {
    ratesPerSquareInch: {
      WHITE: 0.015,
      BROWN: 0.01,
    },
  },
  dieCutting: {
    ratePerThousandImpressions: {
      LESS_TECHNICAL: 450,
      TECHNICAL: 650,
      MORE_TECHNICAL: 850,
    },
    dieCreationCharges: {
      NORMAL: 2000,
      HARD: 3000,
    },
    embossBlockCharge: 2000,
    bufferSheets: 200,
  },
  pasting: {
    windowPerThousandBoxes: {
      THREE_TO_FIVE_INCH: 400,
      SIX_TO_TEN_INCH: 500,
    },
    sidePerThousandBoxes: {
      AUTOMATIC: 110,
      MANUAL: 180,
    },
    bottomPerThousandBoxes: {
      FOUR_TO_SEVEN_INCH: 350,
      EIGHT_TO_TWELVE_INCH: 450,
    },
    sideTapePerThousandBoxes: {
      THREE_TO_FIVE_INCH: 600,
      SIX_TO_TEN_INCH: 800,
    },
  },
  pvcPet: {
    factors: {
      PVC_150_MICRON: 0.02,
      PVC_250_MICRON: 0.031,
      PET_250_MICRON: 0.04,
      PET_300_MICRON: 0.06,
    },
  },
  carriage: {
    rate: 2.5,
  },
  labourAndJsc: {
    enabled: false,
    labourFixedCharge: null,
    jscFixedCharge: null,
  },
  sellingPrice: {
    upliftSlabs: [],
    defaultSlabId: null,
    approvalRequired: true,
  },
};
