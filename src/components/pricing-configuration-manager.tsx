"use client";

import { Save } from "lucide-react";
import { useEffect, useState } from "react";
import { ConfigurationFields } from "@/components/configuration-fields";
import { Feedback } from "@/components/employee-manager";

type VersionSummary = {
  _id: string;
  version: number;
  name: string;
  effectiveFrom: string;
  createdAt: string;
  isActive: boolean;
  changeSummary: string;
};

type PricingResponse = {
  active: null | {
    id: string;
    version: number;
    name: string;
    effectiveFrom: string;
    configuration: Record<string, unknown>;
  };
  draft?: Record<string, unknown>;
  versions: VersionSummary[];
};
type UpliftSlab = {
  id: string;
  name: string;
  percentage: number;
  active: boolean;
  employeeSelectable: boolean;
};
type SellingPriceSettings = {
  upliftSlabs: UpliftSlab[];
  defaultSlabId: string | null;
  employeeCanViewSellingPrice: boolean;
  approvalRequired: boolean;
};

const initialSellingPrice: SellingPriceSettings = {
  upliftSlabs: [],
  defaultSlabId: null,
  employeeCanViewSellingPrice: false,
  approvalRequired: true,
};

type ConfigurationPath = Array<string | number>;

function isConfigurationRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function setConfigurationPath(
  root: unknown,
  path: ConfigurationPath,
  value: unknown,
): unknown {
  if (path.length === 0) {
    return value;
  }

  const [key, ...remaining] = path;
  if (Array.isArray(root) && typeof key === "number") {
    const next = [...root];
    next[key] = setConfigurationPath(root[key], remaining, value);
    return next;
  }
  if (isConfigurationRecord(root) && typeof key === "string") {
    return {
      ...root,
      [key]: setConfigurationPath(root[key], remaining, value),
    };
  }
  throw new Error("Invalid pricing configuration path.");
}

