import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PRICING_CONFIGURATION } from "@/lib/costing/default-configuration";
import { calculatePrinting } from "@/lib/costing/printing.service";
import type { CostingInput, PricingConfiguration } from "@/types/costing";

const paper: CostingInput["paper"] = {
  length: 15,
  breadth: 20,
  gsm: 300,
  numberOfSheets: 1200,
  totalBoxes: 1200,
  paperType: "SBS",
};

const pricing: PricingConfiguration = {
  ...DEFAULT_PRICING_CONFIGURATION,
  printing: {
    ...DEFAULT_PRICING_CONFIGURATION.printing,
    machines: DEFAULT_PRICING_CONFIGURATION.printing.machines.map(
      (machine, index) =>
        ({
          ...machine,
          rates: [
            {
              chargeableSheets: 1000,
              rate: index === 0 ? 250 : 100,
            },
          ],
        }),
    ),
  },
};

test("single-side printing uses the configured machine slab rate", () => {
  const result = calculatePrinting(paper, { side: "SINGLE_SIDE" }, pricing);

  assert.equal(result.machineId, "MACHINE_1");
  assert.equal(result.chargeableSheets, 1000);
  assert.equal(result.cost.toString(), "250");
});

test("both-side printing doubles the configured single-side slab rate", () => {
  const result = calculatePrinting(paper, { side: "BOTH_SIDES" }, pricing);

  assert.equal(result.machineId, "MACHINE_1");
  assert.equal(result.chargeableSheets, 1000);
  assert.equal(result.cost.toString(), "500");
});

test("manual printing machine selection overrides automatic size matching", () => {
  const result = calculatePrinting(
    { ...paper, length: 50, breadth: 60 },
    { side: "SINGLE_SIDE" },
    pricing,
    "MACHINE_2",
  );

  assert.equal(result.machineId, "MACHINE_2");
  assert.equal(result.cost.toString(), "100");
});

for (const { length, breadth, machineId } of [
  { length: 19, breadth: 26, machineId: "MACHINE_1" },
  { length: 20, breadth: 30, machineId: "MACHINE_2" },
  { length: 25, breadth: 37, machineId: "MACHINE_3" },
  { length: 25, breadth: 36, machineId: "MACHINE_3" },
  { length: 28, breadth: 40, machineId: "MACHINE_4" },
]) {
  test(`selects ${machineId} for ${length}x${breadth} paper using physical machine size`, () => {
    const result = calculatePrinting(
      { ...paper, length, breadth },
      { side: "SINGLE_SIDE" },
      pricing,
    );

    assert.equal(result.machineId, machineId);
  });
}
