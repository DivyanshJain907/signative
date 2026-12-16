import type { Metadata } from "next";
import { DashboardHome } from "@/components/dashboard-home";

export const metadata: Metadata = { title: "Dashboard" };

export default function EmployeeDashboardPage() {
  return <DashboardHome role="EMPLOYEE" />;
}
