"use client";

import { Package, Save, Settings2, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Feedback } from "@/components/employee-manager";

type Settings = {
  companyName: string;
  email: string;
  phone: string;
  address: string;
  salesPersons: string[];
  quotationPrefix: string;
  quotationValidityDays: number;
  paymentTerms: string;
  deliveryTerms: string;
  quotationConditions: string;
  authorizedSignatory: string;
  taxEnabled: boolean;
  taxLabel: string;
  taxRatePercent: number;
};

const initialSettings: Settings = {
  companyName: "SIGNATIVE",
  email: "",
  phone: "",
  address: "",
  salesPersons: [],
  quotationPrefix: "SGN",
  quotationValidityDays: 30,
  paymentTerms: "",
  deliveryTerms: "",
  quotationConditions: "",
  authorizedSignatory: "",
  taxEnabled: false,
  taxLabel: "GST",
  taxRatePercent: 0,
};

export function SettingsForm() {
  const [settings, setSettings] = useState(initialSettings);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/settings", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Company settings could not be loaded.");
        return body.settings as Settings;
      })
      .then((value) => { if (active) setSettings({ ...initialSettings, ...value, salesPersons: Array.isArray(value.salesPersons) ? value.salesPersons : [] }); })
      .catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          salesPersons: settings.salesPersons.map((name) => name.trim()).filter(Boolean),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Settings could not be saved.");
      setSettings(body.settings);
      setSuccess("Company settings saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Settings could not be saved.");
    } finally {
      setPending(false);
    }
  }

  function update(field: keyof Settings, value: string | number | boolean) {
    setSettings((current) => ({ ...current, [field]: value }));
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs font-medium text-slate-500">Workspace configuration</p>
        <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">Company settings</h1>
        <p className="mt-1 text-sm text-slate-500">Manage company identity, salesperson choices, and quotation preferences.</p>
      </header>
      <Feedback error={error} success={success} />
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Additional settings">
        <Link href="/admin/products" className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-[#91aebc] hover:bg-slate-50">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#eff5f7] text-[#214f66]"><Package size={19} /></span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">Products</span>
            <span className="mt-1 block text-xs text-slate-500">Manage the product catalog.</span>
          </span>
        </Link>
        <Link href="/admin/employees" className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-[#91aebc] hover:bg-slate-50">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#eff5f7] text-[#214f66]"><Users size={19} /></span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">Employees</span>
            <span className="mt-1 block text-xs text-slate-500">Manage employee accounts and access.</span>
          </span>
        </Link>
        <Link href="/admin/pricing" className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-[#91aebc] hover:bg-slate-50">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#eff5f7] text-[#214f66]"><Settings2 size={19} /></span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">Pricing Management</span>
            <span className="mt-1 block text-xs text-slate-500">Manage selling-price options.</span>
          </span>
        </Link>
      </section>
      <form onSubmit={save} className="max-w-3xl space-y-5 rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div>
          <label className="text-xs font-semibold text-slate-700" htmlFor="companyName">Company name</label>
          <input id="companyName" value={settings.companyName} onChange={(event) => update("companyName", event.target.value)} required maxLength={150} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#527b8d]" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-700" htmlFor="email">Business email</label>
            <input id="email" type="email" value={settings.email} onChange={(event) => update("email", event.target.value)} maxLength={254} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#527b8d]" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700" htmlFor="phone">Business phone</label>
            <input id="phone" value={settings.phone} onChange={(event) => update("phone", event.target.value)} maxLength={40} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#527b8d]" />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700" htmlFor="address">Business address</label>
          <textarea id="address" value={settings.address} onChange={(event) => update("address", event.target.value)} maxLength={500} rows={3} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#527b8d]" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700" htmlFor="salesPersons">Salespeople</label>
          <textarea id="salesPersons" value={settings.salesPersons.join("\n")} onChange={(event) => setSettings((current) => ({ ...current, salesPersons: event.target.value.split("\n") }))} rows={4} maxLength={15100} placeholder="One salesperson name per line" className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#527b8d]" />
          <p className="mt-1 text-[11px] text-slate-500">Employees must select one of these names when they start a quotation.</p>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700" htmlFor="quotationPrefix">Quotation number prefix</label>
          <input id="quotationPrefix" value={settings.quotationPrefix} onChange={(event) => update("quotationPrefix", event.target.value.toUpperCase())} required minLength={1} maxLength={10} pattern="[A-Z0-9-]+" className="mt-2 h-10 w-full max-w-[220px] rounded-md border border-slate-300 px-3 text-sm uppercase outline-none focus:border-[#527b8d]" />
          <p className="mt-1 text-[11px] text-slate-500">Retained for legacy records. New quotations use the server-generated SIGN financial-year sequence.</p>
        </div>
        <div className="border-t border-slate-100 pt-5">
          <h2 className="text-sm font-semibold text-slate-900">Client quotation terms</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Validity (days)
              <input type="number" min={1} max={365} value={settings.quotationValidityDays} onChange={(event) => update("quotationValidityDays", Number(event.target.value))} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm font-normal" />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Authorized signatory
              <input value={settings.authorizedSignatory} onChange={(event) => update("authorizedSignatory", event.target.value)} maxLength={100} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm font-normal" />
            </label>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Payment terms
              <textarea value={settings.paymentTerms} onChange={(event) => update("paymentTerms", event.target.value)} maxLength={1000} rows={3} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal" />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Delivery terms
              <textarea value={settings.deliveryTerms} onChange={(event) => update("deliveryTerms", event.target.value)} maxLength={1000} rows={3} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal" />
            </label>
          </div>
          <label className="mt-4 block text-xs font-semibold text-slate-700">
            Quotation notes and conditions
            <textarea value={settings.quotationConditions} onChange={(event) => update("quotationConditions", event.target.value)} maxLength={3000} rows={3} className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal" />
          </label>
        </div>
        <div className="border-t border-slate-100 pt-5">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={settings.taxEnabled} onChange={(event) => update("taxEnabled", event.target.checked)} />
            Include tax in generated client quotations
          </label>
          {settings.taxEnabled && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">
                Tax label
                <input value={settings.taxLabel} onChange={(event) => update("taxLabel", event.target.value)} maxLength={40} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm font-normal" />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Tax percentage
                <input type="number" min={0} max={100} step="0.01" value={settings.taxRatePercent} onChange={(event) => update("taxRatePercent", Number(event.target.value))} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm font-normal" />
              </label>
            </div>
          )}
        </div>
        <button type="submit" disabled={loading || pending} className="inline-flex h-10 items-center gap-2 rounded-md bg-[#214f66] px-4 text-xs font-semibold text-white hover:bg-[#193f52] disabled:opacity-50">
          <Save size={14} /> {pending ? "Saving…" : "Save settings"}
        </button>
      </form>
    </section>
  );
}
