"use client";

import {
  ArrowUpRight,
  Building2,
  Calculator,
  ClipboardList,
  FileText,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { UserRole } from "@/types/domain";

type QuotationSummary = {
  _id: string;
  quotationNumber: string;
  status: string;
  createdAt: string;
  client?: { name?: string };
  createdBy?: { name?: string };
};

type ActivitySummary = {
  _id: string;
  action: string;
  entityType: string;
  createdAt: string;
  actor?: { name?: string };
};

type DashboardPayload = {
  stats: Record<string, number>;
  recentQuotations: QuotationSummary[];
  recentActivities?: ActivitySummary[];
};

const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function DashboardHome({ role }: { role: UserRole }) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Dashboard data could not be loaded.");
        return (await response.json()) as DashboardPayload;
      })
      .then(setData)
      .catch(() => setError("Dashboard data could not be loaded. Check the database connection and try again."));
  }, []);

  const isAdmin = role === "ADMIN";
  const stats = data?.stats;
  const cards = [
    { label: "Total Quotations", value: stats?.totalQuotations, icon: FileText },
    { label: "Today's Quotations", value: stats?.todayQuotations, icon: ClipboardList },
    { label: "This Month", value: stats?.monthQuotations, icon: ArrowUpRight },
    ...(isAdmin
      ? [
          { label: "Total Clients", value: stats?.clients, icon: Building2 },
          { label: "Total Employees", value: stats?.employees, icon: Users },
        ]
      : [{ label: "Permitted Clients", value: stats?.clients, icon: Building2 }]),
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {isAdmin ? "Company overview" : "Your workspace"}
          </p>
          <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">
            {isAdmin ? "Dashboard" : "Good to see you"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? "A clear view of quotations and recent operations."
              : "Your quotation activity and assigned client records."}
          </p>
        </div>
        <Link
          href={isAdmin ? "/admin/calculator" : "/employee/new-quotation"}
          prefetch={false}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-md bg-[#a51e2a] px-4 text-xs font-semibold text-white hover:bg-[#861722] sm:self-auto"
        >
          {isAdmin ? "Open price calculator" : "Create quotation"}
          {isAdmin ? <Calculator size={16} /> : <ArrowUpRight size={15} />}
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Overview metrics">
        {cards.map(({ label, value, icon: Icon }) => (
          <article key={label} className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between">
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <span className="grid size-8 place-items-center rounded-md bg-slate-50 text-slate-500">
                <Icon size={16} strokeWidth={1.8} />
              </span>
            </div>
            <p className="mt-4 text-[26px] font-semibold tracking-tight text-slate-900">
              {value ?? (data ? 0 : "—")}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">Live records</p>
          </article>
        ))}
      </section>

      <div className={`grid gap-5 ${isAdmin ? "xl:grid-cols-[1.55fr_1fr]" : ""}`}>
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {isAdmin ? "Recent quotations" : "My recent quotations"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">Latest activity across accessible records</p>
            </div>
            <Link
              href={isAdmin ? "/admin/quotations" : "/employee/quotations"}
              prefetch={false}
              className="text-xs font-semibold text-[#315d72] hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.08em] text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Quotation</th>
                  <th className="px-4 py-3 font-semibold">Client</th>
                  {isAdmin && <th className="px-4 py-3 font-semibold">Created by</th>}
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.recentQuotations.map((quote) => (
                  <tr key={quote._id} className="text-slate-700">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{quote.quotationNumber}</td>
                    <td className="px-4 py-3.5">{quote.client?.name ?? "—"}</td>
                    {isAdmin && <td className="px-4 py-3.5">{quote.createdBy?.name ?? "—"}</td>}
                    <td className="px-4 py-3.5">{dateFormat.format(new Date(quote.createdAt))}</td>
                    <td className="px-5 py-3.5"><StatusBadge status={quote.status} /></td>
                  </tr>
                ))}
                {data && data.recentQuotations.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin ? 5 : 4} className="px-5 py-12 text-center">
                      <p className="text-sm font-medium text-slate-700">No quotations yet</p>
                      <p className="mt-1 text-xs text-slate-500">New quotation records will appear here.</p>
                    </td>
                  </tr>
                )}
                {!data && !error && (
                  <tr><td colSpan={5} className="px-5 py-12 text-center text-xs text-slate-400">Loading records…</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {isAdmin && (
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Recent activities</h2>
              <p className="mt-1 text-xs text-slate-500">Latest audited account and record changes</p>
            </div>
            <div className="divide-y divide-slate-100">
              {data?.recentActivities?.map((activity) => (
                <div key={activity._id} className="flex gap-3 px-5 py-3.5">
                  <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500">
                    <ClipboardList size={14} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800">{formatAction(activity.action)}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {activity.actor?.name ?? "System"} · {dateFormat.format(new Date(activity.createdAt))}
                    </p>
                  </div>
                </div>
              ))}
              {data && (!data.recentActivities || data.recentActivities.length === 0) && (
                <div className="px-5 py-12 text-center">
                  <p className="text-sm font-medium text-slate-700">No activity recorded</p>
                  <p className="mt-1 text-xs text-slate-500">Changes will be tracked here.</p>
                </div>
              )}
              {!data && !error && <div className="px-5 py-12 text-center text-xs text-slate-400">Loading activity…</div>}
            </div>
            <div className="border-t border-slate-100 px-5 py-3">
              <Link href="/admin/audit" prefetch={false} className="text-xs font-semibold text-[#315d72] hover:underline">
                Open audit logs
              </Link>
            </div>
          </section>
        )}
      </div>

      {!isAdmin && (
        <section className="rounded-lg border border-[#dce7ec] bg-[#f1f6f8] p-5">
          <p className="text-xs font-semibold text-[#214f66]">Quotation entry guidance</p>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-600">
            Quotation amounts are entered manually in Phase 1. Production costing, confidential internal rates, and pricing formulas are not available in the employee workspace.
          </p>
        </section>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const style =
    status === "ACCEPTED"
      ? "bg-emerald-50 text-emerald-700"
      : status === "REJECTED"
        ? "bg-red-50 text-red-700"
        : status === "SENT"
          ? "bg-sky-50 text-sky-700"
          : "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${style}`}>
      {status}
    </span>
  );
}

function formatAction(action: string) {
  return action
    .replaceAll(".", " ")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
