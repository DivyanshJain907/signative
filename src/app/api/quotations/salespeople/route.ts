import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { CompanySettings } from "@/models/CompanySettings";

export async function GET() {
  try {
    await requireUser();
    await connectToDatabase();
    const settings = await CompanySettings.findOne({ key: "company" }).select("salesPersons").lean();
    return NextResponse.json({ salesPersons: settings?.salesPersons ?? [] });
  } catch (error) {
    return handleApiError(error);
  }
}
