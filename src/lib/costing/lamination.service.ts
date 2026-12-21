import { CostingRuleError } from "@/lib/costing/errors";
import { decimal, requireRate } from "@/lib/costing/decimal";
import type {
  CostingInput,
  LaminationType,
  PricingConfiguration,
} from "@/types/costing";

export function calculateLamination(
  paper: CostingInput["paper"],
  selections: LaminationType[],
  doubleSide: boolean,
  pricing: PricingConfiguration,
) {
  const area = decimal(paper.length).mul(paper.breadth);
  const sideMultiplier = doubleSide ? 2 : 1;
  let total = decimal(0);
  const breakdown: Record<string, string> = {};

  for (const selection of selections) {
    const rawRate = pricing.lamination.rates[selection];
    if (rawRate === undefined) {
      throw new CostingRuleError(
        `${selection} lamination rate is not configured.`,
        "MISSING_PRICING",
      );
    }
    const rate = requireRate(rawRate, `${selection} lamination`);
    const cost = area
      .mul(rate)
      .div(100)
      .mul(paper.numberOfSheets)
      .mul(sideMultiplier);
    breakdown[selection] = cost.toString();
    total = total.plus(cost);
  }

  return { cost: total, breakdown };
}
