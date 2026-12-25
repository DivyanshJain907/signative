import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { DEFAULT_PRICING_CONFIGURATION } from "@/lib/costing/default-configuration";
import { connectToDatabase } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { pricingConfigurationSchema } from "@/lib/costing/schemas";
import { PricingConfigurationModel } from "@/models/pricing/PricingConfiguration";

function cleanConfigurationForAdmin(configuration: unknown) {
  if (
    typeof configuration !== "object" ||
    configuration === null ||
    Array.isArray(configuration)
  ) {
    return configuration;
  }

  const cleaned = { ...(configuration as Record<string, unknown>) };
  const rawPaper = cleaned.paper;
  if (
    typeof rawPaper === "object" &&
    rawPaper !== null &&
    !Array.isArray(rawPaper)
  ) {
    const paper = { ...(rawPaper as Record<string, unknown>) };
    if (Array.isArray(paper.presets)) {
      paper.presets = paper.presets.map((preset) => {
        if (
          typeof preset !== "object" ||
          preset === null ||
          Array.isArray(preset)
        ) {
          return preset;
        }
        const currentPreset = { ...(preset as Record<string, unknown>) };
        delete currentPreset.boxesPerSheet;
        return currentPreset;
      });
    }
    cleaned.paper = paper;
  }

  const rawDieCutting = cleaned.dieCutting;
  if (
    typeof rawDieCutting === "object" &&
    rawDieCutting !== null &&
    !Array.isArray(rawDieCutting)
  ) {
    const dieCutting = { ...(rawDieCutting as Record<string, unknown>) };
    delete dieCutting.embossPositiveCharge;
    delete dieCutting.rubberBlockRatePerSquareInch;
    delete dieCutting.embossingRatePerThousandImpressions;
    delete dieCutting.impressionRateStep;
    delete dieCutting.maximumConfiguredImpressions;
    if (typeof dieCutting.bufferSheets !== "number") {
      dieCutting.bufferSheets = 200;
    }
    cleaned.dieCutting = dieCutting;
  }

  cleaned.carriage = {};

  const rawTreatment = cleaned.treatment;
  if (
    typeof rawTreatment === "object" &&
    rawTreatment !== null &&
    !Array.isArray(rawTreatment)
  ) {
    const treatment = { ...(rawTreatment as Record<string, unknown>) };
    const rawHotFoiling = treatment.hotFoiling;
    if (
      typeof rawHotFoiling === "object" &&
      rawHotFoiling !== null &&
      !Array.isArray(rawHotFoiling)
    ) {
      const hotFoiling = { ...(rawHotFoiling as Record<string, unknown>) };
      delete hotFoiling.positiveCharge;
      delete hotFoiling.zincBlockRatePerSquareInch;
      delete hotFoiling.blockCreationCharge;
      const rawBlockCharges = hotFoiling.blockCharges;
      hotFoiling.blockCharges = {
        SMALL: null,
        BIG: null,
        ...(typeof rawBlockCharges === "object" &&
        rawBlockCharges !== null &&
        !Array.isArray(rawBlockCharges)
          ? rawBlockCharges
          : {}),
      };
      treatment.hotFoiling = hotFoiling;
    }
    cleaned.treatment = treatment;
  }

  return cleaned;
}

export async function GET() {
  try {
    await requireUser("ADMIN");
    await connectToDatabase();
    const [active, versions] = await Promise.all([
      PricingConfigurationModel.findOne({ isActive: true }).lean(),
      PricingConfigurationModel.find()
        .select("version name effectiveFrom createdAt isActive changeSummary")
        .sort({ version: -1 })
        .limit(50)
        .lean(),
    ]);

    return NextResponse.json({
      active: active
        ? {
            id: active._id.toString(),
            version: active.version,
            name: active.name,
            effectiveFrom: active.effectiveFrom,
            configuration: cleanConfigurationForAdmin(active.configuration),
          }
        : null,
      draft: active ? undefined : DEFAULT_PRICING_CONFIGURATION,
      versions,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  let session: mongoose.ClientSession | undefined;
  try {
    const actor = await requireUser("ADMIN");
    const body = await request.json();
    const parsed = pricingConfigurationSchema.safeParse(body.configuration);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Pricing configuration contains invalid fields.",
          details: parsed.error.issues.map((issue) =>
            `${issue.path.join(".") || "configuration"}: ${issue.message}`,
          ),
        },
        { status: 400 },
      );
    }
    const changeSummary = String(body.changeSummary ?? "").trim();
    if (!changeSummary || changeSummary.length > 1000) {
      return NextResponse.json(
        { error: "Provide a change summary (maximum 1000 characters)." },
        { status: 400 },
      );
    }

    await connectToDatabase();
    session = await mongoose.startSession();
    const activeSession = session;
    let createdVersion = 0;
    let createdId = "";
    await session.withTransaction(async () => {
      const latest = await PricingConfigurationModel.findOne()
        .sort({ version: -1 })
        .session(activeSession);
      createdVersion = (latest?.version ?? 0) + 1;
      await PricingConfigurationModel.updateMany(
        { isActive: true },
        { $set: { isActive: false } },
        { session: activeSession },
      );
      const [created] = await PricingConfigurationModel.create(
        [
          {
            version: createdVersion,
            isActive: true,
            effectiveFrom: new Date(parsed.data.effectiveFrom),
            name: parsed.data.name,
            configuration: parsed.data,
            changeSummary,
            createdBy: actor.id,
          },
        ],
        { session: activeSession },
      );
      createdId = created._id.toString();
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "pricing_configuration.version_created",
      entityType: "PricingConfiguration",
      entityId: createdId,
      details: { version: createdVersion, changeSummary },
    });
    return NextResponse.json(
      { id: createdId, version: createdVersion, active: true },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  } finally {
    await session?.endSession();
  }
}
