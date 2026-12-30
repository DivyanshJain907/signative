"use client";

import { ArrowLeft, FileText, FolderOpen, Trash2, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type QuotationRow = {
  _id: string;
  quotationNumber: string;
  client?: { name?: string; companyName?: string };
  salesPersonName?: string;
  product?: { name?: string };
  createdBy?: { name?: string };
  status: string;
  finalSellingPrice?: string;
  createdAt: string;
  validUntil?: string;
};

const statuses = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED", "SENT_TO_CLIENT", "ACCEPTED", "DECLINED", "EXPIRED"];
const displayDate = (value: string) => new Date(value).toLocaleDateString("en-IN");
const displayPrice = (value?: string) => value ? `₹${Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—";
const sellerName = (record: QuotationRow) => record.salesPersonName?.trim() || "Unassigned";
const companyName = (record: QuotationRow) => record.client?.companyName?.trim() || record.client?.name?.trim() || "Unknown company";

export function QuotationHistoryPanel({ role, approvalQueue = false }: { role: "ADMIN" | "EMPLOYEE"; approvalQueue?: boolean }) {
  const [records, setRecords] = useState<QuotationRow[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [product, setProduct] = useState("");
  const [salesPerson, setSalesPerson] = useState("");
  const [status, setStatus] = useState(approvalQueue ? "PENDING_APPROVAL" : "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(role === "ADMIN" ? 1 : page), limit: role === "ADMIN" ? "100" : "20" });
    if (query.trim()) params.set("q", query.trim());
    if (product.trim()) params.set("product", product.trim());
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);

    void (async () => {
      const fetchPage = async (requestedPage: number) => {
        const pageParams = new URLSearchParams(params);
        pageParams.set("page", String(requestedPage));
        const response = await fetch(`/api/quotations?${pageParams}`, { cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Quotation history could not be loaded.");
        return body;
      };
      const first = await fetchPage(role === "ADMIN" ? 1 : page);
      let results = first.quotations as QuotationRow[];
      if (role === "ADMIN" && first.pagination.pages > 1) {
        const remaining = await Promise.all(Array.from({ length: first.pagination.pages - 1 }, (_, index) => fetchPage(index + 2)));
        results = results.concat(...remaining.map((item) => item.quotations as QuotationRow[]));
      }
      if (!active) return;
      setRecords(results);
      setPages(role === "ADMIN" ? 1 : first.pagination.pages);
      setTotal(first.pagination.total);
      setError("");
    })()
      .catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, query, product, status, from, to, role, refreshKey]);

  async function deleteQuotation(record: QuotationRow) {
    if (
      !window.confirm(
        `Delete quotation ${record.quotationNumber}? This cannot be undone. Its costing snapshots and linked revisions will be retained.`,
      )
    ) {
      return;
    }

    setDeleteError("");
    setDeletingId(record._id);
    try {
      const response = await fetch(`/api/quotations/${record._id}`, {
        method: "DELETE",
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error ?? "Quotation could not be deleted.");
      }
      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (reason) {
      setDeleteError(
        reason instanceof Error ? reason.message : "Quotation could not be deleted.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const salesPeople = Array.from(new Set(records.map(sellerName))).sort((a, b) => a.localeCompare(b));
  const detailBase = role === "ADMIN" ? "/admin/quotation" : "/employee/quotation";
  const filterKey = [query, product, salesPerson, status, from, to].join("|");

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{approvalQueue ? "Administrator review" : "Quotation records"}</p>
          <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">{approvalQueue ? "Approval queue" : role === "ADMIN" ? "Quotation history" : "My quotations"}</h1>
          <p className="mt-1 text-sm text-slate-500">{approvalQueue ? "Review submitted quotations and approve or reject them." : role === "ADMIN" ? "Browse quotation files by salesperson, then company." : "Search and filter your quotation records."}</p>
        </div>
        {!approvalQueue && (
          <Link
            href={role === "ADMIN" ? "/admin/new-quotation" : "/employee/new-quotation"}
            className="inline-flex h-10 items-center justify-center rounded-md bg-[#a51e2a] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#861722]"
          >
            Create New Quotation
          </Link>
        )}
      </header>

      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</p>}
      {deleteError && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{deleteError}</p>}
      <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-[11px] font-semibold text-slate-600">Search quotation, client, company or salesperson<input value={query} onChange={(event) => { setPage(1); setQuery(event.target.value); }} placeholder="Search..." className="mt-1.5 h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs font-normal" /></label>
        <label className="text-[11px] font-semibold text-slate-600">Product<input value={product} onChange={(event) => { setPage(1); setProduct(event.target.value); }} placeholder="Product name" className="mt-1.5 h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs font-normal" /></label>
        {role === "ADMIN" && !approvalQueue && <label className="text-[11px] font-semibold text-slate-600">Salesperson<select value={salesPerson} onChange={(event) => setSalesPerson(event.target.value)} className="mt-1.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-normal"><option value="">All salespeople</option>{salesPeople.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>}
        {!approvalQueue && <label className="text-[11px] font-semibold text-slate-600">Status<select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }} className="mt-1.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-normal"><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select></label>}
        <label className="text-[11px] font-semibold text-slate-600">From<input type="date" value={from} onChange={(event) => { setPage(1); setFrom(event.target.value); }} className="mt-1.5 h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs" /></label>
        <label className="text-[11px] font-semibold text-slate-600">To<input type="date" value={to} onChange={(event) => { setPage(1); setTo(event.target.value); }} className="mt-1.5 h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs" /></label>
      </section>

      {role === "ADMIN" && !approvalQueue ? (
        <AdminQuotationFolders key={filterKey} records={records} loading={loading} total={total} detailBase={detailBase} salesPersonFilter={salesPerson} onDelete={deleteQuotation} deletingId={deletingId} />
      ) : (
        <QuotationTable records={records} loading={loading} total={total} page={page} pages={pages} setPage={setPage} detailBase={detailBase} role={role} onDelete={deleteQuotation} deletingId={deletingId} />
      )}
    </section>
  );
}

function AdminQuotationFolders({ records, loading, total, detailBase, salesPersonFilter, onDelete, deletingId }: { records: QuotationRow[]; loading: boolean; total: number; detailBase: string; salesPersonFilter: string; onDelete: (record: QuotationRow) => void; deletingId: string | null }) {
  const [selectedSeller, setSelectedSeller] = useState<string | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null);
  const filtered = records.filter((record) => !salesPersonFilter || sellerName(record) === salesPersonFilter);
  const sellers = groupBy(filtered, sellerName);
  const currentSellerRecords = selectedSeller ? filtered.filter((record) => sellerName(record) === selectedSeller) : [];
  const companies = groupBy(currentSellerRecords, companyName);
  const files = selectedCompany ? currentSellerRecords.filter((record) => companyName(record) === selectedCompany) : [];

  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button type="button" onClick={() => { setSelectedSeller(null); setSelectedCompany(null); }} className={`font-semibold ${selectedSeller ? "text-[#214f66] hover:underline" : "text-slate-900"}`}>Salespeople</button>
          {selectedSeller && <><span className="text-slate-300">/</span><button type="button" onClick={() => setSelectedCompany(null)} className={`font-semibold ${selectedCompany ? "text-[#214f66] hover:underline" : "text-slate-900"}`}>{selectedSeller}</button></>}
          {selectedCompany && <><span className="text-slate-300">/</span><span className="font-semibold text-slate-900">{selectedCompany}</span></>}
        </div>
        <p className="text-[11px] text-slate-500">{loading ? "Loading quotations…" : `${total} quotation${total === 1 ? "" : "s"}`}</p>
      </div>

      {selectedSeller && <div className="border-b border-slate-100 px-5 py-3"><button type="button" onClick={() => selectedCompany ? setSelectedCompany(null) : setSelectedSeller(null)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"><ArrowLeft size={14} /> Back</button></div>}

      {loading ? <p className="px-5 py-12 text-center text-xs text-slate-400">Loading quotation folders…</p> : selectedCompany ? (
        <div className="divide-y divide-slate-100">
          {files.map((record) => <div key={record._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50">
            <Link href={`${detailBase}/${record._id}`} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-600"><FileText size={17} /></span><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-900">{record.quotationNumber}</p><p className="mt-1 truncate text-[11px] text-slate-500">{record.client?.name ?? "Client"} · {record.product?.name ?? "Product"}</p></div></div>
              <div className="flex items-center gap-4 text-right"><div><p className="text-xs font-semibold text-slate-800">{displayPrice(record.finalSellingPrice)}</p><p className="mt-1 text-[10px] text-slate-500">{record.status.replaceAll("_", " ")} · {displayDate(record.createdAt)}</p></div><span className="text-xs font-semibold text-[#214f66]">Open</span></div>
            </Link>
            <button type="button" disabled={deletingId !== null} onClick={() => onDelete(record)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-200 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50">
              <Trash2 size={13} /> {deletingId === record._id ? "Deleting…" : "Delete"}
            </button>
          </div>)}
          {files.length === 0 && <p className="px-5 py-12 text-center text-xs text-slate-500">No quotation files in this company folder.</p>}
        </div>
      ) : selectedSeller ? (
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map(([name, items]) => <button key={name} type="button" onClick={() => setSelectedCompany(name)} className="flex min-h-28 items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 text-left hover:border-[#91aebc] hover:bg-slate-50"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#eff5f7] text-[#214f66]"><FolderOpen size={19} /></span><span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-900">{name}</span><span className="mt-1 block text-[11px] text-slate-500">{items.length} quotation file{items.length === 1 ? "" : "s"}</span></span></button>)}
          {companies.length === 0 && <p className="col-span-full px-2 py-10 text-center text-xs text-slate-500">No company folders for this salesperson.</p>}
        </div>
      ) : (
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {sellers.map(([name, items]) => <button key={name} type="button" onClick={() => setSelectedSeller(name)} className="flex min-h-28 items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 text-left hover:border-[#91aebc] hover:bg-slate-50"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#eff5f7] text-[#214f66]"><UserRound size={19} /></span><span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-900">{name}</span><span className="mt-1 block text-[11px] text-slate-500">{items.length} quotation file{items.length === 1 ? "" : "s"}</span></span></button>)}
          {sellers.length === 0 && <p className="col-span-full px-2 py-10 text-center text-xs text-slate-500">No quotations match these filters.</p>}
        </div>
      )}
    </section>
  );
}

function QuotationTable({ records, loading, total, page, pages, setPage, detailBase, role, onDelete, deletingId }: { records: QuotationRow[]; loading: boolean; total: number; page: number; pages: number; setPage: (update: (value: number) => number) => void; detailBase: string; role: "ADMIN" | "EMPLOYEE"; onDelete: (record: QuotationRow) => void; deletingId: string | null }) {
  return <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
    <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">{loading ? "Loading…" : `${total} quotation${total === 1 ? "" : "s"}`}</h2></div>
    <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Quotation</th><th className="px-5 py-3">Client</th><th className="px-5 py-3">Product</th>{role === "ADMIN" && <><th className="px-5 py-3">Created by</th><th className="px-5 py-3">Created</th></>}<th className="px-5 py-3">Status</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Details</th></tr></thead><tbody className="divide-y divide-slate-100">
      {records.map((record) => <tr key={record._id} className="text-slate-700"><td className="px-5 py-3.5 font-semibold text-slate-900">{record.quotationNumber}</td><td className="px-5 py-3.5">{record.client?.name ?? "—"}</td><td className="px-5 py-3.5">{record.product?.name ?? "—"}</td>{role === "ADMIN" && <><td className="px-5 py-3.5">{record.createdBy?.name ?? "—"}</td><td className="px-5 py-3.5">{displayDate(record.createdAt)}</td></>}<td className="px-5 py-3.5">{record.status.replaceAll("_", " ")}</td><td className="px-5 py-3.5">{displayPrice(record.finalSellingPrice)}</td><td className="px-5 py-3.5"><div className="flex items-center gap-3"><Link href={`${detailBase}/${record._id}`} className="font-semibold text-[#214f66] hover:underline">Open</Link>{role === "ADMIN" && <button type="button" disabled={deletingId !== null} onClick={() => onDelete(record)} className="inline-flex items-center gap-1 font-semibold text-red-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50"><Trash2 size={13} />{deletingId === record._id ? "Deleting…" : "Delete"}</button>}</div></td></tr>)}
      {!loading && records.length === 0 && <tr><td colSpan={role === "ADMIN" ? 8 : 6} className="px-5 py-12 text-center text-slate-500">No quotations match these filters.</td></tr>}
      {loading && <tr><td colSpan={role === "ADMIN" ? 8 : 6} className="px-5 py-12 text-center text-slate-400">Loading quotations…</td></tr>}
    </tbody></table></div>
    <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3"><p className="text-[11px] text-slate-500">Page {page} of {Math.max(pages, 1)}</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="h-8 rounded-md border border-slate-300 px-3 text-xs disabled:opacity-40">Previous</button><button type="button" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)} className="h-8 rounded-md border border-slate-300 px-3 text-xs disabled:opacity-40">Next</button></div></div>
  </section>;
}

function groupBy(records: QuotationRow[], keyFor: (record: QuotationRow) => string) {
  const groups = new Map<string, QuotationRow[]>();
  for (const record of records) {
    const key = keyFor(record);
    groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
}
