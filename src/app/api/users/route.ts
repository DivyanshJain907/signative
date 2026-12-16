import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { userCreateSchema } from "@/lib/validation";
import { User } from "@/models/User";

export async function GET() {
  try {
    await requireUser("ADMIN");
    await connectToDatabase();
    const users = await User.find()
      .select("name username role active lastLoginAt createdAt")
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ users });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser("ADMIN");
    const parsed = userCreateSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;

    await connectToDatabase();
    const passwordHash = await hash(parsed.data.password, 12);
    const user = await User.create({
      ...parsed.data,
      passwordHash,
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "user.created",
      entityType: "User",
      entityId: user._id.toString(),
      details: { role: user.role },
    });
    return NextResponse.json(
      {
        user: {
          id: user._id.toString(),
          name: user.name,
          username: user.username,
          role: user.role,
          active: user.active,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
