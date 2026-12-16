import { QuotationDetail } from "@/components/quotation-detail";
import { requireUser } from "@/lib/authorization";

type RouteProps = { params: Promise<{ id: string }> };

export default async function AdminQuotationPage({ params }: RouteProps) {
  await requireUser("ADMIN");
  const { id } = await params;
  return <QuotationDetail id={id} role="ADMIN" />;
}
