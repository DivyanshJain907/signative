import type { z } from "zod";
import {
  costingInputSchema,
  pricingConfigurationSchema,
} from "@/lib/costing/schemas";

export type PaperType =
  | "SBS"
  | "WHITE_BACK_DUPLEX"
  | "GREY_BACK_DUPLEX"
  | "ART_PAPER"
  | "ART_CARD";

export type LaminationType =
  | "GLOSSY"
  | "MATT"
  | "THERMAL"
  | "VELVET"
  | "THREE_D_HOLOGRAPHIC"
  | "GOLD_FOIL_MATT"
  | "GOLD_FOIL_GLOSSY";

export type PrimaryTreatment = "HOT_FOILING" | "HYBRID_UV" | "SPOT_UV";

export type PricingConfiguration = z.infer<typeof pricingConfigurationSchema>;
export type CostingInput = z.infer<typeof costingInputSchema>;
export type CostingSpecifications = Omit<CostingInput, "quotationId">;
