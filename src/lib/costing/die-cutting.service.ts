import { CostingRuleError } from "@/lib/costing/errors";
import { decimal, requireRate } from "@/lib/costing/decimal";
import type { CostingInput, PricingConfiguration } from "@/types/costing";

const IMPRESSION_RATE_STEP = 1000;

export function calculateDieCutting(
  paper: CostingInput["paper"],
  input: CostingInput["dieCutting"],
  pricing: PricingConfiguration,
) {
  const impressions = paper.numberOfSheets;
  const rate = requireRate(
    pricing.dieCutting.ratePerThousandImpressions[input.complexity],
    `${input.complexity} die cutting`,
  );
  const afterBuffer = Math.max(0, impressions - pricing.dieCutting.bufferSheets);
  const chargeableImpressions = Math.max(
    Math.ceil(afterBuffer / IMPRESSION_RATE_STEP) * IMPRESSION_RATE_STEP,
    IMPRESSION_RATE_STEP,
  );
  const dieCuttingCost = rate
    .mul(chargeableImpressions)
    .div(IMPRESSION_RATE_STEP);

  let dieMakingCost = decimal(0);
  if (input.newDieRequired) {
    if (!input.dieType) {
      throw new CostingRuleError(
        "Select a new die type.",
        "INVALID_COSTING_INPUT",
        400,
      );
    }
    dieMakingCost = requireRate(
      pricing.dieCutting.dieCreationCharges[input.dieType],
      `${input.dieType} die creation`,
    );
  }

  const embossingCost = input.embossBlockRequired
    ? requireRate(pricing.dieCutting.embossBlockCharge, "Emboss block creation")
    : decimal(0);

  return {
    dieMakingCost,
    dieCuttingCost,
    embossingCost,
    impressions,
    chargeableImpressions,
  };
}
