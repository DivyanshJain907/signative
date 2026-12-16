import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/db";
import { Quotation } from "@/models/Quotation";

export async function GET() {
  try {
    await requireUser("ADMIN");
    await connectToDatabase();
    const [byStatus, monthly] = await Promise.all([
      Quotation.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Quotation.aggregate([
        {
          $group: {
            _id: {
              year: { $year: "$createdAt" },
              month: { $month: "$createdAt" },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": -1, "_id.month": -1 } },
        { $limit: 12 },
      ]),
    ]);
    return NextResponse.json({ byStatus, monthly });
  } catch (error) {
    return handleApiError(error);
  }
}
