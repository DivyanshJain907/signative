import { CostingRuleError } from "@/lib/costing/errors";
import { decimal, dimensionKey, requireRate } from "@/lib/costing/decimal";
import type { CostingInput, PricingConfiguration } from "@/types/costing";

type TreatmentName = "HOT_FOILING" | "HYBRID_UV" | "SPOT_UV" | "VARNISH";

function spotUvRateForPaperSize(
  length: number,
  breadth: number,
  rates: Record<string, number>,
) {
  const dimensions = [length, breadth].sort((a, b) => a - b);
  const parseSizes = (rule: string) => {
    const sizePattern = /(\d+(?:\.\d+)?)\s*[xX×*]\s*(\d+(?:\.\d+)?)/g;
    return [...rule.matchAll(sizePattern)].map((match) =>
      [Number(match[1]), Number(match[2])].sort((a, b) => a - b),
    );
  };

  for (const [rule, rate] of Object.entries(rates)) {
    const bounds = parseSizes(rule);
    if (bounds.length === 0) continue;

    if (bounds.length === 1 && rule.toLowerCase().includes("above")) {
      if (dimensions[0] >= bounds[0][0] && dimensions[1] >= bounds[0][1]) {
        return rate;
      }
      continue;
    }

    if (bounds.length === 2) {
      const [minimum, maximum] = bounds;
      if (
        dimensions[0] >= minimum[0] &&
        dimensions[1] >= minimum[1] &&
        dimensions[0] <= maximum[0] &&
        dimensions[1] <= maximum[1]
      ) {
        return rate;
      }
      continue;
    }

    // Keep already-published exact-size configurations working during migration.
    if (bounds.length === 1 && dimensions[0] === bounds[0][0] && dimensions[1] === bounds[0][1]) {
      return rate;
    }
  }

  // Existing active configurations may still store the original exact-size
  // keys. Apply the approved size bands using those saved rates until an
  // administrator edits and resaves them with explicit range labels.
  const savedRateForSize = (size: readonly [number, number]) => {
    for (const [rule, rate] of Object.entries(rates)) {
      const sizes = parseSizes(rule);
      if (
        sizes.length === 1 &&
        sizes[0][0] === size[0] &&
        sizes[0][1] === size[1]
      ) {
        return rate;
      }
    }
    return undefined;
  };
  const legacyBands: Array<{
    minimum: readonly [number, number];
    maximum?: readonly [number, number];
    rateSize: readonly [number, number];
  }> = [
    { minimum: [13, 19], maximum: [18.5, 25.5], rateSize: [13, 19] },
    { minimum: [19, 26], maximum: [21.5, 27.5], rateSize: [19, 26] },
    { minimum: [22, 28], rateSize: [22, 28] },
  ];
  for (const band of legacyBands) {
    const matches = band.maximum
      ? dimensions[0] >= band.minimum[0] &&
        dimensions[1] >= band.minimum[1] &&
        dimensions[0] <= band.maximum[0] &&
        dimensions[1] <= band.maximum[1]
      : dimensions[0] >= band.minimum[0] && dimensions[1] >= band.minimum[1];
    if (matches) return savedRateForSize(band.rateSize);
  }

  return undefined;
}

function assertCombinationsAllowed(
  selected: TreatmentName[],
  allowed: TreatmentName[][],
) {
  if (selected.length < 2) return;
  if (selected.includes("HYBRID_UV")) {
    throw new CostingRuleError(
      "Hybrid UV cannot be combined with another treatment.",
      "INCOMPATIBLE_TREATMENTS",
    );
  }
  const permittedPairs = new Set<string>();
  permittedPairs.add(["HOT_FOILING", "SPOT_UV"].sort().join("|"));
  for (const combination of allowed) {
    for (let first = 0; first < combination.length; first += 1) {
      for (let second = first + 1; second < combination.length; second += 1) {
        permittedPairs.add(
          [combination[first], combination[second]].sort().join("|"),
        );
      }
    }
  }
  for (let first = 0; first < selected.length; first += 1) {
    for (let second = first + 1; second < selected.length; second += 1) {
      const pair = [selected[first], selected[second]].sort().join("|");
      if (!permittedPairs.has(pair)) {
        throw new CostingRuleError(
          `Treatment compatibility for ${selected[first]} and ${selected[second]} has not been configured.`,
          "INCOMPATIBLE_TREATMENTS",
        );
      }
    }
  }
}

function applyMinimum(
  processingCost: ReturnType<typeof decimal>,
  minimum: number | null,
  policy: "UNRESOLVED" | "APPLY_MINIMUM" | "IGNORE_MINIMUM",
  description: string,
) {
  if (policy === "UNRESOLVED") {
    throw new CostingRuleError(
      `${description} minimum-charge behavior is unresolved; an administrator must confirm whether to apply or ignore the configured minimum.`,
      "UNRESOLVED_BUSINESS_RULE",
    );
  }
  if (policy === "IGNORE_MINIMUM") return processingCost;
  const minimumCharge = requireRate(minimum, `${description} minimum processing charge`);
  return DecimalMax(processingCost, minimumCharge);
}

function DecimalMax(
  left: ReturnType<typeof decimal>,
  right: ReturnType<typeof decimal>,
) {
  return left.greaterThan(right) ? left : right;
}

