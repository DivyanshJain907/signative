import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { settingsSchema } from "@/lib/validation";
import { CompanySettings } from "@/models/CompanySettings";

export async function GET() {
  try {
    await requireUser("ADMIN");
    await connectToDatabase();
    const settings = await CompanySettings.findOne({ key: "company" })
      .select("companyName email phone address salesPersons quotationPrefix quotationValidityDays paymentTerms deliveryTerms quotationConditions authorizedSignatory taxEnabled taxLabel taxRatePercent")
      .lean();
    return NextResponse.json({
      settings: settings ?? {
        companyName: "SIGNATIVE",
        email: "",
        phone: "",
        address: "",
        salesPersons: [],
        quotationPrefix: "SGN",
        quotationValidityDays: 30,
        paymentTerms: "",
        deliveryTerms: "",
        quotationConditions: "",
        authorizedSignatory: "",
        taxEnabled: false,
        taxLabel: "GST",
        taxRatePercent: 0,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const actor = await requireUser("ADMIN");
    const parsed = settingsSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;

    await connectToDatabase();
    const settings = await CompanySettings.findOneAndUpdate(
      { key: "company" },
      { $set: { ...parsed.data, updatedBy: actor.id } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    await writeAuditLog({
      actorId: actor.id,
      action: "settings.updated",
      entityType: "CompanySettings",
      entityId: settings?._id.toString(),
    });
    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error);
  }
}
