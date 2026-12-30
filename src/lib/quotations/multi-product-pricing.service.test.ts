import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PRICING_CONFIGURATION } from "@/lib/costing/default-configuration";
import { calculateMultiLineSellingPrice } from "@/lib/quotations/multi-product-pricing.service";
import type { PricingConfiguration } from "@/types/costing";

function pricing(): PricingConfiguration {
  return {
    ...DEFAULT_PRICING_CONFIGURATION,
    rounding: { ...DEFAULT_PRICING_CONFIGURATION.rounding, decimalPlaces: 2 },
  };
}

test("applies one uplift to combined line costs and allocates proportionally", () => {
  const result = calculateMultiLineSellingPrice([100, 300], 50, pricing());
  assert.equal(result.productionCost, "400.00");
  assert.equal(result.sellingPrice, "600.00");
  assert.deepEqual(result.lineSellingPrices, ["150.00", "450.00"]);
});

test("rounds line allocations so their total exactly equals the quotation total", () => {
  const result = calculateMultiLineSellingPrice([1, 1, 1], 10, pricing());
  assert.equal(result.sellingPrice, "3.30");
  assert.deepEqual(result.lineSellingPrices, ["1.10", "1.10", "1.10"]);

  const remainder = calculateMultiLineSellingPrice([1, 1, 1], 11.34, pricing());
  assert.equal(remainder.sellingPrice, "3.34");
  assert.deepEqual(remainder.lineSellingPrices, ["1.11", "1.11", "1.12"]);
});

test("splits a zero-cost quotation evenly without losing the total", () => {
  const result = calculateMultiLineSellingPrice([0, 0, 0], 50, pricing());
  assert.equal(result.sellingPrice, "0.00");
  assert.deepEqual(result.lineSellingPrices, ["0.00", "0.00", "0.00"]);
});
