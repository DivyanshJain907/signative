import { ClientManager } from "@/components/client-manager";
import { CostCalculator } from "@/components/cost-calculator";
import { CostingSnapshotsPanel } from "@/components/costing-snapshots-panel";
import { EmployeeManager } from "@/components/employee-manager";
import { PricingConfigurationManager } from "@/components/pricing-configuration-manager";
import { ProductManager } from "@/components/product-manager";
import { QuotationForm } from "@/components/quotation-form";
import { QuotationHistoryPanel } from "@/components/quotation-history-panel";
import { RecordsPanel } from "@/components/records-panel";
import { SettingsForm } from "@/components/settings-form";
import { ProductionCostingForm } from "@/components/production-costing-form";
import { notFound } from "next/navigation";

type RouteProps = { params: Promise<{ section: string }> };

export default async function AdminSectionPage({ params }: RouteProps) {
  const { section } = await params;
  switch (section) {
    case "new-quotation":
      return <QuotationForm role="ADMIN" />;
    case "calculator":
      return <CostCalculator />;
    case "approvals":
      return <QuotationHistoryPanel role="ADMIN" approvalQueue />;
    case "quotations":
      return <QuotationHistoryPanel role="ADMIN" />;
    case "costing-workflow":
      return <ProductionCostingForm role="ADMIN" showQuotationReference />;
    case "clients":
      return <ClientManager />;
    case "products":
      return <ProductManager />;
    case "employees":
      return <EmployeeManager />;
    case "pricing":
      return <PricingConfigurationManager />;
    case "costing":
      return <CostingSnapshotsPanel />;
    case "reports":
      return (
        <RecordsPanel
          kind="reports"
          title="Reports"
          description="Quotation volume by status and recent month. No profitability or cost reports are available in Phase 1."
        />
      );
    case "audit":
      return (
        <RecordsPanel
          kind="audit"
          title="Audit logs"
          description="A record of recent account and data-management actions."
        />
      );
    case "settings":
      return <SettingsForm />;
    default:
      return notFound();
  }
}
