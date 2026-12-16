import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { AuditLog } from "@/models/AuditLog";

export async function GET() {
  try {
    await requireUser("ADMIN");
    await connectToDatabase();
    const logs = await AuditLog.find()
      .populate("actor", "name username")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return NextResponse.json({ logs });
  } catch (error) {
    return handleApiError(error);
  }
}
