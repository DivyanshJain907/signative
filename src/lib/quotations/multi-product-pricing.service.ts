import Decimal from "decimal.js";
import { configuredMoney, decimal } from "@/lib/costing/decimal";
import { CostingRuleError } from "@/lib/costing/errors";
import { calculateSellingPrice } from "@/lib/quotations/selling-price.service";
import type { PricingConfiguration } from "@/types/costing";

export function calculateMultiLineSellingPrice(
  productionCosts: Array<string | number>,
  upliftPercentage: number,
  pricing: PricingConfiguration,
) {
  if (productionCosts.length === 0) {
    throw new CostingRuleError(
      "At least one product cost is required to calculate a quotation.",
      "INVALID_COSTING_INPUT",
      400,
    );
  }

  const exactCosts = productionCosts.map(decimal);
  const totalProductionCost = exactCosts.reduce(
    (total, cost) => total.plus(cost),
    decimal(0),
  );
  const total = calculateSellingPrice(
    totalProductionCost.toString(),
    upliftPercentage,
    pricing,
  );
  const finalTotal = decimal(total.sellingPrice);
  const costTotal = exactCosts.reduce(
    (sum, cost) => sum.plus(cost),
    decimal(0),
  );
  const roundingMode =
    pricing.rounding.mode === "HALF_EVEN"
      ? Decimal.ROUND_HALF_EVEN
      : Decimal.ROUND_HALF_UP;
  let allocatedTotal = decimal(0);
  const lineSellingPrices = exactCosts.map((cost, index) => {
    if (index === exactCosts.length - 1) {
      return configuredMoney(finalTotal.minus(allocatedTotal), pricing);
    }
    const ratio = costTotal.isZero()
      ? decimal(1).div(exactCosts.length)
      : cost.div(costTotal);
    const amount = finalTotal
      .mul(ratio)
      .toDecimalPlaces(pricing.rounding.decimalPlaces, roundingMode);
    allocatedTotal = allocatedTotal.plus(amount);
    return configuredMoney(amount, pricing);
  });

  return { ...total, lineSellingPrices };
}
