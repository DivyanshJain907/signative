import Decimal from "decimal.js";
import type { CostingSpecifications } from "@/types/costing";

function toInches(
  value: number | undefined,
  unit: CostingSpecifications["dimensionUnit"],
) {
  if (value === undefined || unit === "INCHES") return value;
  const divisor = unit === "CENTIMETERS" ? 2.54 : 25.4;
  return new Decimal(value).div(divisor).toNumber();
}

export function normalizeCostingDimensions(
  input: CostingSpecifications,
): CostingSpecifications {
  const unit = input.dimensionUnit;
  if (unit === "INCHES") return input;

  return {
    ...input,
    dimensionUnit: "INCHES",
    paper: {
      ...input.paper,
      length: toInches(input.paper.length, unit)!,
      breadth: toInches(input.paper.breadth, unit)!,
    },
    treatment: {
      ...input.treatment,
      hotFoiling: {
        ...input.treatment.hotFoiling,
        length: toInches(input.treatment.hotFoiling.length, unit),
        breadth: toInches(input.treatment.hotFoiling.breadth, unit),
        patches: input.treatment.hotFoiling.patches?.map((patch) => ({
          length: toInches(patch.length, unit)!,
          breadth: toInches(patch.breadth, unit)!,
        })),
      },
    },
    pvcPet: input.pvcPet.map((material) => ({
      ...material,
      length: toInches(material.length, unit)!,
      breadth: toInches(material.breadth, unit)!,
    })),
  };
}
