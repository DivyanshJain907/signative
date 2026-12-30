import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { CalculatorPaperRatesModel } from "@/models/CalculatorPaperRates";

const paperRate = z.number().finite().nonnegative().nullable();
const calculatorPaperRatesSchema = z.object({
  ratesPerKg: z.object({
    SBS: paperRate,
    WHITE_BACK_DUPLEX: paperRate,
    GREY_BACK_DUPLEX: paperRate,
    ART_PAPER: paperRate,
    ART_CARD: paperRate,
  }),
});

export async function GET() {
  try {
    await requireUser("ADMIN");
    await connectToDatabase();
    const settings = await CalculatorPaperRatesModel.findOne({
      key: "calculator",
    })
      .select("ratesPerKg")
      .lean();

    const storedRates = settings?.ratesPerKg;
    return NextResponse.json({
      ratesPerKg: {
        SBS: storedRates?.SBS ?? null,
        WHITE_BACK_DUPLEX: storedRates?.WHITE_BACK_DUPLEX ?? null,
        GREY_BACK_DUPLEX: storedRates?.GREY_BACK_DUPLEX ?? null,
        ART_PAPER: storedRates?.ART_PAPER ?? null,
        ART_CARD: storedRates?.ART_CARD ?? null,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const actor = await requireUser("ADMIN");
    const parsed = calculatorPaperRatesSchema.parse(await request.json());

    await connectToDatabase();
    const settings = await CalculatorPaperRatesModel.findOneAndUpdate(
      { key: "calculator" },
      {
        $set: {
          ratesPerKg: parsed.ratesPerKg,
          updatedBy: actor.id,
        },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    if (!settings) {
      throw new Error("Calculator paper rates could not be saved.");
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "calculator_paper_rates.updated",
      entityType: "CalculatorPaperRates",
      entityId: settings._id.toString(),
    });
    return NextResponse.json({
      ratesPerKg: parsed.ratesPerKg,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
