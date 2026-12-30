import { CostingRuleError } from "@/lib/costing/errors";
import { decimal, requireRate } from "@/lib/costing/decimal";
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
  machineId?: string,
) {
  if (input.side === "NONE") {
    return { cost: decimal(0), machineId: null, chargeableSheets: 0, side: input.side };
  }

  const machine = machineId
    ? pricing.printing.machines.find((candidate) => candidate.id === machineId)
    : pricing.printing.machines
        .filter((candidate) => {
          const direct =
            paper.length <= candidate.machineLength &&
            paper.breadth <= candidate.machineBreadth;
          const rotated =
            candidate.allowRotation &&
            paper.length <= candidate.machineBreadth &&
            paper.breadth <= candidate.machineLength;
          return direct || rotated;
        })
        .sort(
          (left, right) =>
            left.machineLength * left.machineBreadth -
            right.machineLength * right.machineBreadth,
        )[0];

  if (!machine) {
    throw new CostingRuleError(
      machineId
        ? "The selected printing machine is not configured."
        : "No configured printing machine can handle the selected paper size.",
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

  const singleSideCost = requireRate(slab.rate, `${machine.id} printing`);
  return {
    cost: input.side === "BOTH_SIDES" ? singleSideCost.mul(2) : singleSideCost,
    machineId: machine.id,
    chargeableSheets,
    side: input.side,
  };
}
