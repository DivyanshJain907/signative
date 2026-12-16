"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type QuotationRow = {
  _id: string;
  quotationNumber: string;
  client?: { name?: string; companyName?: string };
  product?: { name?: string };
  createdBy?: { name?: string };
  status: string;
  finalSellingPrice?: string;
  createdAt: string;
  validUntil?: string;
};

const statuses = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "SENT_TO_CLIENT",
  "ACCEPTED",
  "DECLINED",
  "EXPIRED",
];

export function QuotationHistoryPanel({
  role,
  approvalQueue = false,
}: {
  role: "ADMIN" | "EMPLOYEE";
  approvalQueue?: boolean;
}) {
  const [records, setRecords] = useState<QuotationRow[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [product, setProduct] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [status, setStatus] = useState(approvalQueue ? "PENDING_APPROVAL" : "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (query.trim()) params.set("q", query.trim());
    if (product.trim()) params.set("product", product.trim());
    if (employeeId.trim() && role === "ADMIN") params.set("employeeId", employeeId.trim());
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return fetch(`/api/quotations?${params.toString()}`, { cache: "no-store" });
      })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Quotation history could not be loaded.");
        return body;
      })
      .then((body) => {
        if (!active) return;
        setRecords(body.quotations);
        setPages(body.pagination.pages);
        setTotal(body.pagination.total);
        setError("");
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
  }, [page, query, product, employeeId, status, from, to, role]);

  const detailBase = role === "ADMIN" ? "/admin/quotation" : "/employee/quotation";

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs font-medium text-slate-500">{approvalQueue ? "Administrator review" : "Quotation records"}</p>
        <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">
          {approvalQueue ? "Approval queue" : role === "ADMIN" ? "Quotation history" : "My quotations"}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {approvalQueue ? "Review submitted quotations and approve or reject them." : "Search and filter quotation records. Results are paginated on the server."}
        </p>
      </header>
      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</p>}
      <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-[11px] font-semibold text-slate-600">Quotation or client<input value={query} onChange={(event) => { setPage(1); setQuery(event.target.value); }} placeholder="Search..." className="mt-1.5 h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs font-normal" /></label>
        <label className="text-[11px] font-semibold text-slate-600">Product<input value={product} onChange={(event) => { setPage(1); setProduct(event.target.value); }} placeholder="Product name" className="mt-1.5 h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs font-normal" /></label>
        {role === "ADMIN" && <label className="text-[11px] font-semibold text-slate-600">Employee ID<input value={employeeId} onChange={(event) => { setPage(1); setEmployeeId(event.target.value); }} placeholder="User ID" className="mt-1.5 h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs font-normal" /></label>}
        {!approvalQueue && <label className="text-[11px] font-semibold text-slate-600">Status<select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }} className="mt-1.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-normal"><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select></label>}
        <label className="text-[11px] font-semibold text-slate-600">From<input type="date" value={from} onChange={(event) => { setPage(1); setFrom(event.target.value); }} className="mt-1.5 h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs font-normal" /></label>
        <label className="text-[11px] font-semibold text-slate-600">To<input type="date" value={to} onChange={(event) => { setPage(1); setTo(event.target.value); }} className="mt-1.5 h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs font-normal" /></label>
      </section>
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">{loading ? "Loading…" : `${total} quotation${total === 1 ? "" : "s"}`}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr>
              <th className="px-5 py-3">Quotation</th><th className="px-5 py-3">Client</th><th className="px-5 py-3">Product</th>{role === "ADMIN" && <th className="px-5 py-3">Created by</th>}<th className="px-5 py-3">Status</th>{role === "ADMIN" && <th className="px-5 py-3">Created</th>}<th className="px-5 py-3">Amount</th><th className="px-5 py-3">Details</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((record) => (
                <tr key={record._id} className="text-slate-700">
                  <td className="px-5 py-3.5 font-semibold text-slate-900">{record.quotationNumber}</td>
                  <td className="px-5 py-3.5">{record.client?.name ?? "—"}</td>
                  <td className="px-5 py-3.5">{record.product?.name ?? "—"}</td>
                  {role === "ADMIN" && <td className="px-5 py-3.5">{record.createdBy?.name ?? "—"}</td>}
                  <td className="px-5 py-3.5">{record.status.replaceAll("_", " ")}</td>
                  {role === "ADMIN" && <td className="px-5 py-3.5">{new Date(record.createdAt).toLocaleDateString("en-IN")}</td>}
                  <td className="px-5 py-3.5">{record.finalSellingPrice ? `₹${Number(record.finalSellingPrice).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "—"}</td>
                  <td className="px-5 py-3.5"><Link href={`${detailBase}/${record._id}`} className="font-semibold text-[#214f66] hover:underline">Open</Link></td>
                </tr>
              ))}
              {!loading && records.length === 0 && <tr><td colSpan={role === "ADMIN" ? 8 : 6} className="px-5 py-12 text-center text-slate-500">No quotations match these filters.</td></tr>}
              {loading && <tr><td colSpan={8} className="px-5 py-12 text-center text-slate-400">Loading quotations…</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
          <p className="text-[11px] text-slate-500">Page {page} of {Math.max(pages, 1)}</p>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="h-8 rounded-md border border-slate-300 px-3 text-xs disabled:opacity-40">Previous</button>
            <button type="button" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)} className="h-8 rounded-md border border-slate-300 px-3 text-xs disabled:opacity-40">Next</button>
          </div>
        </div>
      </section>
    </section>
  );
}
