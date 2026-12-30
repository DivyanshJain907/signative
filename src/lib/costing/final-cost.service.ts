import { calculateCarriage } from "@/lib/costing/carriage.service";
import { calculateCorrosion } from "@/lib/costing/corrosion.service";
import { calculateDieCutting } from "@/lib/costing/die-cutting.service";
import { calculateLamination } from "@/lib/costing/lamination.service";
import { calculatePaper } from "@/lib/costing/paper.service";
import { calculatePasting } from "@/lib/costing/pasting.service";
import { calculatePrinting } from "@/lib/costing/printing.service";
import { calculatePvcPet } from "@/lib/costing/pvc.service";
import { calculateTreatments } from "@/lib/costing/treatment.service";
import { decimal, requireRate } from "@/lib/costing/decimal";
import { CostingRuleError } from "@/lib/costing/errors";
import { normalizeCostingDimensions } from "@/lib/costing/normalize-dimensions";
import type {
  CostingSpecifications,
  PricingConfiguration,
} from "@/types/costing";

export function calculateJobCost(
  input: CostingSpecifications,
  pricing: PricingConfiguration,
  printingMachineId?: string,
) {
  const paper = calculatePaper(input.paper, pricing);
  const printing = calculatePrinting(
    input.paper,
    input.printing,
    pricing,
    printingMachineId,
  );
  const lamination = calculateLamination(
    input.paper,
    input.laminations,
    input.laminationDoubleSide,
    pricing,
  );
  const treatment = calculateTreatments(
    input.paper,
    input.treatment,
    pricing,
  );
  const corrosion = calculateCorrosion(input.paper, input.corrosion, pricing);
  const die = calculateDieCutting(input.paper, input.dieCutting, pricing);
  const pvcSideCount = input.pvcPet.reduce(
    (total, material) => total + material.sides,
    0,
  );
  const pasting = calculatePasting(
    paper.totalBoxes,
    input.pasting,
    pricing,
    pvcSideCount || 1,
  );
  const pvcPet = calculatePvcPet(paper.totalBoxes, input.pvcPet, pricing);
  const carriage = calculateCarriage(input.paper);

  let labour = decimal(0);
  if (pricing.labourAndJsc.enabled) {
    labour = requireRate(
      pricing.labourAndJsc.labourFixedCharge,
      "Admin-enabled labour",
    );
  }

  const moduleCosts = {
    paper: paper.cost,
    printing: printing.cost,
    lamination: lamination.cost,
    treatment: treatment.cost,
    corrosion: corrosion.cost,
    dieMaking: die.dieMakingCost,
    dieCutting: die.dieCuttingCost,
    embossing: die.embossingCost,
    pasting: pasting.cost,
    pvcPet: pvcPet.cost,
    carriage,
    labour,
  };
  const total = Object.values(moduleCosts).reduce(
    (sum, moduleCost) => sum.plus(moduleCost),
    decimal(0),
  );

  return {
    total,
    moduleCosts,
    metrics: {
      paperWeight: paper.weight.toString(),
      totalBoxes: paper.totalBoxes.toString(),
      printingMachineId: printing.machineId,
      chargeablePrintingSheets: printing.chargeableSheets,
      printingSide: printing.side,
      dieCuttingImpressions: die.impressions,
      chargeableDieCuttingImpressions: die.chargeableImpressions,
      lamination: lamination.breakdown,
      treatment: treatment.costs,
      pasting: pasting.operationCosts,
      pvcPet: pvcPet.breakdown,
    },
  };
}

export function calculateConfiguredJobCost(
  input: CostingSpecifications,
  pricing: PricingConfiguration,
  printingMachineId?: string,
) {
  let normalizedInput = normalizeCostingDimensions(input);
  if (normalizedInput.paper.presetId) {
    const preset = pricing.paper.presets.find(
      (candidate) => candidate.id === normalizedInput.paper.presetId,
    );
    if (!preset) {
      throw new CostingRuleError(
        "The selected product preset is no longer available.",
        "INVALID_COSTING_INPUT",
        400,
      );
    }
    normalizedInput = {
      ...normalizedInput,
      paper: {
        ...normalizedInput.paper,
        length: preset.paperLength,
        breadth: preset.paperBreadth,
        gsm: preset.gsm,
        paperType: preset.paperType,
      },
    };
  }
  return calculateJobCost(normalizedInput, pricing, printingMachineId);
}
