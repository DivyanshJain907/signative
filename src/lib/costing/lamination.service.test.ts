import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PRICING_CONFIGURATION } from "@/lib/costing/default-configuration";
import { calculateLamination } from "@/lib/costing/lamination.service";

const paper = {
  length: 15,
  breadth: 20,
  gsm: 300,
  numberOfSheets: 1200,
  boxesPerSheet: 1,
  paperType: "SBS" as const,
};

test("single-side lamination uses the configured rate once", () => {
  const result = calculateLamination(
    paper,
    ["GLOSSY"],
    false,
    DEFAULT_PRICING_CONFIGURATION,
  );

  assert.equal(result.cost.toString(), "1224");
  assert.equal(result.breakdown.GLOSSY, "1224");
});

test("double-side lamination doubles each selected lamination cost", () => {
  const result = calculateLamination(
    paper,
    ["GLOSSY"],
    true,
    DEFAULT_PRICING_CONFIGURATION,
  );

  assert.equal(result.cost.toString(), "2448");
  assert.equal(result.breakdown.GLOSSY, "2448");
});
