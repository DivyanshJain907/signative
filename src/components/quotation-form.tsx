"use client";

import { ArrowLeft, ArrowRight, UserPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Feedback } from "@/components/employee-manager";
import {
  ProductionCostingForm,
  type AdminCostingResult,
} from "@/components/production-costing-form";
import {
  convertDimensionForDisplay,
  DIMENSION_UNIT_OPTIONS,
  dimensionUnitShortLabel,
  type DimensionUnit,
} from "@/lib/dimension-units";

type ClientOption = {
  _id: string;
  name: string;
  companyName?: string;
  email?: string;
  phone?: string;
  address?: string;
};
type ProductOption = { _id: string; name: string; description?: string };
type DraftForm = {
  salesPersonName: string;
  clientId: string;
  newClient: boolean;
  clientName: string;
  companyName: string;
  email: string;
  phone: string;
  address: string;
  productId: string;
  productName: string;
  productDescription: string;
  productImageData: string;
  dimensionUnit: DimensionUnit;
  dimensionType: "2D" | "3D";
  productLength: string;
  productBreadth: string;
  productHeight: string;
  productDimensions: string;
  notes: string;
};
type ProductDraftFields = Pick<
  DraftForm,
  | "productId"
  | "productName"
  | "productDescription"
  | "productImageData"
  | "dimensionUnit"
  | "dimensionType"
  | "productLength"
  | "productBreadth"
  | "productHeight"
  | "productDimensions"
>;
type LineCostSummary = {
  lineItemId: string;
  productName: string;
  result: AdminCostingResult;
};

const initialForm: DraftForm = {
  salesPersonName: "",
  clientId: "",
  newClient: false,
  clientName: "",
  companyName: "",
  email: "",
  phone: "",
  address: "",
  productId: "",
  productName: "",
  productDescription: "",
  productImageData: "",
  dimensionUnit: "INCHES",
  dimensionType: "2D",
  productLength: "",
  productBreadth: "",
  productHeight: "",
  productDimensions: "",
  notes: "",
};

function dimensionsFromText(value: string) {
  const parts = value.match(/\d+(?:\.\d+)?/g) ?? [];
  if (parts.length < 2) return {};
  const suffix = value.toLowerCase();
  const dimensionUnit: DimensionUnit = /\bmm\b|millimet/.test(suffix)
    ? "MILLIMETERS"
    : /\bcm\b|centimet/.test(suffix)
      ? "CENTIMETERS"
      : "INCHES";
  return {
    dimensionUnit,
    dimensionType: (parts.length >= 3 ? "3D" : "2D") as "2D" | "3D",
    productLength: parts[0] ?? "",
    productBreadth: parts[1] ?? "",
    productHeight: parts[2] ?? "",
  };
}

function formattedDimensions(form: DraftForm) {
  const { productLength, productBreadth, productHeight, dimensionType } = form;
  if (!productLength.trim() && !productBreadth.trim() && !productHeight.trim()) {
    return form.productDimensions;
  }
  if (!productLength.trim() || !productBreadth.trim()) return "";
  if (dimensionType === "3D" && !productHeight.trim()) return "";
  return dimensionType === "3D"
    ? `${productLength.trim()} × ${productBreadth.trim()} × ${productHeight.trim()} ${dimensionUnitShortLabel(form.dimensionUnit)}`
    : `${productLength.trim()} × ${productBreadth.trim()} ${dimensionUnitShortLabel(form.dimensionUnit)}`;
}

const draftStorageKey = "signative:quotation-draft:v1";
const steps = ["Client", "Product", "Paper", "Printing", "Lamination", "Treatment", "Corrosion", "Die cutting", "Pasting", "Add more products", "Selling-price uplift slabs"];
const inputClass =
  "mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[#527b8d]";

