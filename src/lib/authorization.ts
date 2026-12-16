import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/User";
import type { UserRole } from "@/types/domain";

export class AuthorizationError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403,
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}

export async function requireUser(role?: UserRole) {
  const session = await getServerSession(authOptions);
  const user = session?.user;

  if (!user?.id || !user.role) {
    throw new AuthorizationError("Authentication required.", 401);
  }

  await connectToDatabase();
  const record = await User.findById(user.id).select("name username role active authVersion").lean();
  if (
    !record ||
    !record.active ||
    record.authVersion !== user.authVersion ||
    record.role !== user.role
  ) {
    throw new AuthorizationError("Your session is no longer valid.", 401);
  }
  if (role && record.role !== role) {
    throw new AuthorizationError("You do not have permission to do this.", 403);
  }

  return {
    id: record._id.toString(),
    name: record.name,
    username: record.username,
    role: record.role,
  };
}
