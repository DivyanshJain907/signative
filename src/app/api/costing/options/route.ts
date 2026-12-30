import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { DEFAULT_PRICING_CONFIGURATION } from "@/lib/costing/default-configuration";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";

export async function GET() {
  try {
    await requireUser();
    await connectToDatabase();
    const active = await PricingConfigurationModel.findOne({ isActive: true })
      .select("version configuration")
      .lean();
    const config =
      (active?.configuration as typeof DEFAULT_PRICING_CONFIGURATION | undefined) ??
      DEFAULT_PRICING_CONFIGURATION;

    return NextResponse.json({
      configurationVersion: active?.version ?? null,
      printingMachines: config.printing.machines.map((machine) => ({
        id: machine.id,
        name: machine.name,
        machineLength: machine.machineLength,
        machineBreadth: machine.machineBreadth,
        allowRotation: machine.allowRotation,
      })),
      presets: config.paper.presets.map((preset) => ({
        id: preset.id,
        name: preset.name,
        productLength: preset.productLength,
        productBreadth: preset.productBreadth,
        paperLength: preset.paperLength,
        paperBreadth: preset.paperBreadth,
        gsm: preset.gsm,
        paperType: preset.paperType,
      })),
      laminationOptions: [
        "GLOSSY",
        "MATT",
        "THERMAL",
        "VELVET",
        "GOLD_FOIL_MATT",
        "GOLD_FOIL_GLOSSY",
      ],
      treatmentOptions: ["HOT_FOILING", "HYBRID_UV", "SPOT_UV"],
      corrosionOptions: ["WHITE", "BROWN"],
      dieComplexities: ["LESS_TECHNICAL", "TECHNICAL", "MORE_TECHNICAL"],
      varnishEnabled: false,
      warning: null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
