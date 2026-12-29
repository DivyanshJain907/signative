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
