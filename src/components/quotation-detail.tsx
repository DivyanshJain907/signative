"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type QuotationDetailRecord = {
  _id: string;
  quotationNumber: string;
  client?: { name?: string; companyName?: string; email?: string; phone?: string; address?: string };
  product?: { name?: string; description?: string; dimensions?: string };
  lineItems?: Array<{
    _id: string;
    product?: { name?: string; description?: string; dimensions?: string };
    productionSpecifications?: Record<string, unknown>;
    costed?: boolean;
    costingSnapshot?: {
      totalJobCost?: string;
      totalJobCostExact?: string;
      moduleCosts?: Record<string, string>;
      pricingVersion?: number;
      calculationMetrics?: Record<string, unknown>;
    };
  }>;
  items?: Array<{ description: string; quantity: number; quotedAmount: number }>;
  salesPersonName?: string;
  productionSpecifications?: Record<string, unknown>;
  status: string;
  statusHistory?: Array<{ status: string; action: string; reason?: string; at: string }>;
  finalSellingPrice?: string;
  validUntil?: string;
  notes?: string;
  rejectionReason?: string;
  revision: number;
  costingSnapshot?: {
    totalJobCost?: string;
    totalJobCostExact?: string;
    moduleCosts?: Record<string, string>;
    pricingVersion?: number;
    calculationMetrics?: Record<string, unknown>;
  };
  sellingPriceSnapshot?: {
    upliftSlabName?: string;
    upliftPercentage?: number;
    productionCost?: string;
    sellingPrice?: string;
    profitAmount?: string;
  };
};

type RevisionEntry = {
  revision: number;
  quotationNumber: string;
  status: string;
  changeSummary: string;
  createdAt: string;
};

