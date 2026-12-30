"use client";

import { Calculator } from "lucide-react";
import Link from "next/link";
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
    dimensionUnit?: "INCHES" | "CENTIMETERS" | "MILLIMETERS";
    paper?: {
      paperType?: string;
      length?: number;
      breadth?: number;
      gsm?: number;
      numberOfSheets?: number;
      totalBoxes?: number;
    };
    printing?: { side?: string };
    laminations?: string[];
    laminationDoubleSide?: boolean;
    treatment?: {
      hotFoiling?: {
        required?: boolean;
        patches?: Array<{ length: number; breadth: number }>;
        blockRequired?: boolean;
        blockType?: string;
      };
      hybridUv?: { required?: boolean; blanketRequired?: boolean; plateRequired?: boolean };
      spotUv?: { required?: boolean; positiveRequired?: boolean; frameRequired?: boolean };
      varnishRequired?: boolean;
    };
    corrosion?: { required?: boolean; type?: string };
    dieCutting?: {
      complexity?: string;
      newDieRequired?: boolean;
      dieType?: string;
      embossBlockRequired?: boolean;
    };
    pasting?: {
      window?: string;
      side?: string;
      bottom?: string;
      sideTape?: string;
    };
    pvcPet?: Array<{
      material: string;
      length: number;
      breadth: number;
      sides: number;
    }>;
  };
  calculationMetrics?: {
    printingMachineId?: string | null;
    chargeablePrintingSheets?: number;
    dieCuttingImpressions?: number;
    chargeableDieCuttingImpressions?: number;
  };
  calculatedAt: string;
};

const moduleLabels: Record<string, string> = {
  paper: "Paper",
  printing: "Printing",
  lamination: "Lamination",
  treatment: "Treatment",
  corrosion: "Corrosion",
  dieMaking: "Die making",
  dieCutting: "Die cutting",
  embossing: "Embossing",
  pasting: "Pasting",
  pvcPet: "PVC / PET",
  carriage: "Carriage",
  labour: "Labour",
};

function specificationRows(snapshot: Snapshot): Array<[string, string]> {
  const { inputs } = snapshot;
  const paper = inputs.paper;
  const rows: Array<[string, string]> = [];
  const unit = dimensionUnitLabel(inputs.dimensionUnit);
  if (paper?.length !== undefined && paper.breadth !== undefined) {
    rows.push(["Paper size", `${paper.length} × ${paper.breadth} ${unit}`]);
  }
  if (paper?.paperType) rows.push(["Paper type", readable(paper.paperType)]);
  if (paper?.gsm !== undefined) rows.push(["Paper weight", `${paper.gsm} GSM`]);
  if (paper?.numberOfSheets !== undefined) {
    rows.push(["Sheets", paper.numberOfSheets.toLocaleString("en-IN")]);
  }
  if (paper?.totalBoxes !== undefined) {
    rows.push(["Total boxes", paper.totalBoxes.toLocaleString("en-IN")]);
  }
  if (inputs.printing?.side) {
    rows.push(["Printing", readable(inputs.printing.side)]);
  }
  if (inputs.laminations) rows.push(["Lamination", laminationDetails(snapshot)]);
  if (inputs.treatment) rows.push(["Treatments", treatmentDetails(snapshot)]);
  if (inputs.corrosion) {
    rows.push([
      "Corrosion",
      inputs.corrosion.required
        ? readable(inputs.corrosion.type)
        : "Not required",
    ]);
  }
  if (inputs.dieCutting) rows.push(["Die cutting", dieCuttingDetails(snapshot)]);
  if (inputs.pasting) rows.push(["Pasting", pastingDetails(snapshot)]);
  if (inputs.pvcPet) rows.push(["PVC / PET", pvcPetDetails(snapshot)]);
  return rows;
}

function laminationDetails(snapshot: Snapshot) {
  const selected = snapshot.inputs.laminations ?? [];
  if (selected.length === 0) return "None selected";
  return `${selected.map(readable).join(", ")} · ${snapshot.inputs.laminationDoubleSide ? "Both sides" : "Single side"}`;
}

