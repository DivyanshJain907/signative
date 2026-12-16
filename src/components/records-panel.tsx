"use client";

import { AlertCircle, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/dashboard-home";

type PanelKind = "quotations" | "drafts" | "clients" | "audit" | "reports";
type RecordData = Record<string, unknown> & { _id?: string };

const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function RecordsPanel({
  kind,
  title,
  description,
}: {
  kind: PanelKind;
  title: string;
  description: string;
}) {
  const [records, setRecords] = useState<RecordData[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const endpoint =
      kind === "quotations" || kind === "drafts"
        ? `/api/quotations${kind === "drafts" ? "?status=DRAFT" : ""}`
        : kind === "clients"
          ? "/api/clients"
          : kind === "audit"
            ? "/api/audit-logs"
            : "/api/reports";

    fetch(endpoint, { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Records could not be loaded.");
        if (kind === "reports") {
          return [
            ...(body.byStatus ?? []).map((item: RecordData) => ({
              ...item,
              reportGroup: "Status",
            })),
            ...(body.monthly ?? []).map((item: RecordData) => ({
              ...item,
              reportGroup: "Monthly",
            })),
          ];
        }
        return body.quotations ?? body.clients ?? body.logs ?? [];
      })
      .then((items: RecordData[]) => {
        if (active) setRecords(items);
      })
      .catch((reason: Error) => {
        if (active) setError(reason.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [kind]);

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs font-medium text-slate-500">Records</p>
        <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </header>
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          </div>
          <span className="text-[11px] text-slate-500">
            {loading ? "Loading…" : `${records.length} ${records.length === 1 ? "record" : "records"}`}
          </span>
        </div>
        {kind === "quotations" || kind === "drafts" ? (
          <QuotationTable records={records} loading={loading} />
        ) : kind === "clients" ? (
          <ClientTable records={records} loading={loading} />
        ) : kind === "audit" ? (
          <AuditTable records={records} loading={loading} />
        ) : (
          <ReportTable records={records} loading={loading} />
        )}
      </div>
    </section>
  );
}

function TableFrame({
  headers,
  children,
  empty,
  loading,
}: {
  headers: string[];
  children: React.ReactNode;
  empty: boolean;
  loading: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-xs">
        <thead className="bg-slate-50 text-[10px] uppercase tracking-[0.08em] text-slate-500">
          <tr>{headers.map((header) => <th key={header} className="px-5 py-3 font-semibold">{header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {children}
          {!loading && empty && (
            <tr><td colSpan={headers.length} className="px-5 py-14 text-center">
              <p className="text-sm font-medium text-slate-700">No records found</p>
              <p className="mt-1 text-xs text-slate-500">Records will appear here when they are created.</p>
            </td></tr>
          )}
          {loading && <tr><td colSpan={headers.length} className="px-5 py-12 text-center text-xs text-slate-400">Loading records…</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function QuotationTable({ records, loading }: { records: RecordData[]; loading: boolean }) {
  return (
    <TableFrame headers={["Quotation", "Client", "Created by", "Created", "Status"]} empty={records.length === 0} loading={loading}>
      {records.map((record) => (
        <tr key={String(record._id)} className="text-slate-700">
          <td className="px-5 py-3.5 font-medium text-slate-900">{String(record.quotationNumber ?? "—")}</td>
          <td className="px-5 py-3.5">{nestedName(record.client)}</td>
          <td className="px-5 py-3.5">{nestedName(record.createdBy)}</td>
          <td className="px-5 py-3.5">{formatDate(record.createdAt)}</td>
          <td className="px-5 py-3.5"><StatusBadge status={String(record.status ?? "DRAFT")} /></td>
        </tr>
      ))}
    </TableFrame>
  );
}

function ClientTable({ records, loading }: { records: RecordData[]; loading: boolean }) {
  return (
    <TableFrame headers={["Client", "Company", "Email", "Phone", "Status"]} empty={records.length === 0} loading={loading}>
      {records.map((record) => (
        <tr key={String(record._id)} className="text-slate-700">
          <td className="px-5 py-3.5 font-medium text-slate-900">{String(record.name ?? "—")}</td>
          <td className="px-5 py-3.5">{String(record.companyName ?? "—")}</td>
          <td className="px-5 py-3.5">{String(record.email ?? "—")}</td>
          <td className="px-5 py-3.5">{String(record.phone ?? "—")}</td>
          <td className="px-5 py-3.5"><StatusBadge status={record.active === false ? "INACTIVE" : "ACTIVE"} /></td>
        </tr>
      ))}
    </TableFrame>
  );
}

function AuditTable({ records, loading }: { records: RecordData[]; loading: boolean }) {
  return (
    <TableFrame headers={["Activity", "User", "Record", "Date"]} empty={records.length === 0} loading={loading}>
      {records.map((record) => (
        <tr key={String(record._id)} className="text-slate-700">
          <td className="px-5 py-3.5 font-medium text-slate-900">{String(record.action ?? "—").replaceAll(".", " ")}</td>
          <td className="px-5 py-3.5">{nestedName(record.actor)}</td>
          <td className="px-5 py-3.5">{String(record.entityType ?? "—")}{record.entityId ? ` · ${String(record.entityId).slice(-8)}` : ""}</td>
          <td className="px-5 py-3.5">{formatDate(record.createdAt)}</td>
        </tr>
      ))}
    </TableFrame>
  );
}

function ReportTable({ records, loading }: { records: RecordData[]; loading: boolean }) {
  return (
    <TableFrame headers={["Period / grouping", "Value", "Quotations"]} empty={records.length === 0} loading={loading}>
      {records.map((record, index) => {
        const key = record._id as Record<string, unknown> | string;
        const label =
          typeof key === "object" && key
            ? record.reportGroup === "Monthly"
              ? `${key.year}-${String(key.month).padStart(2, "0")}`
              : String(key)
            : String(key ?? "—");
        return (
          <tr key={`${String(record.reportGroup)}-${index}`} className="text-slate-700">
            <td className="px-5 py-3.5 font-medium text-slate-900">{String(record.reportGroup ?? "Summary")}</td>
            <td className="px-5 py-3.5">{label}</td>
            <td className="px-5 py-3.5">{String(record.count ?? 0)}</td>
          </tr>
        );
      })}
    </TableFrame>
  );
}

function nestedName(value: unknown) {
  if (!value || typeof value !== "object") return "—";
  const item = value as { name?: string; username?: string };
  return item.name ?? item.username ?? "—";
}

function formatDate(value: unknown) {
  if (typeof value !== "string" && !(value instanceof Date)) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
}
