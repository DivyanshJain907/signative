import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PRICING_CONFIGURATION } from "@/lib/costing/default-configuration";
import { CostingRuleError } from "@/lib/costing/errors";
import {
  calculateSellingPrice,
  employeeUpliftOptions,
  hasAppliedUpliftSlab,
  selectUpliftSlab,
} from "@/lib/quotations/selling-price.service";
import type { PricingConfiguration } from "@/types/costing";

function pricingWithSlabs(): PricingConfiguration {
  return {
    ...DEFAULT_PRICING_CONFIGURATION,
    sellingPrice: {
      ...DEFAULT_PRICING_CONFIGURATION.sellingPrice,
      defaultSlabId: "standard",
      upliftSlabs: [
        {
          id: "standard",
          name: "Standard",
          percentage: 30,
          active: true,
          employeeSelectable: false,
        },
        {
          id: "special",
          name: "Special",
          percentage: 50,
          active: true,
          employeeSelectable: true,
        },
        {
          id: "disabled",
          name: "Disabled",
          percentage: 60,
          active: false,
          employeeSelectable: true,
        },
      ],
    },
  };
}

test("calculates cost uplift, not gross margin, with decimal rounding", () => {
  const pricing = pricingWithSlabs();
  for (const [uplift, expected] of [
    [30, "130.00"],
    [40, "140.00"],
    [50, "150.00"],
    [60, "160.00"],
  ] as const) {
    assert.equal(
      calculateSellingPrice(100, uplift, pricing).sellingPrice,
      expected,
    );
  }
  assert.equal(
    calculateSellingPrice("0.10", 30, pricing).sellingPrice,
    "0.13",
  );
});

test("employees can choose only permitted active slabs and otherwise use default", () => {
  const pricing = pricingWithSlabs();
  assert.equal(selectUpliftSlab("special", "EMPLOYEE", pricing).id, "special");
  assert.equal(selectUpliftSlab("disabled", "EMPLOYEE", pricing).id, "standard");
  assert.equal(selectUpliftSlab("unknown", "EMPLOYEE", pricing).id, "standard");
  assert.equal(selectUpliftSlab("disabled", "ADMIN", pricing).id, "standard");
});

test("employee uplift options expose selectable slab names without percentages", () => {
  assert.deepEqual(employeeUpliftOptions(pricingWithSlabs()), [
    { id: "special", name: "Special" },
  ]);
});

test("fails closed when the active default slab is unavailable", () => {
  const pricing = pricingWithSlabs();
  pricing.sellingPrice.defaultSlabId = "disabled";
  assert.throws(
    () => selectUpliftSlab(undefined, "EMPLOYEE", pricing),
    CostingRuleError,
  );
});

test("recognizes only final prices tied to an applied uplift slab", () => {
  assert.equal(hasAppliedUpliftSlab({ upliftSlabId: "standard" }), true);
  assert.equal(hasAppliedUpliftSlab({ upliftSlabId: "" }), false);
  assert.equal(hasAppliedUpliftSlab({ upliftPercentage: 30 }), false);
  assert.equal(hasAppliedUpliftSlab(null), false);
});
