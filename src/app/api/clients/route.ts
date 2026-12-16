import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { clientSchema } from "@/lib/validation";
import { Client } from "@/models/Client";
import { User } from "@/models/User";

export async function GET() {
  try {
    const actor = await requireUser();
    await connectToDatabase();
    const filter =
      actor.role === "ADMIN"
        ? {}
        : {
            active: true,
            $or: [
              { createdBy: actor.id },
              { assignedEmployees: actor.id },
            ],
          };
    const clients = await Client.find(filter)
      .select(
        actor.role === "ADMIN"
          ? "name companyName email phone address active createdAt assignedEmployees"
          : "name companyName email phone address active createdAt",
      )
      .sort({ name: 1 })
      .lean();
    return NextResponse.json({ clients });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser();
    const parsed = clientSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;

    await connectToDatabase();
    let assignedEmployees = [actor.id];
    if (actor.role === "ADMIN") {
      const assigned = await User.countDocuments({
        _id: { $in: parsed.data.assignedEmployees },
        role: "EMPLOYEE",
        active: true,
      });
      if (assigned !== new Set(parsed.data.assignedEmployees).size) {
        return NextResponse.json(
          { error: "All assigned users must be active employees." },
          { status: 400 },
        );
      }
      assignedEmployees = parsed.data.assignedEmployees;
    }
    const client = await Client.create({
      ...parsed.data,
      assignedEmployees,
      active: true,
      createdBy: actor.id,
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "client.created",
      entityType: "Client",
      entityId: client._id.toString(),
    });
    return NextResponse.json({ client }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
