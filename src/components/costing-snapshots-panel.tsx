"use client";

import { useEffect, useState } from "react";

type Snapshot = {
  _id: string;
  quotation?: { quotationNumber?: string };
  employee?: { name?: string; username?: string };
  pricingConfiguration?: { version?: number; name?: string };
  pricingVersion: number;
  totalJobCost: string;
  moduleCosts: Record<string, string>;
  inputs: {
    paper?: {
      paperType?: string;
      length?: number;
      breadth?: number;
      gsm?: number;
      numberOfSheets?: number;
    };
    printing?: { side?: string };
  };
  calculatedAt: string;
};

export function CostingSnapshotsPanel() {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/costing-snapshots", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Costing snapshots could not be loaded.");
        return body.snapshots as Snapshot[];
      })
      .then((records) => { if (active) setSnapshots(records); })
      .catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs font-medium text-slate-500">Confidential · administrator only</p>
        <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">Costing snapshots</h1>
        <p className="mt-1 text-sm text-slate-500">Immutable internal production calculations tied to their pricing-configuration versions.</p>
      </header>
      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</p>}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Saved calculations</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {snapshots.map((snapshot) => (
            <details key={snapshot._id} className="group">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs hover:bg-slate-50">
                <span>
                  <strong className="font-semibold text-slate-900">{snapshot.quotation?.quotationNumber ?? "Quotation"}</strong>
                  <span className="ml-3 text-slate-500">{snapshot.employee?.name ?? snapshot.employee?.username ?? "Employee"}</span>
                </span>
                <span className="flex flex-wrap items-center gap-4 text-slate-500">
                  <span>Pricing v{snapshot.pricingVersion}</span>
                  <span>{formatDate(snapshot.calculatedAt)}</span>
                  <strong className="font-semibold text-slate-900">{money(snapshot.totalJobCost)}</strong>
                </span>
              </summary>
              <div className="grid gap-4 border-t border-slate-100 bg-slate-50/60 px-5 py-4 lg:grid-cols-[1fr_1.2fr]">
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Production specifications</h3>
                  <p className="mt-2 text-xs leading-6 text-slate-700">
                    Paper: {snapshot.inputs.paper?.length} × {snapshot.inputs.paper?.breadth} in · {snapshot.inputs.paper?.gsm} GSM · {snapshot.inputs.paper?.paperType}<br />
                    Sheets: {snapshot.inputs.paper?.numberOfSheets} · Printing: {snapshot.inputs.printing?.side}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-500">{snapshot.pricingConfiguration?.name ?? `Pricing v${snapshot.pricingVersion}`}</p>
                </div>
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Internal module cost breakdown</h3>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
                    {Object.entries(snapshot.moduleCosts).map(([name, amount]) => (
                      <div key={name} className="flex justify-between gap-2 border-b border-slate-200/70 py-1.5 text-[11px]">
                        <span className="capitalize text-slate-600">{name.replaceAll(/([A-Z])/g, " $1")}</span>
                        <span className="font-medium tabular-nums text-slate-800">{money(amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </details>
          ))}
          {!loading && snapshots.length === 0 && <p className="px-5 py-12 text-center text-xs text-slate-500">No costing snapshots have been created.</p>}
          {loading && <p className="px-5 py-10 text-center text-xs text-slate-400">Loading snapshots…</p>}
        </div>
      </div>
    </section>
  );
}

function money(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