export function QuotationForm({
  role = "EMPLOYEE",
}: {
  role?: "ADMIN" | "EMPLOYEE";
}) {
  const [form, setForm] = useState<DraftForm>(() => {
    if (typeof window === "undefined") return initialForm;
    try {
      const saved = localStorage.getItem(draftStorageKey);
      if (!saved) return initialForm;
      const value = JSON.parse(saved) as Partial<DraftForm>;
      return {
        ...initialForm,
        ...value,
        ...(value.productLength || value.productBreadth
          ? {}
          : dimensionsFromText(value.productDimensions ?? "")),
      };
    } catch (reason) {
      console.error("Saved quotation form could not be restored:", reason);
      return initialForm;
    }
  });
  const [step, setStep] = useState(0);
  const [quotationId, setQuotationId] = useState("");
  const [lineItemId, setLineItemId] = useState("");
  const [productLineIds, setProductLineIds] = useState<string[]>([]);
  const [lineCostSummaries, setLineCostSummaries] = useState<LineCostSummary[]>([]);
  const [completedLineIds, setCompletedLineIds] = useState<string[]>([]);
  const [previousProductFields, setPreviousProductFields] = useState<ProductDraftFields | null>(null);
  const [addingProductMode, setAddingProductMode] = useState<"same" | "different" | null>(null);
  const [finishedAddingProducts, setFinishedAddingProducts] = useState(false);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [salesPersons, setSalesPersons] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/clients", { cache: "no-store" }),
      fetch("/api/products", { cache: "no-store" }),
      fetch("/api/quotations/salespeople", { cache: "no-store" }),
    ])
      .then(async ([clientResponse, productResponse, salesPeopleResponse]) => {
        const [clientBody, productBody, salesPeopleBody] = await Promise.all([
          clientResponse.json(),
          productResponse.json(),
          salesPeopleResponse.json(),
        ]);
        if (!clientResponse.ok) throw new Error(clientBody.error ?? "Clients could not be loaded.");
        if (!productResponse.ok) throw new Error(productBody.error ?? "Products could not be loaded.");
        if (!salesPeopleResponse.ok) throw new Error(salesPeopleBody.error ?? "Salespeople could not be loaded.");
        return { clients: clientBody.clients, products: productBody.products, salesPersons: salesPeopleBody.salesPersons as string[] };
      })
      .then(async (result) => {
        if (!active) return;
        setClients(result.clients);
        setProducts(result.products);
        setSalesPersons(result.salesPersons);

        const requestedQuotationId = new URLSearchParams(window.location.search).get("quotationId");
        if (!requestedQuotationId) return;

        const quotationResponse = await fetch(`/api/quotations/${requestedQuotationId}`, { cache: "no-store" });
        const quotationBody = await quotationResponse.json();
        if (!quotationResponse.ok) throw new Error(quotationBody.error ?? "Quotation could not be loaded.");

        const quotation = quotationBody.quotation as {
          _id: string;
          clientId?: string;
          client?: { name?: string; companyName?: string; email?: string; phone?: string; address?: string };
          product?: { productId?: string; name?: string; description?: string; dimensions?: string; imageData?: string };
          lineItems?: Array<{
            _id: string;
            product?: { productId?: string; name?: string; description?: string; dimensions?: string; imageData?: string };
            costed?: boolean;
          }>;
          notes?: string;
          salesPersonName?: string;
        };
        setQuotationId(quotation._id);
        setForm((current) => ({
          ...current,
          clientId: quotation.clientId ?? "",
          salesPersonName: quotation.salesPersonName ?? "",
          clientName: quotation.client?.name ?? "",
          companyName: quotation.client?.companyName ?? "",
          email: quotation.client?.email ?? "",
          phone: quotation.client?.phone ?? "",
          address: quotation.client?.address ?? "",
          productId: quotation.product?.productId ?? "",
          productName: quotation.product?.name ?? "",
          productDescription: quotation.product?.description ?? "",
          productImageData: quotation.product?.imageData ?? "",
          productDimensions: quotation.product?.dimensions ?? "",
          ...dimensionsFromText(quotation.product?.dimensions ?? ""),
          notes: quotation.notes ?? "",
        }));
        const editDetails = new URLSearchParams(window.location.search).get("editDetails") === "1";
        const lines = quotation.lineItems ?? [];
        const currentLine = editDetails
          ? lines[0]
          : lines.find((line) => !line.costed) ?? lines[lines.length - 1];
        setProductLineIds(lines.map((line) => line._id));
        if (currentLine) {
          setLineItemId(currentLine._id);
          setCompletedLineIds(lines.filter((line) => line.costed).map((line) => line._id));
          const currentProductFields = {
            productId: currentLine.product?.productId ?? "",
            productName: currentLine.product?.name ?? "",
            productDescription: currentLine.product?.description ?? "",
            productImageData: currentLine.product?.imageData ?? "",
            productDimensions: currentLine.product?.dimensions ?? "",
            dimensionUnit: "INCHES" as DimensionUnit,
            dimensionType: "2D" as const,
            productLength: "",
            productBreadth: "",
            productHeight: "",
            ...dimensionsFromText(currentLine.product?.dimensions ?? ""),
          };
          setPreviousProductFields(currentProductFields);
          setForm((current) => ({
            ...current,
            ...currentProductFields,
          }));
        }
        setStep(
          editDetails
            ? 0
            : lines.length > 0 && lines.every((line) => line.costed)
              ? 9
              : 2,
        );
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
  }, []);

  useEffect(() => {
    localStorage.setItem(draftStorageKey, JSON.stringify(form));
  }, [form]);

  function update(field: keyof DraftForm, value: string | boolean) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === "dimensionType" ||
      field === "dimensionUnit" ||
      field === "productLength" ||
      field === "productBreadth" ||
      field === "productHeight"
        ? { productDimensions: "" }
        : {}),
    }));
  }

  async function createClient() {
    const response = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.clientName,
        companyName: form.companyName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        assignedEmployees: [],
        active: true,
      }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? "Client could not be created.");
    setClients((current) => [...current, body.client]);
    return body.client._id as string;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await createDraft();
  }

  async function updateExistingDraft() {
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const clientId = form.newClient ? await createClient() : form.clientId;
      if (!clientId) throw new Error("Select an existing client or create a new one.");
      const response = await fetch(`/api/quotations/${quotationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          salesPersonName: form.salesPersonName,
          productId: form.productId || null,
          productName: form.productName,
          productDescription: form.productDescription,
          productImageData: form.productImageData || undefined,
          productDimensions: formattedDimensions(form),
          notes: form.notes,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Quotation details could not be updated.");
      if (body.quotation.lineItemId) setLineItemId(body.quotation.lineItemId);
      setProductLineIds(body.quotation.lineItemIds ?? []);
      setCompletedLineIds([]);
      setSuccess("Quotation details saved. Continue with production costing and pricing.");
      setStep(2);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Quotation details could not be updated.");
    } finally {
      setPending(false);
    }
  }

  async function createDraft() {
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const clientId = form.newClient ? await createClient() : form.clientId;
      const response = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salesPersonName: form.salesPersonName,
          clientId,
          ...(form.productId
            ? { productId: form.productId }
            : { productName: form.productName }),
          productDescription: form.productDescription,
          productImageData: form.productImageData || undefined,
          productDimensions: formattedDimensions(form),
          notes: form.notes,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        const details = Array.isArray(body.details) ? body.details.join(" ") : "";
        throw new Error([body.error, details].filter(Boolean).join(" ") || "Quotation draft could not be created.");
      }
      localStorage.removeItem(draftStorageKey);
      setQuotationId(body.quotation._id);
      setLineItemId(body.quotation.lineItemId ?? "");
      setProductLineIds(body.quotation.lineItemId ? [body.quotation.lineItemId] : []);
      setCompletedLineIds([]);
      setSuccess(`Draft ${body.quotation.quotationNumber} created. Complete the production specifications below.`);
      setStep(2);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Quotation draft could not be created.");
    } finally {
      setPending(false);
    }
  }

  async function addProductLine() {
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch(`/api/quotations/${quotationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addProductLine: {
            ...(form.productId ? { productId: form.productId } : {}),
            ...(!form.productId ? { productName: form.productName } : {}),
            productDescription: form.productDescription,
            productImageData: form.productImageData || undefined,
            productDimensions: formattedDimensions(form),
            ...(addingProductMode === "same"
              ? lineItemId
                ? { copyFromLineId: lineItemId }
                : { copyPrevious: true }
              : {}),
          },
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error ?? "The product could not be added to this quotation.");
      }
      setLineItemId(body.quotation.lineItemId);
      setProductLineIds((current) =>
        current.includes(body.quotation.lineItemId)
          ? current
          : [...current, body.quotation.lineItemId],
      );
      setAddingProductMode(null);
      setFinishedAddingProducts(false);
      setStep(2);
      setSuccess("Product added. Complete its production costing.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The product could not be added to this quotation.");
    } finally {
      setPending(false);
    }
  }

  async function continueWithProductLine(nextLineId: string) {
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/quotations/${quotationId}`, {
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Quotation products could not be loaded.");
      const line = body.quotation.lineItems?.find(
        (item: { _id: string }) => item._id === nextLineId,
      );
      if (!line?.product) throw new Error("The next product in this quotation could not be loaded.");
      const dimensionParts = dimensionsFromText(line.product.dimensions ?? "");
      const productFields: ProductDraftFields = {
        productId: line.product.productId ?? "",
        productName: line.product.name ?? "",
        productDescription: line.product.description ?? "",
        productImageData: line.product.imageData ?? "",
        dimensionUnit: dimensionParts.dimensionUnit ?? "INCHES",
        dimensionType: dimensionParts.dimensionType ?? "2D",
        productLength: dimensionParts.productLength ?? "",
        productBreadth: dimensionParts.productBreadth ?? "",
        productHeight: dimensionParts.productHeight ?? "",
        productDimensions: line.product.dimensions ?? "",
      };
      setForm((current) => ({ ...current, ...productFields }));
      setPreviousProductFields(productFields);
      setLineItemId(nextLineId);
      setStep(2);
      setSuccess("Continue with the next product in this quotation.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Quotation products could not be loaded.");
    } finally {
      setPending(false);
    }
  }

  const pendingExistingProduct = productLineIds.some(
    (id) => id !== lineItemId && !completedLineIds.includes(id),
  );

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <header>
        <Link href={`/${role === "ADMIN" ? "admin" : "employee"}`} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800">
          <ArrowLeft size={14} /> Dashboard
        </Link>
        <h1 className="mt-3 text-[25px] font-semibold tracking-tight text-slate-900">Create new quotation</h1>
        <p className="mt-1 text-sm text-slate-500">Build a draft, add production specifications, then review and submit it for approval.</p>
      </header>
      <Feedback error={error} success={success} />

      <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-11" aria-label="Quotation creation progress">
        {steps.map((label, index) => {
          const completed = index < step;
          return (
            <button
              key={label}
              type="button"
              disabled={
                (index >= 2 && !quotationId) ||
                (index === 9 && !completedLineIds.includes(lineItemId || "legacy")) ||
                (index === 10 && !finishedAddingProducts)
              }
              onClick={() => setStep(index)}
              aria-current={step === index ? "step" : undefined}
              className={`rounded-md border px-3 py-3 text-left ${step === index ? "border-amber-500 bg-amber-100 text-amber-950" : completed ? "border-emerald-600 bg-emerald-600 text-white" : "border-red-300 bg-red-50 text-red-700"} disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-wide">Step {index + 1}</span>
              <span className="mt-0.5 block text-xs font-semibold">{label}</span>
            </button>
          );
        })}
      </nav>

      <form onSubmit={submit} className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        {step === 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Choose a client</h2>
                <p className="mt-1 text-xs text-slate-500">Select an assigned client or create a new client record.</p>
              </div>
              <button type="button" onClick={() => update("newClient", !form.newClient)} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <UserPlus size={14} /> {form.newClient ? "Choose existing" : "Create client"}
              </button>
            </div>
            <label className="block max-w-xl text-xs font-medium text-slate-600">
              Salesperson
              <select required value={form.salesPersonName} onChange={(event) => update("salesPersonName", event.target.value)} disabled={loading || salesPersons.length === 0} className={inputClass}>
                <option value="">Select a salesperson</option>
                {salesPersons.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
              {!loading && salesPersons.length === 0 && <span className="mt-2 block text-[11px] text-amber-700">No salesperson names are configured. Ask an administrator to add them in Company settings.</span>}
            </label>
            {!form.newClient ? (
              <label className="block max-w-xl text-xs font-medium text-slate-600">
                Client
                <select required value={form.clientId} onChange={(event) => update("clientId", event.target.value)} disabled={loading || clients.length === 0} className={inputClass}>
                  <option value="">Select a client</option>
                  {clients.map((client) => <option key={client._id} value={client._id}>{client.name}{client.companyName ? ` · ${client.companyName}` : ""}</option>)}
                </select>
                {!loading && clients.length === 0 && <span className="mt-2 block text-[11px] text-slate-500">No assigned clients yet. Create a client to continue.</span>}
              </label>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-600">Client name<input required value={form.clientName} onChange={(event) => update("clientName", event.target.value)} maxLength={150} className={inputClass} /></label>
                <label className="text-xs font-medium text-slate-600">Company<input value={form.companyName} onChange={(event) => update("companyName", event.target.value)} maxLength={150} className={inputClass} /></label>
                <label className="text-xs font-medium text-slate-600">Email<input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} maxLength={254} className={inputClass} /></label>
                <label className="text-xs font-medium text-slate-600">Phone<input value={form.phone} onChange={(event) => update("phone", event.target.value)} maxLength={40} className={inputClass} /></label>
                <label className="text-xs font-medium text-slate-600 sm:col-span-2">Address<textarea value={form.address} onChange={(event) => update("address", event.target.value)} maxLength={500} rows={3} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" /></label>
              </div>
            )}
          </section>
        )}

        {step === 1 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">{addingProductMode ? "Add another product" : "Select product"}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {addingProductMode === "same"
                  ? "Previous product details are copied. Edit any field for this variation."
                  : addingProductMode === "different"
                    ? "Enter the new product details. Production costing will start blank."
                    : "Choose a catalog item or describe a custom product."}
              </p>
            </div>
            <label className="block max-w-xl text-xs font-medium text-slate-600">
              Catalog product
              <select value={form.productId} onChange={(event) => {
                const product = products.find((item) => item._id === event.target.value);
                setForm((current) => ({
                  ...current,
                  productId: event.target.value,
                  productName: product?.name ?? "",
                  productDescription: product?.description ?? current.productDescription,
                }));
              }} className={inputClass}>
                <option value="">Custom product</option>
                {products.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}
              </select>
            </label>
            {!form.productId && (
              <label className="block max-w-xl text-xs font-medium text-slate-600">Product name<input required value={form.productName} onChange={(event) => update("productName", event.target.value)} maxLength={150} className={inputClass} /></label>
            )}
            <label className="block max-w-2xl text-xs font-medium text-slate-600">Product description<textarea value={form.productDescription} onChange={(event) => update("productDescription", event.target.value)} maxLength={1000} rows={3} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" /></label>
            <div className="max-w-2xl rounded-lg border border-slate-200 p-4">
              <label className="block text-xs font-semibold text-slate-700" htmlFor="productImage">Product image (optional)</label>
              <input
                id="productImage"
                type="file"
                accept="image/png,image/jpeg"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (!(["image/png", "image/jpeg"].includes(file.type)) || file.size > 2 * 1024 * 1024) {
                    setError("Choose a PNG or JPEG product image under 2 MB.");
                    event.target.value = "";
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === "string") {
                      setError("");
                      update("productImageData", reader.result);
                    }
                  };
                  reader.onerror = () => setError("The product image could not be read.");
                  reader.readAsDataURL(file);
                }}
                className="mt-2 block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700"
              />
              <p className="mt-1 text-[11px] text-slate-500">Optional. Choose a PNG or JPEG image from this computer (maximum 2 MB). It will appear in the downloaded quotation PDF.</p>
              {form.productImageData && <div className="mt-3 flex items-start gap-3"><Image src={form.productImageData} alt="Product preview" width={224} height={160} unoptimized className="max-h-40 max-w-56 rounded-md border border-slate-200 object-contain" /><button type="button" onClick={() => update("productImageData", "")} className="text-xs font-semibold text-red-700 hover:underline">Remove image</button></div>}
            </div>
            <div className="max-w-2xl rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-600">
                  Dimension format
                  <select
                    value={form.dimensionType}
                    onChange={(event) => {
                      const dimensionType = event.target.value as "2D" | "3D";
                      setForm((current) => ({
                        ...current,
                        dimensionType,
                        productHeight: dimensionType === "2D" ? "" : current.productHeight,
                        productDimensions: "",
                      }));
                    }}
                    className={inputClass}
                  >
                    <option value="2D">2D - Length and breadth</option>
                    <option value="3D">3D - Length, breadth and height</option>
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-600">
                  Dimension unit
                  <select
                    value={form.dimensionUnit}
                    onChange={(event) => {
                      const nextUnit = event.target.value as DimensionUnit;
                      setForm((current) => ({
                        ...current,
                        dimensionUnit: nextUnit,
                        productLength: convertDimensionForDisplay(current.productLength, current.dimensionUnit, nextUnit),
                        productBreadth: convertDimensionForDisplay(current.productBreadth, current.dimensionUnit, nextUnit),
                        productHeight: convertDimensionForDisplay(current.productHeight, current.dimensionUnit, nextUnit),
                        productDimensions: "",
                      }));
                    }}
                    className={inputClass}
                  >
                    {DIMENSION_UNIT_OPTIONS.map((unit) => <option key={unit.value} value={unit.value}>{unit.label}</option>)}
                  </select>
                </label>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="block text-xs font-medium text-slate-600">Length ({dimensionUnitShortLabel(form.dimensionUnit)})<input type="number" min="0.01" step="any" value={form.productLength} onChange={(event) => update("productLength", event.target.value)} placeholder="Length" className={inputClass} /></label>
                <label className="block text-xs font-medium text-slate-600">Breadth ({dimensionUnitShortLabel(form.dimensionUnit)})<input type="number" min="0.01" step="any" value={form.productBreadth} onChange={(event) => update("productBreadth", event.target.value)} placeholder="Breadth" className={inputClass} /></label>
                {form.dimensionType === "3D" && <label className="block text-xs font-medium text-slate-600">Height ({dimensionUnitShortLabel(form.dimensionUnit)})<input type="number" min="0.01" step="any" value={form.productHeight} onChange={(event) => update("productHeight", event.target.value)} placeholder="Height" className={inputClass} /></label>}
              </div>
              <p className="mt-3 text-[11px] text-slate-500">This unit applies to product, paper, foiling, and PVC/PET dimensions. Costing is always calculated in inches. You can change the unit later; entered dimensions will convert with it.</p>
            </div>
          </section>
        )}

        {step === 9 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Add another product?</h2>
              <p className="mt-1 text-xs text-slate-500">
                {pendingExistingProduct
                  ? "Finish costing the remaining product already in this quotation before adding another."
                  : `${completedLineIds.length} product${completedLineIds.length === 1 ? "" : "s"} ready. Copy the last product’s details, start a different product, or continue to the shared quotation uplift.`}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <button
                type="button"
                disabled={pending || pendingExistingProduct}
                onClick={() => {
                  if (previousProductFields) {
                    setForm((current) => ({
                      ...current,
                      ...previousProductFields,
                    }));
                  }
                  setAddingProductMode("same");
                  setFinishedAddingProducts(false);
                  setStep(1);
                }}
                className="rounded-md border border-slate-300 p-4 text-left hover:border-[#527b8d] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="block text-xs font-semibold text-slate-900">Same product</span>
                <span className="mt-1 block text-[11px] leading-5 text-slate-500">Copy the last product and production settings, then edit the variation.</span>
              </button>
              <button
                type="button"
                disabled={pending || pendingExistingProduct}
                onClick={() => {
                  setForm((current) => ({
                    ...current,
                    productId: "",
                    productName: "",
                    productDescription: "",
                    productImageData: "",
                    productLength: "",
                    productBreadth: "",
                    productHeight: "",
                    productDimensions: "",
                    dimensionType: "2D",
                  }));
                  setAddingProductMode("different");
                  setFinishedAddingProducts(false);
                  setStep(1);
                }}
                className="rounded-md border border-slate-300 p-4 text-left hover:border-[#527b8d] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="block text-xs font-semibold text-slate-900">Different product</span>
                <span className="mt-1 block text-[11px] leading-5 text-slate-500">Start with blank product details and production settings.</span>
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  const nextLineId = productLineIds.find(
                    (id) => id !== lineItemId && !completedLineIds.includes(id),
                  );
                  if (nextLineId) {
                    void continueWithProductLine(nextLineId);
                    return;
                  }
                  setFinishedAddingProducts(true);
                  setStep(10);
                }}
                className="rounded-md border border-[#214f66] bg-[#214f66] p-4 text-left text-white hover:bg-[#193f50] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="block text-xs font-semibold">{pendingExistingProduct ? "Continue with next product" : "No more products"}</span>
                <span className="mt-1 block text-[11px] leading-5 text-white/80">{pendingExistingProduct ? "Complete its production costing before adding more." : "Choose the shared uplift for the complete quotation."}</span>
              </button>
            </div>
          </section>
        )}

        {quotationId && (
          <div hidden={step < 2 || step === 9}>
            <ProductionCostingForm
              role={role}
              initialQuotationId={quotationId}
              initialLineItemId={lineItemId}
              currentProductLabel={form.productName}
              currentProductIndex={Math.max(1, productLineIds.indexOf(lineItemId) + 1)}
              adminLineCostSummaries={lineCostSummaries.map(({ productName, result }) => ({
                label: productName,
                result,
              }))}
              initialDimensionUnit={form.dimensionUnit}
              embedded
              finalizationOnly={step === 10}
              controlledStep={step === 10 ? 7 : Math.max(0, step - 2)}
              onStepChange={(costingStep) => setStep(costingStep + 2)}
              onLineCosted={(result) => {
                if (role === "ADMIN" && result) {
                  const summaryId = lineItemId || "legacy";
                  setLineCostSummaries((current) => {
                    const existingIndex = current.findIndex(
                      (summary) => summary.lineItemId === summaryId,
                    );
                    const nextSummary = {
                      lineItemId: summaryId,
                      productName: form.productName || "Product",
                      result,
                    };
                    if (existingIndex < 0) return [...current, nextSummary];
                    return current.map((summary, index) =>
                      index === existingIndex ? nextSummary : summary,
                    );
                  });
                }
                setPreviousProductFields({
                  productId: form.productId,
                  productName: form.productName,
                  productDescription: form.productDescription,
                  productImageData: form.productImageData,
                  dimensionUnit: form.dimensionUnit,
                  dimensionType: form.dimensionType,
                  productLength: form.productLength,
                  productBreadth: form.productBreadth,
                  productHeight: form.productHeight,
                  productDimensions: form.productDimensions,
                });
                const completedId = lineItemId || "legacy";
                setCompletedLineIds((current) =>
                  current.includes(completedId) ? current : [...current, completedId],
                );
                setStep(9);
              }}
            />
          </div>
        )}

        {step < 2 && (
          <div className="mt-7 flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4">
            <button type="button" disabled={step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))} className="inline-flex h-10 items-center gap-1.5 rounded-md border border-slate-300 px-4 text-xs font-semibold text-slate-700 disabled:opacity-40">
              <ArrowLeft size={14} /> Back
            </button>
            <button type="button" disabled={loading || pending} onClick={() => {
              if (step === 0 && !form.newClient && !form.clientId) {
                setError("Select an existing client or create a new one.");
                return;
              }
              if (step === 0 && !form.salesPersonName) {
                setError("Select a salesperson before continuing.");
                return;
              }
              if (step === 1 && !form.productId && !form.productName.trim()) {
                setError("Select a catalog product or enter a product name.");
                return;
              }
              if (step === 1) {
                const dimensionValues = form.dimensionType === "3D"
                  ? [form.productLength, form.productBreadth, form.productHeight]
                  : [form.productLength, form.productBreadth];
                const dimensionStarted = Boolean(
                  form.productLength.trim() ||
                  form.productBreadth.trim() ||
                  form.productHeight.trim(),
                );
                if (
                  dimensionStarted &&
                  dimensionValues.some((value) =>
                    !value.trim() || !Number.isFinite(Number(value)) || Number(value) <= 0,
                  )
                ) {
                  setError(
                    form.dimensionType === "3D"
                      ? "Enter positive length, breadth, and height values, or leave all dimensions blank."
                      : "Enter positive length and breadth values, or leave both dimensions blank.",
                  );
                  return;
                }
              }
              setError("");
              if (step === 1 && addingProductMode) {
                void addProductLine();
              } else if (step === 1 && quotationId) {
                void updateExistingDraft();
              } else if (step === 1) {
                void createDraft();
              } else {
                setStep((current) => current + 1);
              }
            }} className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#214f66] px-4 text-xs font-semibold text-white hover:bg-[#193f50] disabled:opacity-50">
              {step === 1 && pending ? "Creating draft…" : <>Continue <ArrowRight size={14} /></>}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
