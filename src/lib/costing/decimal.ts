import Decimal from "decimal.js";
import { CostingRuleError } from "@/lib/costing/errors";
import type { PricingConfiguration } from "@/types/costing";

Decimal.set({ precision: 50 });

export function decimal(value: number | string | Decimal) {
  return new Decimal(value);
}

export function configuredMoney(
  value: Decimal,
  pricing: PricingConfiguration,
) {
  const roundingMode =
    pricing.rounding.mode === "HALF_EVEN"
      ? Decimal.ROUND_HALF_EVEN
      : Decimal.ROUND_HALF_UP;
  return value.toFixed(pricing.rounding.decimalPlaces, roundingMode);
}

export function requireRate(
  value: number | null | undefined,
  description: string,
) {
  if (value === null || value === undefined) {
    throw new CostingRuleError(
      `${description} rate is not configured.`,
      "MISSING_PRICING",
    );
  }
  return new Decimal(value);
}

export function dimensionKey(length: number, breadth: number) {
  const sides = [length, breadth].sort((a, b) => a - b);
  return `${sides[0]}x${sides[1]}`;
}
