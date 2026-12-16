import { AuthorizationError, requireUser } from "@/lib/authorization";
import { redirect } from "next/navigation";

export default async function Home() {
  try {
    const user = await requireUser();
    redirect(user.role === "ADMIN" ? "/admin" : "/employee");
  } catch (error) {
    if (error instanceof AuthorizationError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }
}