export function PricingConfigurationManager() {
  const [configuration, setConfiguration] = useState<Record<string, unknown>>({});
  const [changeSummary, setChangeSummary] = useState("");
  const [versions, setVersions] = useState<VersionSummary[]>([]);
  const [activeVersion, setActiveVersion] = useState<number | null>(null);
  const [sellingPrice, setSellingPrice] = useState(initialSellingPrice);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/pricing-configurations", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Pricing configurations could not be loaded.");
        return body as PricingResponse;
      })
      .then((body) => {
        if (!active) return;
        const configuration = body.active?.configuration ?? body.draft;
        setActiveVersion(body.active?.version ?? null);
        setConfiguration(configuration ?? {});
        if (configuration && typeof configuration === "object") {
          const value = (configuration as Record<string, unknown>).sellingPrice;
          if (value && typeof value === "object") {
            const settings = value as Partial<SellingPriceSettings>;
            setSellingPrice({
              ...initialSellingPrice,
              ...settings,
              upliftSlabs: Array.isArray(settings.upliftSlabs)
                ? settings.upliftSlabs
                : [],
            });
          }
        }
        setVersions(body.versions);
      })
      .catch((reason: Error) => {
        if (active) setError(reason.message);
      });
    return () => {
      active = false;
    };
  }, []);

  function updateSellingPrice(patch: Partial<SellingPriceSettings>) {
    const next = { ...sellingPrice, ...patch };
    setSellingPrice(next);
    setConfiguration((current) => ({ ...current, sellingPrice: next }));
  }

  function updateConfiguration(path: ConfigurationPath, value: unknown) {
    setConfiguration((current) => {
      const next = setConfigurationPath(current, path, value);
      if (!isConfigurationRecord(next)) {
        throw new Error("Pricing configuration must remain an object.");
      }
      return next;
    });
  }

  async function publish() {
    setError("");
    setSuccess("");

    setPending(true);
    try {
      const response = await fetch("/api/admin/pricing-configurations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ configuration, changeSummary }),
      });
      const body = await response.json();
      if (!response.ok) {
        const details = Array.isArray(body.details)
          ? body.details.join(" ")
          : body.details
            ? Object.values(body.details).flat().join(" ")
            : "";
        throw new Error([body.error, details].filter(Boolean).join(" "));
      }
      setActiveVersion(body.version);
      setChangeSummary("");
      setSuccess(`Pricing configuration v${body.version} is now active. Previous versions remain unchanged.`);
      await refreshVersions();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Pricing configuration could not be published.");
    } finally {
      setPending(false);
    }
  }

  async function refreshVersions() {
    const response = await fetch("/api/admin/pricing-configurations", { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? "Pricing versions could not be refreshed.");
    setVersions(body.versions);
  }

  const editableConfiguration = Object.fromEntries(
    Object.entries(configuration).filter(([key]) => key !== "sellingPrice"),
  );

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs font-medium text-slate-500">Confidential · administrator only</p>
        <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">Pricing management</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Pricing is versioned and immutable after publishing. Create a new version for every rate, machine, compatibility, or preset change. Employees cannot access this endpoint or see these values.
        </p>
      </header>
      <Feedback error={error} success={success} />

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            {activeVersion === null ? "Initial configuration" : `Active configuration · v${activeVersion}`}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Configuration is validated on the server. Publishing creates a new immutable version.
          </p>
        </div>
        <div className="space-y-4 p-5">
          <section className="rounded-md border border-slate-200 p-4">
            <h3 className="text-xs font-semibold text-slate-900">Costing rates and options</h3>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">
              Machine selection uses physical machine dimensions; rotation is applied only when enabled. Paper and printing dimensions are informational. Printing machine slab rates are for single-side printing; both-side printing is charged at twice that rate.
            </p>
            <div className="mt-4">
              <ConfigurationFields
                value={editableConfiguration}
                onChange={updateConfiguration}
              />
            </div>
          </section>
          <section className="rounded-md border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold text-slate-900">Selling-price uplift slabs</h3>
                <p className="mt-1 text-[11px] leading-5 text-slate-500">The percentage is a cost uplift: production cost × (1 + uplift / 100). Only active slabs marked employee-selectable are offered to employees.</p>
              </div>
              <button type="button" onClick={() => updateSellingPrice({
                upliftSlabs: [
                  ...sellingPrice.upliftSlabs,
                  {
                    id: `uplift-${crypto.randomUUID()}`,
                    name: "",
                    percentage: 0,
                    active: true,
                    employeeSelectable: false,
                  },
                ],
              })} className="h-9 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Add uplift slab</button>
            </div>
            <label className="mt-4 block max-w-xl text-xs font-medium text-slate-600">
              Default slab
              <select value={sellingPrice.defaultSlabId ?? ""} onChange={(event) => updateSellingPrice({ defaultSlabId: event.target.value || null })} className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm">
                <option value="">Choose an active default</option>
                {sellingPrice.upliftSlabs.filter((slab) => slab.active).map((slab) => <option key={slab.id} value={slab.id}>{slab.name || slab.id}</option>)}
              </select>
            </label>
            <div className="mt-4 space-y-3">
              {sellingPrice.upliftSlabs.map((slab, index) => (
                <div key={slab.id} className="grid gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-[1fr_150px_auto_auto_auto] sm:items-end">
                  <label className="text-[11px] font-medium text-slate-600">Name<input value={slab.name} onChange={(event) => updateSellingPrice({ upliftSlabs: sellingPrice.upliftSlabs.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item) })} maxLength={100} className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs" /></label>
                  <label className="text-[11px] font-medium text-slate-600">Uplift %<input type="number" min={0} max={1000} step="0.01" value={slab.percentage} onChange={(event) => updateSellingPrice({ upliftSlabs: sellingPrice.upliftSlabs.map((item, itemIndex) => itemIndex === index ? { ...item, percentage: Number(event.target.value) } : item) })} className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs" /></label>
                  <label className="flex h-9 items-center gap-1.5 text-[10px] text-slate-700"><input type="checkbox" checked={slab.active} onChange={(event) => updateSellingPrice({ upliftSlabs: sellingPrice.upliftSlabs.map((item, itemIndex) => itemIndex === index ? { ...item, active: event.target.checked } : item) })} /> Active</label>
                  <label className="flex h-9 items-center gap-1.5 text-[10px] text-slate-700"><input type="checkbox" checked={slab.employeeSelectable} onChange={(event) => updateSellingPrice({ upliftSlabs: sellingPrice.upliftSlabs.map((item, itemIndex) => itemIndex === index ? { ...item, employeeSelectable: event.target.checked } : item) })} /> Employee can select</label>
                  <button type="button" onClick={() => updateSellingPrice({
                    upliftSlabs: sellingPrice.upliftSlabs.filter((_, itemIndex) => itemIndex !== index),
                    defaultSlabId: sellingPrice.defaultSlabId === slab.id ? null : sellingPrice.defaultSlabId,
                  })} className="h-9 rounded-md px-2 text-xs font-semibold text-red-700 hover:bg-red-50">Remove</button>
                </div>
              ))}
              {sellingPrice.upliftSlabs.length === 0 && <p className="py-4 text-center text-xs text-slate-500">No slabs configured. Add at least one active default slab before quotation finalization.</p>}
            </div>
            <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
              <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={sellingPrice.approvalRequired} onChange={(event) => updateSellingPrice({ approvalRequired: event.target.checked })} /> Require administrator approval before sending client PDF</label>
              <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={sellingPrice.employeeCanViewSellingPrice} onChange={(event) => updateSellingPrice({ employeeCanViewSellingPrice: event.target.checked })} /> Allow employees to view final selling prices</label>
            </div>
          </section>
          <label className="block max-w-2xl text-xs font-semibold text-slate-700" htmlFor="change-summary">
            Change summary
            <input
              id="change-summary"
              value={changeSummary}
              onChange={(event) => setChangeSummary(event.target.value)}
              maxLength={1000}
              required
              className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm font-normal outline-none focus:border-[#527b8d]"
              placeholder="Why is this pricing version being changed?"
            />
          </label>
          <button
            type="button"
            disabled={pending || !changeSummary.trim() || Object.keys(configuration).length === 0}
            onClick={() => void publish()}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-[#214f66] px-4 text-xs font-semibold text-white hover:bg-[#193f52] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save size={14} /> {pending ? "Publishing…" : "Publish new version"}
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Configuration history</h2>
          <p className="mt-1 text-xs text-slate-500">Existing snapshots keep the configuration version used at calculation time.</p>
        </div>
        <div className="divide-y divide-slate-100">
          {versions.map((version) => (
            <div key={version._id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  v{version.version} · {version.name}
                  {version.isActive && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-1 text-[10px] text-emerald-700">ACTIVE</span>}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">{version.changeSummary}</p>
              </div>
              <p className="text-[11px] text-slate-500">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(version.createdAt))}</p>
            </div>
          ))}
          {versions.length === 0 && <p className="px-5 py-8 text-center text-xs text-slate-500">No version has been published. Configure the active defaults, review the change summary, and publish a new version.</p>}
        </div>
      </section>
    </section>
  );
}
