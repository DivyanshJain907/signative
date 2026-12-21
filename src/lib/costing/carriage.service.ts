import { decimal } from "@/lib/costing/decimal";
import type { CostingInput } from "@/types/costing";

const CARRIAGE_RATE_PER_KG = 2.5;

export function calculateCarriage(
  paper: CostingInput["paper"],
  required: boolean,
) {
  if (!required) return decimal(0);
  return decimal(paper.length)
    .mul(paper.breadth)
    .mul(paper.gsm)
    .mul(paper.numberOfSheets)
    .div(1550)
    .div(1000)
    .mul(CARRIAGE_RATE_PER_KG);
}
