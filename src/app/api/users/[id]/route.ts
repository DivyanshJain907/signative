import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { userUpdateSchema } from "@/lib/validation";
import { User } from "@/models/User";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const actor = await requireUser("ADMIN");
    const { id } = await context.params;
    const parsed = userUpdateSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;

    await connectToDatabase();
    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    if (user.role === "ADMIN" && parsed.data.active === false) {
      const activeAdmins = await User.countDocuments({
        role: "ADMIN",
        active: true,
      });
      if (activeAdmins <= 1) {
        return NextResponse.json(
          { error: "The last active admin cannot be deactivated." },
          { status: 409 },
        );
      }
    }

    if (parsed.data.name !== undefined) user.name = parsed.data.name;
    if (parsed.data.active !== undefined) user.active = parsed.data.active;
    if (parsed.data.password) {
      user.passwordHash = await hash(parsed.data.password, 12);
    }
    user.authVersion += 1;
    await user.save();

    await writeAuditLog({
      actorId: actor.id,
      action: "user.updated",
      entityType: "User",
      entityId: user._id.toString(),
      details: {
        changedFields: Object.keys(parsed.data).filter(
          (field) => field !== "password",
        ),
        passwordChanged: Boolean(parsed.data.password),
      },
    });

    return NextResponse.json({
      user: {
        id: user._id.toString(),
        name: user.name,
        username: user.username,
        role: user.role,
        active: user.active,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
