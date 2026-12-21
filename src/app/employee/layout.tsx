import { DashboardShell } from "@/components/dashboard-shell";
import { AuthorizationError, requireUser } from "@/lib/authorization";
import { redirect } from "next/navigation";

export default async function EmployeeLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  let user;
  try {
    user = await requireUser("EMPLOYEE");
  } catch (error) {
    if (error instanceof AuthorizationError && error.status === 401) {
      redirect("/login?reason=session-invalid");
    }
    if (error instanceof AuthorizationError && error.status === 403) {
      redirect("/admin");
    }
    throw error;
  }

  return (
    <DashboardShell role={user.role} name={user.name} username={user.username}>
      {children}
    </DashboardShell>
  );
}