export function calculateTreatments(
  paper: CostingInput["paper"],
  input: CostingInput["treatment"],
  pricing: PricingConfiguration,
) {
  const selected: TreatmentName[] = [];
  if (input.hotFoiling.required) selected.push("HOT_FOILING");
  if (input.hybridUv.required) selected.push("HYBRID_UV");
  if (input.spotUv.required) selected.push("SPOT_UV");
  if (input.varnishRequired) selected.push("VARNISH");
  assertCombinationsAllowed(selected, pricing.treatment.allowedCombinations);

  const costs: Record<string, string> = {};
  let total = decimal(0);
  const sheets = decimal(paper.numberOfSheets);
  const paperArea = decimal(paper.length).mul(paper.breadth);

  if (input.hotFoiling.required) {
    const patchAreas = input.hotFoiling.patches?.length
      ? input.hotFoiling.patches.map((patch) => decimal(patch.length).mul(patch.breadth))
      : [decimal(input.hotFoiling.length ?? 0).mul(input.hotFoiling.breadth ?? 0)];
    const area = patchAreas.reduce((sum, patchArea) => sum.plus(patchArea), decimal(0));
    const rate = requireRate(
      pricing.treatment.hotFoiling.ratePerSquareInch,
      "Hot foiling",
    );
    let processing = area.mul(rate).mul(sheets);
    const minimum = requireRate(
      pricing.treatment.hotFoiling.minimumProcessingCharge,
      "Hot foiling minimum processing charge",
    );
    processing = DecimalMax(processing, minimum);

    let hotFoilTotal = processing;
    if (input.hotFoiling.blockRequired) {
      const blockType = input.hotFoiling.blockType;
      if (!blockType) {
        throw new CostingRuleError(
          "Select a hot foiling block type.",
          "INVALID_COSTING_INPUT",
          400,
        );
      }
      hotFoilTotal = hotFoilTotal.plus(
        requireRate(
          pricing.treatment.hotFoiling.blockCharges[blockType],
          `Hot foiling ${blockType.toLowerCase()} block`,
        ),
      );
    }
    costs.hotFoiling = hotFoilTotal.toString();
    total = total.plus(hotFoilTotal);
  }

  if (input.hybridUv.required) {
    const rate = requireRate(
      pricing.treatment.hybridUv.ratePerSquareInch,
      "Hybrid UV",
    );
    const rawProcessing = paperArea.mul(rate).mul(sheets).div(100);
    const processing = applyMinimum(
      rawProcessing,
      pricing.treatment.hybridUv.minimumProcessingCharge,
      pricing.treatment.hybridUv.minimumPolicy,
      "Hybrid UV",
    );
    let hybridTotal = processing;
    if (input.hybridUv.blanketRequired) {
      hybridTotal = hybridTotal.plus(
        requireRate(
          pricing.treatment.hybridUv.blanketCharge,
          "Hybrid UV blanket",
        ),
      );
    }
    if (input.hybridUv.plateRequired) {
      hybridTotal = hybridTotal.plus(
        requireRate(pricing.treatment.hybridUv.plateCharge, "Hybrid UV plate"),
      );
    }
    costs.hybridUv = hybridTotal.toString();
    total = total.plus(hybridTotal);
  }

  if (input.spotUv.required) {
    const paperKey = dimensionKey(paper.length, paper.breadth);
    const rateValue = spotUvRateForPaperSize(
      paper.length,
      paper.breadth,
      pricing.treatment.spotUv.ratePerSheetByPaperSize,
    );
    if (rateValue === undefined) {
      throw new CostingRuleError(
        `Spot UV rate for paper size ${paperKey} is not configured.`,
        "MISSING_PRICING",
      );
    }
    const rawProcessing = requireRate(rateValue, "Spot UV")
      .mul(paper.numberOfSheets);
    let spotTotal = applyMinimum(
      rawProcessing,
      pricing.treatment.spotUv.minimumProcessingCharge,
      pricing.treatment.spotUv.minimumPolicy,
      "Spot UV",
    ).plus(pricing.treatment.spotUv.fixedAdjustment);
    if (input.spotUv.positiveRequired) {
      spotTotal = spotTotal.plus(
        requireRate(
          pricing.treatment.spotUv.positiveCharge,
          "Spot UV positive",
        ),
      );
    }
    if (input.spotUv.frameRequired) {
      spotTotal = spotTotal.plus(
        requireRate(pricing.treatment.spotUv.frameCharge, "Spot UV frame"),
      );
    }
    costs.spotUv = spotTotal.toString();
    total = total.plus(spotTotal);
  }

  if (input.varnishRequired) {
    if (!pricing.treatment.varnish.enabled) {
      throw new CostingRuleError(
        "Varnish has been disabled by an administrator.",
        "INVALID_COSTING_INPUT",
        400,
      );
    }
    const varnish = paperArea
      .mul(
        requireRate(
          pricing.treatment.varnish.ratePerSquareInch,
          "Varnish",
        ),
      )
      .mul(sheets);
    costs.varnish = varnish.toString();
    total = total.plus(varnish);
  }

  return { cost: total, costs };
}
