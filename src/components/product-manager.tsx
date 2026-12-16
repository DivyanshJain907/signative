"use client";

import { Plus, Save } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Feedback, FormField } from "@/components/employee-manager";
import { StatusBadge } from "@/components/dashboard-home";

type ProductRecord = {
  _id: string;
  name: string;
  sku?: string;
  description?: string;
  active: boolean;
};

export function ProductManager() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  async function load() {
    try {
      const response = await fetch("/api/products", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Products could not be loaded.");
      setProducts(body.products);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Products could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/products", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Products could not be loaded.");
        return body.products as ProductRecord[];
      })
      .then((records) => {
        if (active) setProducts(records);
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

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          sku: values.get("sku"),
          description: values.get("description"),
          active: true,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Product could not be created.");
      form.reset();
      setSuccess("Product created.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Product could not be created.");
    } finally {
      setPending(false);
    }
  }

  async function saveProduct(product: ProductRecord) {
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch(`/api/products/${product._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(product),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Product could not be updated.");
      setSuccess("Product updated.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Product could not be updated.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs font-medium text-slate-500">Catalog</p>
        <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">Products</h1>
        <p className="mt-1 text-sm text-slate-500">Maintain the client-facing product catalog. No internal cost rates are stored here.</p>
      </header>
      <Feedback error={error} success={success} />
      <form onSubmit={createProduct} className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">Add product</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField name="name" label="Product name" required maxLength={150} />
          <FormField name="sku" label="SKU" maxLength={60} />
          <FormField name="description" label="Description" maxLength={1000} />
        </div>
        <button disabled={pending} className="mt-4 inline-flex h-9 items-center gap-2 rounded-md bg-[#214f66] px-3.5 text-xs font-semibold text-white hover:bg-[#193f52] disabled:opacity-50">
          <Plus size={14} /> Add product
        </button>
      </form>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Product catalog</h2></div>
        <div className="divide-y divide-slate-100">
          {products.map((product) => (
            <ProductEdit key={product._id} product={product} pending={pending} onSave={saveProduct} />
          ))}
          {!loading && products.length === 0 && <p className="px-5 py-12 text-center text-xs text-slate-500">No products yet.</p>}
          {loading && <p className="px-5 py-12 text-center text-xs text-slate-400">Loading products…</p>}
        </div>
      </div>
    </section>
  );
}

function ProductEdit({
  product,
  pending,
  onSave,
}: {
  product: ProductRecord;
  pending: boolean;
  onSave: (product: ProductRecord) => Promise<void>;
}) {
  const [name, setName] = useState(product.name);
  const [sku, setSku] = useState(product.sku ?? "");
  const [description, setDescription] = useState(product.description ?? "");
  const [active, setActive] = useState(product.active);
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-[1fr_0.7fr_2fr_auto_auto] xl:items-end">
      <EditField label="Product" value={name} onChange={setName} />
      <EditField label="SKU" value={sku} onChange={setSku} />
      <EditField label="Description" value={description} onChange={setDescription} />
      <button type="button" onClick={() => setActive(!active)} className="h-9 text-left">
        <StatusBadge status={active ? "ACTIVE" : "INACTIVE"} />
      </button>
      <button type="button" disabled={pending} onClick={() => void onSave({ ...product, name, sku, description, active })} className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
        <Save size={13} /> Save
      </button>
    </div>
  );
}

function EditField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-[10px] font-medium text-slate-500">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#527b8d]" />
    </label>
  );
}