const money = (value: string | number | undefined) =>
  value === undefined
    ? "—"
    : `₹${Number(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

type SpecificationRecord = Record<string, unknown>;

const moduleCostLabels: Record<string, string> = {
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

function asRecord(value: unknown): SpecificationRecord | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as SpecificationRecord)
    : undefined;
}

function readableEnum(value: unknown, labels: Record<string, string>) {
  if (typeof value !== "string" || !value) return "Not specified";
  return labels[value] ?? value.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
}

function SpecLine({ label, value }: { label: string; value: string }) {
  return <tr className="odd:bg-rose-50/50 even:bg-white">
    <th scope="row" className="w-1/3 px-3 py-2.5 text-left font-medium text-slate-500 sm:px-4">{label}</th>
    <td className="px-3 py-2.5 text-right font-medium text-slate-800 sm:px-4">{value}</td>
  </tr>;
}

function KeyValueTable({ rows }: { rows: Array<{ label: string; value?: string }> }) {
  return <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
    <table className="w-full text-xs">
      <tbody className="divide-y divide-slate-100">
        {rows.map(({ label, value }) => <SpecLine key={label} label={label} value={value || "—"} />)}
      </tbody>
    </table>
  </div>;
}

function CostingBreakdownTable({
  moduleCosts,
  total,
  specifications,
  metrics,
}: {
  moduleCosts: Record<string, string>;
  total?: string;
  specifications?: Record<string, unknown>;
  metrics?: Record<string, unknown>;
}) {
  return <div className="overflow-x-auto rounded-lg border border-rose-200">
    <table className="w-full min-w-[620px] text-xs">
      <thead className="bg-rose-100/70 text-[10px] font-semibold uppercase tracking-wide text-rose-900">
        <tr>
          <th scope="col" className="px-3 py-2.5 text-left">Process</th>
          <th scope="col" className="px-3 py-2.5 text-left">Details</th>
          <th scope="col" className="px-3 py-2.5 text-right">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-rose-100">
        {Object.entries(moduleCosts).map(([name, value], index) => {
          const zeroAmount = Number(value) === 0;
          return <tr key={name} className={`${index % 2 === 0 ? "bg-white" : "bg-rose-50/70"} ${zeroAmount ? "text-rose-300" : "text-slate-900"}`}>
            <th scope="row" className={`px-3 py-2.5 text-left font-semibold ${zeroAmount ? "text-rose-400" : "text-slate-900"}`}>{moduleCostLabels[name] ?? name}</th>
            <td className={`px-3 py-2.5 leading-5 ${zeroAmount ? "text-rose-400" : "text-slate-600"}`}>{costingModuleDetail(specifications, metrics, name)}</td>
            <td className={`whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums ${zeroAmount ? "text-rose-400" : "text-slate-900"}`}>{money(value)}</td>
          </tr>;
        })}
      </tbody>
      {total !== undefined && <tfoot className="border-t border-rose-200 bg-rose-50">
        <tr>
          <th scope="row" colSpan={2} className="px-3 py-3 text-left font-bold text-slate-900">Total job cost</th>
          <td className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums text-slate-900">{money(total)}</td>
        </tr>
      </tfoot>}
    </table>
  </div>;
}

function costingModuleDetail(
  specifications: Record<string, unknown> | undefined,
  metrics: Record<string, unknown> | undefined,
  module: string,
) {
  if (!specifications) return "Not specified";
  const paper = asRecord(specifications.paper);
  const printing = asRecord(specifications.printing);
  const treatment = asRecord(specifications.treatment);
  const hotFoiling = asRecord(treatment?.hotFoiling);
  const hybridUv = asRecord(treatment?.hybridUv);
  const spotUv = asRecord(treatment?.spotUv);
  const corrosion = asRecord(specifications.corrosion);
  const dieCutting = asRecord(specifications.dieCutting);
  const pasting = asRecord(specifications.pasting);
  const unit = specifications.dimensionUnit === "CENTIMETERS"
    ? "cm"
    : specifications.dimensionUnit === "MILLIMETERS"
      ? "mm"
      : "in";
  const metric = (key: string) => {
    const value = metrics?.[key];
    return typeof value === "string" || typeof value === "number" ? String(value) : "";
  };

  switch (module) {
    case "paper":
      return paper?.length && paper.breadth
        ? `${paper.length} × ${paper.breadth} ${unit} · ${paper.gsm ?? "—"} GSM · ${readableEnum(paper.paperType, { SBS: "SBS", WHITE_BACK_DUPLEX: "White back duplex", GREY_BACK_DUPLEX: "Grey back duplex", ART_PAPER: "Art Paper (90-170 GSM)", ART_CARD: "Art Card (170-350 GSM)" })} · ${paper.numberOfSheets ?? "—"} sheets`
        : "Paper specifications not available";
    case "printing": {
      if (printing?.side === "NONE") return "Not required";
      return [
        readableEnum(printing?.side, { SINGLE_SIDE: "Single side", BOTH_SIDES: "Both sides" }),
        metric("printingMachineName") || metric("printingMachineId")
          ? `Machine ${metric("printingMachineName") || metric("printingMachineId")}`
          : "",
        metric("chargeablePrintingSheets") ? `${metric("chargeablePrintingSheets")} chargeable sheets` : "",
      ].filter(Boolean).join(" · ");
    }
    case "lamination":
      return Array.isArray(specifications.laminations) && specifications.laminations.length
        ? `${specifications.laminations.map((item) => readableEnum(item, { GLOSSY: "Gloss", MATT: "Matt", THERMAL: "Thermal", VELVET: "Velvet", GOLD_FOIL_MATT: "Gold foil matt", GOLD_FOIL_GLOSSY: "Gold foil gloss" })).join(", ")} · ${specifications.laminationDoubleSide === true ? "Both sides" : "Single side"}`
        : "None selected";
    case "treatment": {
      const patches = Array.isArray(hotFoiling?.patches) ? hotFoiling.patches : [];
      const patchDetails = patches.map(asRecord).filter((patch): patch is SpecificationRecord => Boolean(patch)).map((patch, index) => `Patch ${index + 1}: ${patch.length} × ${patch.breadth} ${unit}`).join(", ") || (hotFoiling?.length && hotFoiling.breadth ? `Patch 1: ${hotFoiling.length} × ${hotFoiling.breadth} ${unit}` : "");
      const selected = [
        hotFoiling?.required === true ? `Hot foiling · ${patchDetails || "1 patch"}${hotFoiling.blockRequired === true ? ` · ${readableEnum(hotFoiling.blockType, { SMALL: "Small", BIG: "Big" })} block` : ""}` : "",
        hybridUv?.required === true ? `Hybrid UV${hybridUv.blanketRequired === true ? " · blanket" : ""}${hybridUv.plateRequired === true ? " · plate" : ""}` : "",
        spotUv?.required === true ? `Spot UV${spotUv.positiveRequired === true ? " · positive" : ""}${spotUv.frameRequired === true ? " · frame" : ""}` : "",
      ].filter(Boolean);
      return selected.join("; ") || "None selected";
    }
    case "corrosion":
      return corrosion?.required === true ? readableEnum(corrosion.type, { WHITE: "White corrosion", BROWN: "Brown corrosion" }) : "Not required";
    case "dieMaking":
      return dieCutting?.newDieRequired === true ? `New ${readableEnum(dieCutting.dieType, { NORMAL: "normal", HARD: "hard" })} die` : "No new die";
    case "dieCutting":
      return `${readableEnum(dieCutting?.complexity, { LESS_TECHNICAL: "Easy", TECHNICAL: "Medium", MORE_TECHNICAL: "Hard" })}${metric("dieCuttingImpressions") ? ` · ${metric("dieCuttingImpressions")} impressions` : ""}${metric("chargeableDieCuttingImpressions") ? ` · ${metric("chargeableDieCuttingImpressions")} chargeable` : ""}`;
    case "embossing":
      return dieCutting?.embossBlockRequired === true ? "Emboss block required" : "No emboss block";
    case "pasting": {
      const fields: Array<[unknown, Record<string, string>]> = [
        [pasting?.window, { THREE_TO_FIVE_INCH: "3–5 inch window", SIX_TO_TEN_INCH: "6–10 inch window" }],
        [pasting?.side, { AUTOMATIC: "Automatic side", MANUAL: "Manual side" }],
        [pasting?.bottom, { FOUR_TO_SEVEN_INCH: "4–7 inch bottom", EIGHT_TO_TWELVE_INCH: "8–12 inch bottom" }],
        [pasting?.sideTape, { THREE_TO_FIVE_INCH: "3–5 inch tape", SIX_TO_TEN_INCH: "6–10 inch tape" }],
      ];
      return fields.map(([value, labels]) => typeof value === "string" ? labels[value] : undefined).filter(Boolean).join(" · ") || "None selected";
    }
    case "pvcPet": {
      const materials = Array.isArray(specifications.pvcPet) ? specifications.pvcPet.map(asRecord).filter((item): item is SpecificationRecord => Boolean(item)) : [];
      return materials.map((item) => `${readableEnum(item.material, { PVC_150_MICRON: "PVC 150 micron", PVC_250_MICRON: "PVC 250 micron", PET_250_MICRON: "PET 250 micron", PET_300_MICRON: "PET 300 micron" })} · ${item.length ?? "—"} × ${item.breadth ?? "—"} ${unit} · ${item.sides ?? "—"} windows`).join("; ") || "None selected";
    }
    case "carriage":
      return `${paper?.totalBoxes ?? "—"} total boxes`;
    case "labour":
      return "Configured fixed labour charge";
    default:
      return "—";
  }
}

function ProductionSpecifications({ specifications }: { specifications: Record<string, unknown> }) {
  const rows = [
    ["paper", "Paper"],
    ["printing", "Printing"],
    ["lamination", "Lamination"],
    ["treatment", "Treatment"],
    ["corrosion", "Corrosion"],
    ["dieMaking", "Die making"],
    ["dieCutting", "Die cutting"],
    ["embossing", "Embossing"],
    ["pasting", "Pasting"],
    ["pvcPet", "PVC / PET"],
    ["carriage", "Carriage"],
  ];

  return <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
    <table className="w-full min-w-[520px] text-left text-xs">
      <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        <tr><th scope="col" className="px-3 py-3 sm:px-4">Process</th><th scope="col" className="px-3 py-3 sm:px-4">Selected details</th></tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map(([name, label], index) => {
          const detail = costingModuleDetail(specifications, undefined, name);
          const notSelected = ["None selected", "Not required", "No new die", "No emboss block"].includes(detail);
          return <tr key={name} className={index % 2 === 0 ? "bg-white" : "bg-rose-50/60"}>
            <th scope="row" className={`px-3 py-3 text-left font-semibold sm:px-4 ${notSelected ? "text-slate-400" : "text-slate-800"}`}>{label}</th>
            <td className={`px-3 py-3 leading-5 sm:px-4 ${notSelected ? "text-slate-400" : "text-slate-600"}`}>{detail}</td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}

export function QuotationDetail({
  id,
  role,
}: {
  id: string;
  role: "ADMIN" | "EMPLOYEE";
}) {
  const [quotation, setQuotation] = useState<QuotationDetailRecord | null>(null);
  const [revisions, setRevisions] = useState<RevisionEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revisionSummary, setRevisionSummary] = useState("");
  const basePath = role === "ADMIN" ? "/admin" : "/employee";
  const router = useRouter();

  const load = useCallback(async () => {
    const [quoteResponse, revisionsResponse] = await Promise.all([
      fetch(`/api/quotations/${id}`, { cache: "no-store" }),
      fetch(`/api/quotations/${id}/revisions`, { cache: "no-store" }),
    ]);
    const [quoteBody, revisionsBody] = await Promise.all([
      quoteResponse.json(),
      revisionsResponse.json(),
    ]);
    if (!quoteResponse.ok) throw new Error(quoteBody.error ?? "Quotation could not be loaded.");
    setQuotation(quoteBody.quotation);
    setRevisions(revisionsBody.revisions ?? []);
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => load())
      .then(() => {
        if (active) setError("");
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
  }, [load]);

  async function performAction(path: string, method: string, payload?: object) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(payload ? { body: JSON.stringify(payload) } : {}),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "The quotation could not be updated.");
      setNotice("Quotation updated.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The quotation could not be updated.");
    } finally {
      setPending(false);
    }
  }

  async function review(decision: "APPROVED" | "REJECTED") {
    const reason =
      decision === "REJECTED"
        ? window.prompt("Optional rejection reason:")
        : undefined;
    await performAction(`/api/quotations/${id}/review`, "POST", {
      decision,
      ...(reason ? { reason } : {}),
    });
  }

  async function revise() {
    if (!revisionSummary.trim()) {
      setError("Enter a short summary for this revision.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch(`/api/quotations/${id}/revise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changeSummary: revisionSummary }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Revision could not be created.");
      router.push(`${basePath}/new-quotation?quotationId=${body.quotation._id}&editDetails=1`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Revision could not be created.");
      setPending(false);
    }
  }

  async function duplicate() {
    setPending(true);
    try {
      const response = await fetch(`/api/quotations/${id}/duplicate`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Quotation could not be duplicated.");
      router.push(`${basePath}/quotation/${body.quotation._id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Quotation could not be duplicated.");
      setPending(false);
    }
  }

  if (loading) return <p className="text-sm text-slate-500">Loading quotation…</p>;
  if (!quotation) return <p role="alert" className="text-sm text-red-700">{error || "Quotation not found."}</p>;

  const costingSnapshot = quotation.costingSnapshot;
  const canDownload = ["APPROVED", "SENT_TO_CLIENT", "ACCEPTED", "DECLINED", "EXPIRED", "SENT"].includes(quotation.status);
  const canRevise = ["PENDING_APPROVAL", "APPROVED", "SENT_TO_CLIENT", "ACCEPTED"].includes(quotation.status);

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={`${basePath}/quotations`} className="text-xs font-medium text-slate-500 hover:text-slate-800">← Quotation history</Link>
          <h1 className="mt-2 text-[25px] font-semibold tracking-tight text-slate-900">{quotation.quotationNumber}</h1>
          <p className="mt-1 text-xs text-slate-500">{quotation.status.replaceAll("_", " ")} · Revision {quotation.revision}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {quotation.status === "DRAFT" && <Link href={`${basePath}/new-quotation?quotationId=${id}&editDetails=1`} className="inline-flex h-9 items-center rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700">Continue editing quotation</Link>}
          {canDownload && <a href={`/api/quotations/${id}/pdf`} className="inline-flex h-9 items-center rounded-md bg-[#214f66] px-3 text-xs font-semibold text-white">Download client PDF</a>}
          <button type="button" disabled={pending} onClick={() => void duplicate()} className="h-9 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 disabled:opacity-50">Duplicate as draft</button>
        </div>
      </header>
      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{notice}</p>}
      {quotation.rejectionReason && <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">Rejection reason: {quotation.rejectionReason}</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Client</h2>
          <KeyValueTable rows={[
            { label: "Name", value: quotation.client?.name },
            { label: "Salesperson", value: quotation.salesPersonName },
            { label: "Company", value: quotation.client?.companyName },
            { label: "Phone", value: quotation.client?.phone },
            { label: "Email", value: quotation.client?.email },
            { label: "Address", value: quotation.client?.address },
          ]} />
        </section>
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">{quotation.lineItems?.length ? "Products" : "Product"}</h2>
          {quotation.lineItems?.length ? (
            <div className="mt-3 space-y-3">
              {quotation.lineItems.map((line, index) => (
                <div key={line._id} className="rounded-md border border-slate-100 p-3">
                  <KeyValueTable rows={[
                    { label: "Name", value: line.product?.name },
                    { label: "Description", value: line.product?.description },
                    { label: "Dimensions", value: line.product?.dimensions },
                    ...(quotation.items?.[index] ? [
                      { label: "Quantity", value: quotation.items[index].quantity.toLocaleString("en-IN") },
                      { label: "Allocated amount", value: money(quotation.items[index].quotedAmount) },
                    ] : []),
                    { label: "Production costing", value: line.costed ? "Complete" : "Pending" },
                    ...(role === "ADMIN" && line.costingSnapshot ? [
                      { label: "Production cost", value: money(line.costingSnapshot.totalJobCostExact ?? line.costingSnapshot.totalJobCost) },
                    ] : []),
                  ]} />
                </div>
              ))}
            </div>
          ) : (
            <KeyValueTable rows={[
              { label: "Name", value: quotation.product?.name },
              { label: "Description", value: quotation.product?.description },
              { label: "Dimensions", value: quotation.product?.dimensions },
            ]} />
          )}
          <KeyValueTable rows={[
            ...(quotation.validUntil ? [{ label: "Valid until", value: new Date(quotation.validUntil).toLocaleDateString("en-IN") }] : []),
            ...(quotation.finalSellingPrice ? [{ label: "Final selling price", value: money(quotation.finalSellingPrice) }] : []),
          ]} />
          {quotation.notes && <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-600">{quotation.notes}</p>}
        </section>
      </div>

      {role === "EMPLOYEE" && <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Production specifications</h2>
        {quotation.lineItems?.length ? (
          <div className="space-y-4">
            {quotation.lineItems.map((line, index) => (
              <div key={line._id}>
                <h3 className="mb-1 text-xs font-semibold text-slate-700">
                  {line.product?.name ?? `Product ${index + 1}`}
                </h3>
                {line.productionSpecifications
                  ? <ProductionSpecifications specifications={line.productionSpecifications} />
                  : <p className="text-xs text-slate-500">Production specifications have not been added.</p>}
              </div>
            ))}
          </div>
        ) : quotation.productionSpecifications ? (
          <ProductionSpecifications specifications={quotation.productionSpecifications} />
        ) : <p className="mt-2 text-xs text-slate-500">Production specifications have not been added.</p>}
      </section>}

      {role === "ADMIN" && costingSnapshot && (
        <section className="rounded-xl border border-rose-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-rose-950">Internal costing · administrator only</h2>
          <KeyValueTable rows={[
            { label: "Total production cost", value: money(quotation.sellingPriceSnapshot?.productionCost ?? costingSnapshot.totalJobCostExact ?? costingSnapshot.totalJobCost) },
            { label: "Uplift slab", value: quotation.sellingPriceSnapshot?.upliftSlabName },
            { label: "Uplift percentage", value: quotation.sellingPriceSnapshot?.upliftPercentage === undefined ? undefined : `${quotation.sellingPriceSnapshot.upliftPercentage}%` },
            { label: "Selling price", value: money(quotation.sellingPriceSnapshot?.sellingPrice) },
            { label: "Profit amount", value: money(quotation.sellingPriceSnapshot?.profitAmount) },
            { label: "Pricing version", value: String(costingSnapshot.pricingVersion ?? "—") },
          ]} />
          {quotation.lineItems?.length ? (
            <div className="mt-4 space-y-5 border-t border-rose-100 pt-4">
              {quotation.lineItems.map((line, index) => (
                <section key={line._id} className="space-y-2">
                  <header className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Product {index + 1}: {line.product?.name ?? "Product"}
                    </h3>
                    <span className="text-[10px] text-slate-500">
                      {line.costingSnapshot?.pricingVersion
                        ? `Pricing v${line.costingSnapshot.pricingVersion} · `
                        : ""}
                      {money(line.costingSnapshot?.totalJobCostExact ?? line.costingSnapshot?.totalJobCost)}
                    </span>
                  </header>
                  {line.costingSnapshot?.moduleCosts ? (
                    <CostingBreakdownTable
                      moduleCosts={line.costingSnapshot.moduleCosts}
                      total={line.costingSnapshot.totalJobCostExact ?? line.costingSnapshot.totalJobCost}
                      specifications={line.productionSpecifications}
                      metrics={line.costingSnapshot.calculationMetrics}
                    />
                  ) : (
                    <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      Detailed costing is not available for this product.
                    </p>
                  )}
                </section>
              ))}
            </div>
          ) : costingSnapshot.moduleCosts ? (
            <div className="mt-4 border-t border-rose-100 pt-4">
              <CostingBreakdownTable
                moduleCosts={costingSnapshot.moduleCosts}
                total={costingSnapshot.totalJobCostExact ?? costingSnapshot.totalJobCost}
                specifications={quotation.productionSpecifications}
                metrics={costingSnapshot.calculationMetrics}
              />
            </div>
          ) : null}
        </section>
      )}

      {role === "ADMIN" && quotation.status === "PENDING_APPROVAL" && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
          <div><h2 className="text-sm font-semibold text-slate-900">Approval decision</h2><p className="mt-1 text-xs text-slate-500">Approval is recorded with administrator identity and timestamp.</p></div>
          <div className="flex gap-2">
            <button type="button" disabled={pending} onClick={() => void review("REJECTED")} className="h-9 rounded-md border border-red-300 px-3 text-xs font-semibold text-red-700">Reject</button>
            <button type="button" disabled={pending} onClick={() => void review("APPROVED")} className="h-9 rounded-md bg-emerald-700 px-3 text-xs font-semibold text-white">Approve</button>
          </div>
        </section>
      )}
      {role === "ADMIN" && quotation.status === "APPROVED" && (
        <button type="button" disabled={pending} onClick={() => void performAction(`/api/quotations/${id}/status`, "POST", { status: "SENT_TO_CLIENT" })} className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700">Mark sent to client</button>
      )}
      {role === "ADMIN" && quotation.status === "SENT_TO_CLIENT" && (
        <div className="flex gap-2">
          <button type="button" disabled={pending} onClick={() => void performAction(`/api/quotations/${id}/status`, "POST", { status: "ACCEPTED" })} className="h-9 rounded-md border border-emerald-300 px-3 text-xs font-semibold text-emerald-800">Mark accepted</button>
          <button type="button" disabled={pending} onClick={() => void performAction(`/api/quotations/${id}/status`, "POST", { status: "DECLINED" })} className="h-9 rounded-md border border-red-300 px-3 text-xs font-semibold text-red-700">Mark declined</button>
        </div>
      )}

      {canRevise && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Edit this quotation</h2>
          <p className="mt-1 text-xs text-slate-500">This creates the next edit version under the same quotation number, such as {quotation.quotationNumber.replace(/\/E\d+$/, "")}/E{Math.max(1, quotation.revision)}. The current version stays in history and the edit needs fresh costing and pricing.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input value={revisionSummary} onChange={(event) => setRevisionSummary(event.target.value)} maxLength={1000} placeholder="What do you want to change?" className="h-9 min-w-[240px] flex-1 rounded-md border border-slate-300 px-3 text-xs" />
            <button type="button" disabled={pending} onClick={() => void revise()} className="h-9 rounded-md bg-[#214f66] px-3 text-xs font-semibold text-white">Start edit version</button>
          </div>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Status history and revisions</h2>
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500"><tr><th scope="col" className="px-3 py-2.5 sm:px-4">Activity</th><th scope="col" className="px-3 py-2.5 text-right sm:px-4">Date</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {(quotation.statusHistory ?? []).map((event, index) => <tr key={`${event.status}-${index}`} className={index % 2 === 0 ? "bg-white" : "bg-rose-50/50"}><td className="px-3 py-2.5 font-medium text-slate-700 sm:px-4">{event.action}{event.reason ? ` · ${event.reason}` : ""}</td><td className="whitespace-nowrap px-3 py-2.5 text-right text-slate-500 sm:px-4">{new Date(event.at).toLocaleString("en-IN")}</td></tr>)}
              {revisions.map((revision, index) => <tr key={revision.revision} className={((quotation.statusHistory?.length ?? 0) + index) % 2 === 0 ? "bg-white" : "bg-rose-50/50"}><td className="px-3 py-2.5 font-medium text-slate-700 sm:px-4">Revision {revision.revision}: {revision.changeSummary} · {revision.quotationNumber}</td><td className="whitespace-nowrap px-3 py-2.5 text-right text-slate-500 sm:px-4">{new Date(revision.createdAt).toLocaleDateString("en-IN")}</td></tr>)}
              {(quotation.statusHistory?.length ?? 0) + revisions.length === 0 && <tr><td colSpan={2} className="px-4 py-6 text-center text-slate-500">No history yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}

