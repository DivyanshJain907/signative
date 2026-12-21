import { decimal, requireRate } from "@/lib/costing/decimal";
import type { CostingInput, PricingConfiguration } from "@/types/costing";

export function calculateCarriage(
  paper: CostingInput["paper"],
  required: boolean,
  pricing: PricingConfiguration,
) {
  if (!required) return decimal(0);
  const rate = requireRate(pricing.carriage.rate, "Carriage");
  return decimal(paper.length)
    .mul(paper.breadth)
    .mul(paper.gsm)
    .mul(paper.numberOfSheets)
    .div(1550)
    .div(1000)
    .mul(rate);
}
