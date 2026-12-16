import { LockKeyhole, UserRound } from "lucide-react";
import { QuotationForm } from "@/components/quotation-form";
import { QuotationHistoryPanel } from "@/components/quotation-history-panel";
import { RecordsPanel } from "@/components/records-panel";
import { requireUser } from "@/lib/authorization";
import { notFound } from "next/navigation";

type RouteProps = { params: Promise<{ section: string }> };

export default async function EmployeeSectionPage({ params }: RouteProps) {
  const { section } = await params;
  switch (section) {
    case "new-quotation":
      return <QuotationForm />;
    case "quotations":
      return <QuotationHistoryPanel role="EMPLOYEE" />;
    case "drafts":
      return (
        <RecordsPanel
          kind="drafts"
          title="Draft quotations"
          description="Drafts created by your account that have not been marked as sent."
        />
      );
    case "clients":
      return (
        <RecordsPanel
          kind="clients"
          title="Client records"
          description="Only active clients assigned to your account are shown."
        />
      );
    case "profile": {
      const user = await requireUser("EMPLOYEE");
      return (
        <section className="space-y-5">
          <header>
            <p className="text-xs font-medium text-slate-500">Account</p>
            <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">My profile</h1>
            <p className="mt-1 text-sm text-slate-500">Your account identity and access role.</p>
          </header>
          <div className="max-w-2xl rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <span className="grid size-10 place-items-center rounded-full bg-[#eaf0f3] text-[#214f66]"><UserRound size={18} /></span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{user.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">@{user.username}</p>
              </div>
            </div>
            <div className="grid gap-4 pt-4 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Role</p>
                <p className="mt-1 text-xs font-medium text-slate-700">Employee</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Permissions</p>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-700"><LockKeyhole size={13} /> Restricted workspace access</p>
              </div>
            </div>
            <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
              Contact an administrator to update your name, reset your password, or change account access.
            </p>
          </div>
        </section>
      );
    }
    default:
      return notFound();
  }
}
