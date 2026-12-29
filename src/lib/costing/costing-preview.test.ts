import assert from "node:assert/strict";
import test from "node:test";
import {
  costingInputSchema,
  costingPreviewInputSchema,
} from "@/lib/costing/schemas";

const specifications = {
  paper: {
    length: 20,
    breadth: 30,
    gsm: 350,
    numberOfSheets: 1000,
    totalBoxes: 4000,
    paperType: "SBS",
  },
  printing: { side: "SINGLE_SIDE" },
  treatment: {
    hotFoiling: { required: false },
    hybridUv: { required: false },
    spotUv: { required: false },
  },
  corrosion: { required: false },
  dieCutting: { complexity: "LESS_TECHNICAL" },
  rateOverrides: { paperRatePerKg: 90 },
  pasting: {
    window: "NONE",
    side: "NONE",
    bottom: "NONE",
    sideTape: "NONE",
  },
};

test("calculator specifications validate without a quotation ID", () => {
  assert.equal(costingPreviewInputSchema.safeParse(specifications).success, true);
  assert.equal(costingInputSchema.safeParse(specifications).success, false);
});

test("calculator requires overrides for selected conditional charges", () => {
  const selectedCharges = {
    ...specifications,
    treatment: {
      ...specifications.treatment,
      hotFoiling: { required: true, patches: [{ length: 1, breadth: 1 }], blockRequired: true, blockType: "SMALL" },
    },
    dieCutting: {
      complexity: "LESS_TECHNICAL",
      newDieRequired: true,
      dieType: "NORMAL",
      embossBlockRequired: true,
    },
  };
  assert.equal(costingPreviewInputSchema.safeParse(selectedCharges).success, false);
  assert.equal(
    costingPreviewInputSchema.safeParse({
      ...selectedCharges,
      rateOverrides: {
        paperRatePerKg: 90,
        hotFoilingBlockCharge: 150,
        dieCreationCharge: 500,
        embossBlockCharge: 250,
      },
    }).success,
    true,
  );
});
