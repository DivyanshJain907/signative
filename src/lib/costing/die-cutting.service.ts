import { CostingRuleError } from "@/lib/costing/errors";
import { decimal, requireRate } from "@/lib/costing/decimal";
import type { CostingInput, PricingConfiguration } from "@/types/costing";

export function calculateDieCutting(
  paper: CostingInput["paper"],
  input: CostingInput["dieCutting"],
  pricing: PricingConfiguration,
) {
  const impressions = paper.numberOfSheets;
  if (impressions > pricing.dieCutting.maximumConfiguredImpressions) {
    throw new CostingRuleError(
      `Die cutting is configured up to ${pricing.dieCutting.maximumConfiguredImpressions} impressions.`,
      "INVALID_COSTING_INPUT",
      400,
    );
  }
  const rate = requireRate(
    pricing.dieCutting.ratePerThousandImpressions[input.complexity],
    `${input.complexity} die cutting`,
  );
  const dieCuttingCost = rate
    .mul(impressions)
    .div(pricing.dieCutting.impressionRateStep);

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

  let embossingCost = decimal(0);
  if (input.embossBlockRequired) {
    embossingCost = embossingCost.plus(
      requireRate(
        pricing.dieCutting.embossBlockCharge,
        "Emboss block creation",
      ),
    );
  }
  if (input.embossingRequired) {
    if (input.embossPositiveRequired) {
      embossingCost = embossingCost.plus(
        requireRate(pricing.dieCutting.embossPositiveCharge, "Emboss positive"),
      );
    }
    if (input.rubberBlockRequired) {
      if (!input.rubberBlockLength || !input.rubberBlockBreadth) {
        throw new CostingRuleError(
          "Rubber block dimensions are required.",
          "INVALID_COSTING_INPUT",
          400,
        );
      }
      embossingCost = embossingCost.plus(
        decimal(input.rubberBlockLength)
          .mul(input.rubberBlockBreadth)
          .mul(
            requireRate(
              pricing.dieCutting.rubberBlockRatePerSquareInch,
              "Rubber block",
            ),
          ),
      );
    }
    embossingCost = embossingCost.plus(
      requireRate(
        pricing.dieCutting.embossingRatePerThousandImpressions,
        "Embossing production",
      )
        .mul(impressions)
        .div(pricing.dieCutting.impressionRateStep),
    );
  }

  return { dieMakingCost, dieCuttingCost, embossingCost, impressions };
}
