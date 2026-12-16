import { QuotationDetail } from "@/components/quotation-detail";
import { requireUser } from "@/lib/authorization";

type RouteProps = { params: Promise<{ id: string }> };

export default async function EmployeeQuotationPage({ params }: RouteProps) {
  await requireUser("EMPLOYEE");
  const { id } = await params;
  return <QuotationDetail id={id} role="EMPLOYEE" />;
}
