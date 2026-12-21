import { CostingRuleError } from "@/lib/costing/errors";
import { decimal, requireRate } from "@/lib/costing/decimal";
import type { CostingInput, PricingConfiguration } from "@/types/costing";

export function calculateCorrosion(
  paper: CostingInput["paper"],
  input: CostingInput["corrosion"],
  pricing: PricingConfiguration,
) {
  if (!input.required) return { cost: decimal(0), type: null };
  if (!input.type) {
    throw new CostingRuleError(
      "Select a corrosion type.",
      "INVALID_COSTING_INPUT",
      400,
    );
  }
  const rate = requireRate(
    pricing.corrosion.ratesPerSquareInch[input.type],
    `${input.type} corrosion`,
  );
  return {
    cost: decimal(paper.length)
      .mul(paper.breadth)
      .mul(rate)
      .mul(paper.numberOfSheets)
      .plus(paper.numberOfSheets),
    type: input.type,
  };
}
