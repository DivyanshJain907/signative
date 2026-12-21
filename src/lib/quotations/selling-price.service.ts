import { decimal, configuredMoney } from "@/lib/costing/decimal";
import { CostingRuleError } from "@/lib/costing/errors";
import type { PricingConfiguration } from "@/types/costing";
import type { UserRole } from "@/types/domain";

export function hasAppliedUpliftSlab(
  value: unknown,
): value is { upliftSlabId: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const upliftSlabId = (value as Record<string, unknown>).upliftSlabId;
  return typeof upliftSlabId === "string" && upliftSlabId.length > 0;
}

export function selectUpliftSlab(
  requestedSlabId: string | undefined,
  role: UserRole,
  pricing: PricingConfiguration,
) {
  const activeSlabs = pricing.sellingPrice.upliftSlabs.filter(
    (slab) => slab.active,
  );
  const defaultSlab = activeSlabs.find(
    (slab) => slab.id === pricing.sellingPrice.defaultSlabId,
  );
  if (!defaultSlab) {
    throw new CostingRuleError(
      "An active default selling-price uplift slab must be configured by an administrator.",
      "MISSING_PRICING",
    );
  }

  const requested = activeSlabs.find((slab) => slab.id === requestedSlabId);
  if (
    requested &&
    (role === "ADMIN" || requested.employeeSelectable)
  ) {
    return requested;
  }
  return defaultSlab;
}

export function calculateSellingPrice(
  productionCost: string | number,
  upliftPercentage: number,
  pricing: PricingConfiguration,
) {
  const cost = decimal(productionCost);
  const uplift = decimal(upliftPercentage).div(100);
  const sellingPrice = cost.mul(decimal(1).plus(uplift));
  const profit = sellingPrice.minus(cost);
  return {
    productionCost: configuredMoney(cost, pricing),
    sellingPrice: configuredMoney(sellingPrice, pricing),
    profitAmount: configuredMoney(profit, pricing),
  };
}

export function employeeUpliftOptions(pricing: PricingConfiguration) {
  return pricing.sellingPrice.upliftSlabs
    .filter((slab) => slab.active && slab.employeeSelectable)
    .map(({ id, name }) => ({ id, name }));
}
