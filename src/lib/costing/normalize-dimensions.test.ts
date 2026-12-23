import assert from "node:assert/strict";
import test from "node:test";
import { normalizeCostingDimensions } from "@/lib/costing/normalize-dimensions";
import { costingInputSchema } from "@/lib/costing/schemas";

function parseInput(value: unknown) {
  const result = costingInputSchema.safeParse(value);
  if (!result.success) throw new Error(JSON.stringify(result.error.issues));
  return result.data;
}

test("normalizes all measured costing dimensions to inches before pricing", () => {
  const input = parseInput({
    quotationId: "quotation-id",
    dimensionUnit: "CENTIMETERS",
    paper: {
      length: 25.4,
      breadth: 50.8,
      gsm: 300,
      numberOfSheets: 1000,
      totalBoxes: 1000,
      paperType: "SBS",
    },
    printing: { side: "SINGLE_SIDE" },
    treatment: {
      hotFoiling: { required: true, length: 2.54, breadth: 5.08 },
      hybridUv: { required: false },
      spotUv: { required: false },
      varnishRequired: false,
    },
    corrosion: { required: false },
    dieCutting: { complexity: "TECHNICAL" },
    pasting: {},
    pvcPet: [
      {
        material: "PVC_150_MICRON",
        length: 2.54,
        breadth: 5.08,
        sides: 2,
      },
    ],
  });

  const normalized = normalizeCostingDimensions(input);
  assert.equal(normalized.dimensionUnit, "INCHES");
  assert.equal(normalized.paper.length, 10);
  assert.equal(normalized.paper.breadth, 20);
  assert.equal(normalized.treatment.hotFoiling.length, 1);
  assert.equal(normalized.treatment.hotFoiling.breadth, 2);
  assert.equal(normalized.pvcPet[0].length, 1);
  assert.equal(normalized.pvcPet[0].breadth, 2);
});

test("leaves inch based costing inputs unchanged", () => {
  const input = parseInput({
    quotationId: "quotation-id",
    dimensionUnit: "INCHES",
    paper: {
      length: 15,
      breadth: 20,
      gsm: 300,
      numberOfSheets: 1000,
      totalBoxes: 1000,
      paperType: "SBS",
    },
    printing: { side: "SINGLE_SIDE" },
    treatment: {
      hotFoiling: { required: false },
      hybridUv: { required: false },
      spotUv: { required: false },
      varnishRequired: false,
    },
    corrosion: { required: false },
    dieCutting: { complexity: "TECHNICAL" },
    pasting: {},
  });

  const normalized = normalizeCostingDimensions(input);
  assert.equal(normalized.paper.length, 15);
  assert.equal(normalized.paper.breadth, 20);
});

test("converts millimeter dimensions to the same inch based values", () => {
  const input = parseInput({
    quotationId: "quotation-id",
    dimensionUnit: "MILLIMETERS",
    paper: {
      length: 254,
      breadth: 508,
      gsm: 300,
      numberOfSheets: 1000,
      totalBoxes: 1000,
      paperType: "SBS",
    },
    printing: { side: "SINGLE_SIDE" },
    treatment: {
      hotFoiling: { required: true, length: 25.4, breadth: 50.8 },
      hybridUv: { required: false },
      spotUv: { required: false },
      varnishRequired: false,
    },
    corrosion: { required: false },
    dieCutting: { complexity: "TECHNICAL" },
    pasting: {},
  });

  const normalized = normalizeCostingDimensions(input);
  assert.equal(normalized.paper.length, 10);
  assert.equal(normalized.paper.breadth, 20);
  assert.equal(normalized.treatment.hotFoiling.length, 1);
  assert.equal(normalized.treatment.hotFoiling.breadth, 2);
});
