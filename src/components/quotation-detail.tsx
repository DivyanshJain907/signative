"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type QuotationDetailRecord = {
  _id: string;
  quotationNumber: string;
  client?: { name?: string; companyName?: string; email?: string; phone?: string; address?: string };
  product?: { name?: string; description?: string; dimensions?: string };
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

const money = (value: string | undefined) =>
  value === undefined
    ? "—"
    : `₹${Number(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

type SpecificationRecord = Record<string, unknown>;

function asRecord(value: unknown): SpecificationRecord | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as SpecificationRecord)
    : undefined;
}

function readableEnum(value: unknown, labels: Record<string, string>) {
  if (typeof value !== "string" || !value) return "Not specified";
  return labels[value] ?? value.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
}

function yesNo(value: unknown) {
  return value === true ? "Yes" : "No";
}

function SpecLine({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4 border-b border-slate-100 pb-2 last:border-0"><dt className="text-slate-500">{label}</dt><dd className="text-right font-medium text-slate-800">{value}</dd></div>;
}

function ProductionSpecifications({ specifications }: { specifications: Record<string, unknown> }) {
  const paper = asRecord(specifications.paper);
  const printing = asRecord(specifications.printing);
  const treatment = asRecord(specifications.treatment);
  const hotFoiling = asRecord(treatment?.hotFoiling);
  const foilPatchRecords = Array.isArray(hotFoiling?.patches)
    ? hotFoiling.patches.map(asRecord).filter((patch): patch is SpecificationRecord => Boolean(patch))
    : [];
  const foilUnit = specifications.dimensionUnit === "CENTIMETERS"
    ? "cm"
    : specifications.dimensionUnit === "MILLIMETERS"
      ? "mm"
      : "in";
  const foilAreas = foilPatchRecords.length
    ? foilPatchRecords.map((patch, index) => `Patch ${index + 1}: ${patch.length} × ${patch.breadth} ${foilUnit}`).join("; ")
    : hotFoiling?.length && hotFoiling.breadth
      ? `${hotFoiling.length} × ${hotFoiling.breadth} ${foilUnit}`
      : "Not specified";
  const hybridUv = asRecord(treatment?.hybridUv);
  const spotUv = asRecord(treatment?.spotUv);
  const corrosion = asRecord(specifications.corrosion);
  const dieCutting = asRecord(specifications.dieCutting);
  const pasting = asRecord(specifications.pasting);
  const materials = Array.isArray(specifications.pvcPet)
    ? specifications.pvcPet.map(asRecord).filter((item): item is SpecificationRecord => Boolean(item))
    : [];
  const paperTypeLabels: Record<string, string> = {
    SBS: "SBS", WHITE_BACK_DUPLEX: "White back duplex", GREY_BACK_DUPLEX: "Grey back duplex",
    ART_PAPER: "Art Paper (90-170 GSM)", ART_CARD: "Art Card (170-350 GSM)",
  };
  const materialLabels: Record<string, string> = {
    PVC_150_MICRON: "PVC 150 micron", PVC_250_MICRON: "PVC 250 micron",
    PET_250_MICRON: "PET 250 micron", PET_300_MICRON: "PET 300 micron",
  };
  const activeTreatments = [
    hotFoiling?.required === true && "Hot foiling",
    hybridUv?.required === true && "Hybrid UV",
    spotUv?.required === true && "Spot UV",
    treatment?.varnishRequired === true && "Varnish",
  ].filter((item): item is string => Boolean(item));
  const activePasting = [
    ["Window pasting", pasting?.window, { NONE: "Not required", THREE_TO_FIVE_INCH: "3–5 inch window", SIX_TO_TEN_INCH: "6–10 inch window" }],
    ["Side pasting", pasting?.side, { NONE: "Not required", AUTOMATIC: "Automatic", MANUAL: "Manual" }],
    ["Bottom pasting", pasting?.bottom, { NONE: "Not required", FOUR_TO_SEVEN_INCH: "4–7 inch box", EIGHT_TO_TWELVE_INCH: "8–12 inch box" }],
    ["Side-tape pasting", pasting?.sideTape, { NONE: "Not required", THREE_TO_FIVE_INCH: "3–5 inch joint", SIX_TO_TEN_INCH: "6–10 inch joint" }],
  ] as const;

  return <div className="mt-4 space-y-5">
    <div>
      <h3 className="text-xs font-semibold text-slate-700">Paper and printing</h3>
      <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
        <SpecLine label="Paper size" value={paper?.length && paper?.breadth ? `${paper.length} × ${paper.breadth} inches` : "Not specified"} />
        <SpecLine label="Paper type" value={readableEnum(paper?.paperType, paperTypeLabels)} />
        <SpecLine label="Paper weight" value={paper?.gsm ? `${paper.gsm} GSM` : "Not specified"} />
        <SpecLine label="Sheets" value={paper?.numberOfSheets === undefined ? "Not specified" : String(paper.numberOfSheets)} />
        <SpecLine label="Total boxes" value={paper?.totalBoxes === undefined ? "Not specified" : String(paper.totalBoxes)} />
        <SpecLine label="Printing" value={readableEnum(printing?.side, { NONE: "None", SINGLE_SIDE: "Single side", BOTH_SIDES: "Both sides" })} />
        <SpecLine label="Lamination" value={Array.isArray(specifications.laminations) && specifications.laminations.length ? specifications.laminations.map((item) => readableEnum(item, { GLOSSY: "Gloss", MATT: "Matt", THERMAL: "Thermal", VELVET: "Velvet", THREE_D_HOLOGRAPHIC: "3D holographic", GOLD_FOIL_MATT: "Gold foil matt", GOLD_FOIL_GLOSSY: "Gold foil gloss" })).join(", ") : "None"} />
        <SpecLine label="Lamination sides" value={specifications.laminationDoubleSide === true ? "Both sides" : "Single side"} />
      </dl>
    </div>
    <div>
      <h3 className="text-xs font-semibold text-slate-700">Treatments and finishing</h3>
      <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
        <SpecLine label="Selected treatments" value={activeTreatments.length ? activeTreatments.join(", ") : "None"} />
        {hotFoiling?.required === true && <>
          <SpecLine label="Foil patches" value={foilAreas} />
          <SpecLine label="Block type" value={hotFoiling.blockRequired === true ? readableEnum(hotFoiling.blockType, { SMALL: "Small", BIG: "Big" }) : "Not required"} />
        </>}
        {hybridUv?.required === true && <SpecLine label="Hybrid UV extras" value={`${yesNo(hybridUv.blanketRequired)} blanket · ${yesNo(hybridUv.plateRequired)} plate`} />}
        {spotUv?.required === true && <SpecLine label="Spot UV extras" value={`${yesNo(spotUv.positiveRequired)} positive · ${yesNo(spotUv.frameRequired)} frame`} />}
        <SpecLine label="Corrosion" value={corrosion?.required === true ? readableEnum(corrosion.type, { WHITE: "White", BROWN: "Brown" }) : "Not required"} />
        <SpecLine label="Die-cutting complexity" value={readableEnum(dieCutting?.complexity, { LESS_TECHNICAL: "Easy", TECHNICAL: "Medium", MORE_TECHNICAL: "Hard" })} />
        <SpecLine label="New die" value={dieCutting?.newDieRequired === true ? readableEnum(dieCutting.dieType, { NORMAL: "Normal", HARD: "Hard" }) : "Not required"} />
        <SpecLine label="Emboss block" value={yesNo(dieCutting?.embossBlockRequired)} />
      </dl>
    </div>
    <div>
      <h3 className="text-xs font-semibold text-slate-700">Pasting and PVC / PET</h3>
      <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
        {activePasting.map(([label, value, labels]) => <SpecLine key={label} label={label} value={readableEnum(value, labels)} />)}
      </dl>
      {materials.length ? <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[480px] text-left text-xs"><thead className="text-slate-500"><tr><th className="py-2 pr-3 font-medium">Material</th><th className="py-2 pr-3 font-medium">Size</th><th className="py-2 font-medium">Sides</th></tr></thead><tbody className="divide-y divide-slate-100 text-slate-700">{materials.map((item, index) => <tr key={index}><td className="py-2 pr-3 font-medium">{readableEnum(item.material, materialLabels)}</td><td className="py-2 pr-3">{String(item.length ?? "Not specified")} × {String(item.breadth ?? "Not specified")} inches</td><td className="py-2">{String(item.sides ?? "Not specified")}</td></tr>)}</tbody></table></div> : <p className="mt-3 text-xs text-slate-500">No PVC / PET material selected.</p>}
    </div>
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
          {quotation.status === "DRAFT" && <Link href={`${basePath === "/admin" ? "/admin/costing-workflow" : "/employee/new-quotation"}?quotationId=${id}&editDetails=1`} className="inline-flex h-9 items-center rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700">Continue editing quotation</Link>}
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
          <dl className="mt-4 grid gap-3 text-xs">
            <DetailLine label="Name" value={quotation.client?.name} />
            <DetailLine label="Salesperson" value={quotation.salesPersonName} />
            <DetailLine label="Company" value={quotation.client?.companyName} />
            <DetailLine label="Phone" value={quotation.client?.phone} />
            <DetailLine label="Email" value={quotation.client?.email} />
            <DetailLine label="Address" value={quotation.client?.address} />
          </dl>
        </section>
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Product</h2>
          <dl className="mt-4 grid gap-3 text-xs">
            <DetailLine label="Name" value={quotation.product?.name} />
            <DetailLine label="Description" value={quotation.product?.description} />
            <DetailLine label="Dimensions" value={quotation.product?.dimensions} />
            {quotation.validUntil && <DetailLine label="Valid until" value={new Date(quotation.validUntil).toLocaleDateString("en-IN")} />}
            {quotation.finalSellingPrice && <DetailLine label="Final selling price" value={money(quotation.finalSellingPrice)} />}
          </dl>
          {quotation.notes && <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-600">{quotation.notes}</p>}
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Production specifications</h2>
        {quotation.productionSpecifications ? (
          <ProductionSpecifications specifications={quotation.productionSpecifications} />
        ) : <p className="mt-2 text-xs text-slate-500">Production specifications have not been added.</p>}
      </section>

      {role === "ADMIN" && quotation.costingSnapshot && (
        <section className="rounded-lg border border-amber-200 bg-amber-50 p-5">
          <h2 className="text-sm font-semibold text-amber-950">Internal costing · administrator only</h2>
          <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
            <DetailLine label="Total production cost" value={money(quotation.costingSnapshot.totalJobCostExact ?? quotation.costingSnapshot.totalJobCost)} />
            <DetailLine label="Uplift slab" value={quotation.sellingPriceSnapshot?.upliftSlabName} />
            <DetailLine label="Uplift percentage" value={quotation.sellingPriceSnapshot?.upliftPercentage === undefined ? undefined : `${quotation.sellingPriceSnapshot.upliftPercentage}%`} />
            <DetailLine label="Selling price" value={money(quotation.sellingPriceSnapshot?.sellingPrice)} />
            <DetailLine label="Profit amount" value={money(quotation.sellingPriceSnapshot?.profitAmount)} />
            <DetailLine label="Pricing version" value={String(quotation.costingSnapshot.pricingVersion ?? "—")} />
          </div>
          {quotation.costingSnapshot.moduleCosts && <dl className="mt-4 grid gap-2 border-t border-amber-200 pt-4 sm:grid-cols-2">{Object.entries(quotation.costingSnapshot.moduleCosts).map(([name, value]) => <DetailLine key={name} label={name.replaceAll(/([A-Z])/g, " $1")} value={money(value)} />)}</dl>}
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
        <div className="mt-3 divide-y divide-slate-100">
          {(quotation.statusHistory ?? []).map((event, index) => <div key={`${event.status}-${index}`} className="flex flex-wrap justify-between gap-2 py-2 text-xs"><span className="font-medium text-slate-700">{event.action}{event.reason ? ` · ${event.reason}` : ""}</span><span className="text-slate-500">{new Date(event.at).toLocaleString("en-IN")}</span></div>)}
          {revisions.map((revision) => <div key={revision.revision} className="flex flex-wrap justify-between gap-2 py-2 text-xs"><span className="font-medium text-slate-700">Revision {revision.revision}: {revision.changeSummary} · {revision.quotationNumber}</span><span className="text-slate-500">{new Date(revision.createdAt).toLocaleDateString("en-IN")}</span></div>)}
        </div>
      </section>
    </section>
  );
}

function DetailLine({ label, value }: { label: string; value?: string }) {
  return <div className="flex justify-between gap-4 border-b border-slate-100 pb-2 last:border-0"><dt className="text-slate-500">{label}</dt><dd className="text-right font-medium text-slate-800">{value || "—"}</dd></div>;
}
