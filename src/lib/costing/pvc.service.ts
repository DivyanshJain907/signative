import { decimal, requireRate } from "@/lib/costing/decimal";
import type { CostingInput, PricingConfiguration } from "@/types/costing";
import type Decimal from "decimal.js";

export function calculatePvcPet(
  totalBoxes: number | string | Decimal,
  materials: CostingInput["pvcPet"],
  pricing: PricingConfiguration,
) {
  const boxCount = decimal(totalBoxes);
  let cost = decimal(0);
  const breakdown: string[] = [];

  for (const material of materials) {
    const rate = requireRate(
      pricing.pvcPet.factors[material.material],
      `${material.material} material`,
    );
    const materialCost = decimal(material.length)
      .mul(material.breadth)
      .mul(rate)
      .mul(material.sides)
      .mul(boxCount);
    cost = cost.plus(materialCost);
    breakdown.push(materialCost.toString());
  }

  return { cost, breakdown };
}
