import { DashboardShell } from "@/components/dashboard-shell";
import { requireUser } from "@/lib/authorization";
import { AuthorizationError } from "@/lib/authorization";
import { redirect } from "next/navigation";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  let user;
  try {
    user = await requireUser("ADMIN");
  } catch (error) {
    if (error instanceof AuthorizationError && error.status === 401) {
      redirect("/login?reason=session-invalid");
    }
    if (error instanceof AuthorizationError && error.status === 403) {
      redirect("/employee");
    }
    throw error;
  }

  return (
    <DashboardShell role={user.role} name={user.name} username={user.username}>
      {children}
    </DashboardShell>
  );
}
