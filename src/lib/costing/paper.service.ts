import { CostingRuleError } from "@/lib/costing/errors";
import { decimal, requireRate } from "@/lib/costing/decimal";
import type { CostingInput, PricingConfiguration } from "@/types/costing";

export function calculatePaper(
  input: CostingInput["paper"],
  pricing: PricingConfiguration,
) {
  if (input.paperType === "ART_PAPER" && (input.gsm < 90 || input.gsm > 170)) {
    throw new CostingRuleError(
      "Art Paper is configured for 90–170 GSM.",
      "INVALID_COSTING_INPUT",
      400,
    );
  }
  if (input.paperType === "ART_CARD" && input.gsm <= 200) {
    throw new CostingRuleError(
      "Art Card requires a GSM above 200.",
      "INVALID_COSTING_INPUT",
      400,
    );
  }
  const rate = requireRate(
    pricing.paper.ratesPerKg[input.paperType],
    `${input.paperType} paper`,
  );
  const weightInGrams = decimal(input.length)
    .mul(input.breadth)
    .mul(input.gsm)
    .mul(input.numberOfSheets)
    .div(1550);
  const weight = weightInGrams.div(1000);
  const cost = weight.mul(rate);
  const boxes = decimal(input.numberOfSheets).mul(input.boxesPerSheet);

  return { weight, cost, totalBoxes: boxes };
}
