import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { AuditLog } from "@/models/AuditLog";
import { Client } from "@/models/Client";
import { Quotation } from "@/models/Quotation";
import { User } from "@/models/User";

export async function GET() {
  try {
    const actor = await requireUser();
    await connectToDatabase();

    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setUTCHours(0, 0, 0, 0);
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const quotationFilter =
      actor.role === "ADMIN" ? {} : { createdBy: actor.id };
    const todayFilter = {
      ...quotationFilter,
      createdAt: { $gte: todayStart, $lt: tomorrowStart },
    };
    const monthFilter = {
      ...quotationFilter,
      createdAt: { $gte: monthStart },
    };

    const [totalQuotations, todayQuotations, monthQuotations, recentQuotations] =
      await Promise.all([
        Quotation.countDocuments(quotationFilter),
        Quotation.countDocuments(todayFilter),
        Quotation.countDocuments(monthFilter),
        Quotation.find(quotationFilter)
          .populate("client", "name")
          .populate("createdBy", "name")
          .sort({ createdAt: -1 })
          .limit(6)
          .lean(),
      ]);

    if (actor.role === "EMPLOYEE") {
      const clients = await Client.find({
        active: true,
        $or: [{ createdBy: actor.id }, { assignedEmployees: actor.id }],
      })
        .select("name companyName phone")
        .sort({ name: 1 })
        .lean();
      return NextResponse.json({
        role: actor.role,
        stats: { totalQuotations, todayQuotations, monthQuotations, clients: clients.length },
        recentQuotations,
        clients,
      });
    }

    const [clients, employees, recentActivities] = await Promise.all([
      Client.countDocuments(),
      User.countDocuments({ role: "EMPLOYEE" }),
      AuditLog.find()
        .populate("actor", "name username")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    return NextResponse.json({
      role: actor.role,
      stats: {
        totalQuotations,
        todayQuotations,
        monthQuotations,
        clients,
        employees,
      },
      recentQuotations,
      recentActivities,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