function treatmentDetails(snapshot: Snapshot) {
  const treatment = snapshot.inputs.treatment;
  if (!treatment) return "Not specified";
  const selections: string[] = [];
  if (treatment.hotFoiling?.required) {
    const patches = treatment.hotFoiling.patches?.length ?? 0;
    const block = treatment.hotFoiling.blockRequired
      ? ` · ${readable(treatment.hotFoiling.blockType)} block`
      : "";
    selections.push(`Hot foiling · ${patches} patch${patches === 1 ? "" : "es"}${block}`);
  }
  if (treatment.hybridUv?.required) {
    const additions = [
      treatment.hybridUv.blanketRequired ? "blanket" : "",
      treatment.hybridUv.plateRequired ? "plate" : "",
    ].filter(Boolean);
    selections.push(`Hybrid UV${additions.length ? ` · ${additions.join(", ")}` : ""}`);
  }
  if (treatment.spotUv?.required) {
    const additions = [
      treatment.spotUv.positiveRequired ? "positive" : "",
      treatment.spotUv.frameRequired ? "frame" : "",
    ].filter(Boolean);
    selections.push(`Spot UV${additions.length ? ` · ${additions.join(", ")}` : ""}`);
  }
  if (treatment.varnishRequired) selections.push("Varnish");
  return selections.join("; ") || "None selected";
}

function dieCuttingDetails(snapshot: Snapshot) {
  const die = snapshot.inputs.dieCutting;
  if (!die) return "Not specified";
  const selections = [
    die.complexity ? `${readable(die.complexity)} complexity` : "",
    die.newDieRequired ? `New ${readable(die.dieType)} die` : "",
    die.embossBlockRequired ? "Emboss block" : "",
  ].filter(Boolean);
  return selections.join("; ") || "None selected";
}

function pastingDetails(snapshot: Snapshot) {
  const pasting = snapshot.inputs.pasting;
  if (!pasting) return "Not specified";
  const selections = Object.entries(pasting)
    .filter(([, value]) => value && value !== "NONE")
    .map(([key, value]) => `${readable(key)}: ${readable(value)}`);
  return selections.join("; ") || "None selected";
}

function pvcPetDetails(snapshot: Snapshot) {
  const entries = snapshot.inputs.pvcPet ?? [];
  if (entries.length === 0) return "None selected";
  const unit = dimensionUnitLabel(snapshot.inputs.dimensionUnit);
  return entries
    .map((item) => `${readable(item.material)} · ${item.length} × ${item.breadth} ${unit} · ${item.sides} side${item.sides === 1 ? "" : "s"}`)
    .join("; ");
}

function moduleDetails(name: string, snapshot: Snapshot) {
  const paper = snapshot.inputs.paper;
  const metrics = snapshot.calculationMetrics;
  switch (name) {
    case "paper":
      return paper
        ? `${paper.paperType ? readable(paper.paperType) : "Paper"} · ${paper.gsm ?? "—"} GSM · ${paper.numberOfSheets?.toLocaleString("en-IN") ?? "—"} sheets`
        : "Not specified";
    case "printing":
      return [
        snapshot.inputs.printing?.side ? readable(snapshot.inputs.printing.side) : "Not specified",
        metrics?.printingMachineId ? `Machine ${metrics.printingMachineId}` : "",
        metrics?.chargeablePrintingSheets ? `${metrics.chargeablePrintingSheets.toLocaleString("en-IN")} chargeable sheets` : "",
      ].filter(Boolean).join(" · ");
    case "lamination":
      return laminationDetails(snapshot);
    case "treatment":
      return treatmentDetails(snapshot);
    case "corrosion":
      return snapshot.inputs.corrosion?.required
        ? readable(snapshot.inputs.corrosion.type)
        : "Not required";
    case "dieMaking":
      return snapshot.inputs.dieCutting?.newDieRequired
        ? `New ${readable(snapshot.inputs.dieCutting.dieType)} die`
        : "No new die";
    case "dieCutting":
      return [
        snapshot.inputs.dieCutting?.complexity
          ? `${readable(snapshot.inputs.dieCutting.complexity)} complexity`
          : "",
        metrics?.dieCuttingImpressions
          ? `${metrics.dieCuttingImpressions.toLocaleString("en-IN")} impressions`
          : "",
        metrics?.chargeableDieCuttingImpressions
          ? `${metrics.chargeableDieCuttingImpressions.toLocaleString("en-IN")} chargeable`
          : "",
      ].filter(Boolean).join(" · ") || "Not specified";
    case "embossing":
      return snapshot.inputs.dieCutting?.embossBlockRequired
        ? "Emboss block required"
        : "No emboss block";
    case "pasting":
      return pastingDetails(snapshot);
    case "pvcPet":
      return pvcPetDetails(snapshot);
    case "carriage":
      return paper?.totalBoxes !== undefined
        ? `Inbound carriage · ${paper.totalBoxes.toLocaleString("en-IN")} boxes`
        : "Inbound carriage";
    case "labour":
      return "Configured fixed labour charge";
    default:
      return "—";
  }
}

