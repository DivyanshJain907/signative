import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { clientSchema } from "@/lib/validation";
import { Client } from "@/models/Client";
import { User } from "@/models/User";

type RouteContext = { params: Promise<{ id: string }> };
const clientPatchSchema = clientSchema.partial();

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const actor = await requireUser("ADMIN");
    const { id } = await context.params;
    const parsed = clientPatchSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;

    await connectToDatabase();
    if (parsed.data.assignedEmployees) {
      const ids = parsed.data.assignedEmployees;
      const assigned = await User.countDocuments({
        _id: { $in: ids },
        role: "EMPLOYEE",
        active: true,
      });
      if (assigned !== new Set(ids).size) {
        return NextResponse.json(
          { error: "All assigned users must be active employees." },
          { status: 400 },
        );
      }
    }

    const client = await Client.findByIdAndUpdate(
      id,
      { $set: parsed.data },
      { new: true, runValidators: true },
    ).lean();
    if (!client) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }
    await writeAuditLog({
      actorId: actor.id,
      action: "client.updated",
      entityType: "Client",
      entityId: id,
      details: { changedFields: Object.keys(parsed.data) },
    });
    return NextResponse.json({ client });
  } catch (error) {
    return handleApiError(error);
  }
}
