import { CostingRuleError } from "@/lib/costing/errors";
import { decimal, requireRate } from "@/lib/costing/decimal";
import type { CostingInput, PricingConfiguration } from "@/types/costing";
import type Decimal from "decimal.js";

export function calculatePasting(
  totalBoxes: number | string | Decimal,
  input: CostingInput["pasting"],
  pricing: PricingConfiguration,
  windowSideMultiplier = 1,
) {
  const costs: Record<string, string> = {};
  let total = decimal(0);
  const operations = [
    {
      name: "window",
      selection: input.window,
      multiplier: windowSideMultiplier,
      rate:
        input.window === "NONE"
          ? null
          : pricing.pasting.windowPerThousandBoxes[input.window],
    },
    {
      name: "side",
      selection: input.side,
      multiplier: 1,
      rate:
        input.side === "NONE"
          ? null
          : pricing.pasting.sidePerThousandBoxes[input.side],
    },
    {
      name: "bottom",
      selection: input.bottom,
      multiplier: 1,
      rate:
        input.bottom === "NONE"
          ? null
          : pricing.pasting.bottomPerThousandBoxes[input.bottom],
    },
    {
      name: "sideTape",
      selection: input.sideTape,
      multiplier: 1,
      rate:
        input.sideTape === "NONE"
          ? null
          : pricing.pasting.sideTapePerThousandBoxes[input.sideTape],
    },
  ];

  for (const { name: operation, selection, rate, multiplier } of operations) {
    if (selection === "NONE") continue;
    if (rate === undefined) {
      throw new CostingRuleError(
        `${operation} pasting rate is not configured for ${selection}.`,
        "MISSING_PRICING",
      );
    }
    const amount = requireRate(rate, `${operation} pasting`)
      .mul(totalBoxes)
      .div(1000)
      .mul(multiplier);
    costs[operation] = amount.toString();
    total = total.plus(amount);
  }

  return { cost: total, operationCosts: costs };
}