function dimensionUnitLabel(unit?: Snapshot["inputs"]["dimensionUnit"]) {
  if (unit === "CENTIMETERS") return "cm";
  if (unit === "MILLIMETERS") return "mm";
  return "in";
}

function readable(value?: string) {
  if (!value) return "Not specified";
  return value
    .replaceAll("_", " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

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
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">Confidential · administrator only</p>
          <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">Costing snapshots</h1>
          <p className="mt-1 text-sm text-slate-500">Immutable internal production calculations tied to their pricing-configuration versions.</p>
        </div>
        <Link
          href="/admin/calculator"
          prefetch={false}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-md bg-[#a51e2a] px-4 text-xs font-semibold text-white hover:bg-[#861722] sm:self-auto"
        >
          Open price calculator
          <Calculator size={16} />
        </Link>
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
              <div className="grid gap-4 border-t border-slate-100 bg-slate-50/60 p-4 lg:grid-cols-2">
                <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <header className="border-b border-slate-100 px-4 py-3">
                    <h3 className="text-xs font-semibold text-slate-900">Production specifications</h3>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {snapshot.pricingConfiguration?.name ?? `Pricing v${snapshot.pricingVersion}`}
                    </p>
                  </header>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[320px] border-collapse text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th scope="col" className="px-4 py-3">Specification</th>
                          <th scope="col" className="px-4 py-3 text-right">Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {specificationRows(snapshot).map(([label, value]) => (
                          <tr key={label} className="border-t border-slate-100 odd:bg-white even:bg-rose-50/40">
                            <th scope="row" className="px-4 py-3 text-left font-medium text-slate-600">{label}</th>
                            <td className="px-4 py-3 text-right font-medium text-slate-800">{value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <header className="border-b border-slate-100 px-4 py-3">
                    <h3 className="text-xs font-semibold text-slate-900">Internal module cost breakdown</h3>
                  </header>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th scope="col" className="px-4 py-3">Process</th>
                          <th scope="col" className="px-4 py-3">Details</th>
                          <th scope="col" className="px-4 py-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(snapshot.moduleCosts).map(([name, amount], index) => {
                          const zeroAmount = Number(amount) === 0;
                          return (
                            <tr key={name} className={`border-t border-slate-100 ${index % 2 === 0 ? "bg-white" : "bg-rose-50/40"} ${zeroAmount ? "text-slate-400" : "text-slate-800"}`}>
                              <th scope="row" className={`px-4 py-3 font-semibold ${zeroAmount ? "text-slate-400" : "text-slate-800"}`}>
                                {moduleLabels[name] ?? readable(name)}
                              </th>
                              <td className={`px-4 py-3 leading-5 ${zeroAmount ? "text-slate-400" : "text-slate-500"}`}>
                                {moduleDetails(name, snapshot)}
                              </td>
                              <td className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${zeroAmount ? "text-slate-400" : "text-slate-900"}`}>
                                {money(amount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="border-t-2 border-[#f0cbd0] bg-[#fff0f1]">
                        <tr>
                          <th scope="row" colSpan={2} className="px-4 py-3.5 text-sm font-bold text-slate-900">Total job cost</th>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right text-sm font-bold tabular-nums text-[#a51e2a]">{money(snapshot.totalJobCost)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </section>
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
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
