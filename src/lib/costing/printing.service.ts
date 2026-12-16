import { CostingRuleError } from "@/lib/costing/errors";
import { requireRate } from "@/lib/costing/decimal";
import type { CostingInput, PricingConfiguration } from "@/types/costing";

export function chargeablePrintingSheets(
  actualSheets: number,
  bufferSheets: number,
  slabSize: number,
  minimumSlab: number,
) {
  const afterBuffer = Math.max(0, actualSheets - bufferSheets);
  return Math.max(Math.ceil(afterBuffer / slabSize) * slabSize, minimumSlab);
}

export function calculatePrinting(
  paper: CostingInput["paper"],
  input: CostingInput["printing"],
  pricing: PricingConfiguration,
) {
  const machine = pricing.printing.machines
    .filter((candidate) => {
      const direct =
        paper.length <= candidate.paperLength &&
        paper.breadth <= candidate.paperBreadth;
      const rotated =
        candidate.allowRotation &&
        paper.length <= candidate.paperBreadth &&
        paper.breadth <= candidate.paperLength;
      return direct || rotated;
    })
    .sort(
      (left, right) =>
        left.paperLength * left.paperBreadth -
        right.paperLength * right.paperBreadth,
    )[0];

  if (!machine) {
    throw new CostingRuleError(
      "No configured printing machine can handle the selected paper size.",
      "MISSING_PRICING",
    );
  }

  const chargeableSheets = chargeablePrintingSheets(
    paper.numberOfSheets,
    pricing.printing.bufferSheets,
    pricing.printing.slabSize,
    pricing.printing.minimumSlab,
  );
  const slab = machine.rates.find(
    (rate) => rate.chargeableSheets === chargeableSheets,
  );
  if (!slab) {
    throw new CostingRuleError(
      `No printing rate is configured for ${machine.id} at ${chargeableSheets} chargeable sheets.`,
      "MISSING_PRICING",
    );
  }

  return {
    cost: requireRate(slab.rate, `${machine.id} printing`),
    machineId: machine.id,
    chargeableSheets,
    side: input.side,
  };
}
