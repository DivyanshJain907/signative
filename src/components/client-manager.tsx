"use client";

import { Plus, Save } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Feedback, FormField } from "@/components/employee-manager";
import { StatusBadge } from "@/components/dashboard-home";

type ClientRecord = {
  _id: string;
  name: string;
  companyName?: string;
  email?: string;
  phone?: string;
  address?: string;
  active: boolean;
  assignedEmployees: string[];
};

type EmployeeOption = { _id: string; name: string; username: string };

export function ClientManager() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  async function load() {
    try {
      const [clientResponse, userResponse] = await Promise.all([
        fetch("/api/clients", { cache: "no-store" }),
        fetch("/api/users", { cache: "no-store" }),
      ]);
      const [clientBody, userBody] = await Promise.all([clientResponse.json(), userResponse.json()]);
      if (!clientResponse.ok) throw new Error(clientBody.error ?? "Clients could not be loaded.");
      if (!userResponse.ok) throw new Error(userBody.error ?? "Employee options could not be loaded.");
      setClients(clientBody.clients);
      setEmployees(userBody.users.filter((user: EmployeeOption & { role: string; active: boolean }) => user.role === "EMPLOYEE" && user.active));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Client records could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/clients", { cache: "no-store" }),
      fetch("/api/users", { cache: "no-store" }),
    ])
      .then(async ([clientResponse, userResponse]) => {
        const [clientBody, userBody] = await Promise.all([
          clientResponse.json(),
          userResponse.json(),
        ]);
        if (!clientResponse.ok) {
          throw new Error(clientBody.error ?? "Clients could not be loaded.");
        }
        if (!userResponse.ok) {
          throw new Error(userBody.error ?? "Employee options could not be loaded.");
        }
        return { clients: clientBody.clients, users: userBody.users };
      })
      .then(({ clients: clientRecords, users }) => {
        if (!active) return;
        setClients(clientRecords);
        setEmployees(
          users.filter(
            (user: EmployeeOption & { role: string; active: boolean }) =>
              user.role === "EMPLOYEE" && user.active,
          ),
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

  async function createClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          companyName: values.get("companyName"),
          email: values.get("email"),
          phone: values.get("phone"),
          address: values.get("address"),
          assignedEmployees: Array.from(
            form.querySelector<HTMLSelectElement>('[name="assignedEmployees"]')?.selectedOptions ?? [],
            (option) => option.value,
          ),
          active: true,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Client could not be created.");
      form.reset();
      setSuccess("Client record created.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Client could not be created.");
    } finally {
      setPending(false);
    }
  }

  async function updateClient(id: string, values: Partial<ClientRecord>) {
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch(`/api/clients/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Client could not be updated.");
      setSuccess("Client record updated.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Client could not be updated.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs font-medium text-slate-500">Client directory</p>
        <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">Clients</h1>
        <p className="mt-1 text-sm text-slate-500">Manage client details and employee access assignments.</p>
      </header>
      <Feedback error={error} success={success} />

      <form onSubmit={createClient} className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">Add client</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <FormField name="name" label="Contact name" required maxLength={150} />
          <FormField name="companyName" label="Company" maxLength={150} />
          <FormField name="email" label="Email" type="email" maxLength={254} />
          <FormField name="phone" label="Phone" maxLength={40} />
          <FormField name="address" label="Address" maxLength={500} />
          <label className="text-[11px] font-medium text-slate-600">
            Permitted employees
            <select name="assignedEmployees" multiple className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-2 text-xs outline-none focus:border-[#527b8d]">
              {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name} (@{employee.username})</option>)}
            </select>
            <span className="mt-1 block font-normal text-slate-400">Hold Ctrl / Command to select multiple.</span>
          </label>
        </div>
        <button disabled={pending} className="mt-4 inline-flex h-9 items-center gap-2 rounded-md bg-[#214f66] px-3.5 text-xs font-semibold text-white hover:bg-[#193f52] disabled:opacity-50">
          <Plus size={14} /> Add client
        </button>
      </form>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Client records</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {clients.map((client) => (
            <ClientEdit key={client._id} client={client} employees={employees} pending={pending} onSave={updateClient} />
          ))}
          {!loading && clients.length === 0 && <p className="px-5 py-12 text-center text-xs text-slate-500">No client records yet.</p>}
          {loading && <p className="px-5 py-12 text-center text-xs text-slate-400">Loading clients…</p>}
        </div>
      </div>
    </section>
  );
}

function ClientEdit({
  client,
  employees,
  pending,
  onSave,
}: {
  client: ClientRecord;
  employees: EmployeeOption[];
  pending: boolean;
  onSave: (id: string, values: Partial<ClientRecord>) => Promise<void>;
}) {
  const [name, setName] = useState(client.name);
  const [companyName, setCompanyName] = useState(client.companyName ?? "");
  const [email, setEmail] = useState(client.email ?? "");
  const [phone, setPhone] = useState(client.phone ?? "");
  const [assigned, setAssigned] = useState<string[]>(client.assignedEmployees.map(String));
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-[1.1fr_1.1fr_1.3fr_1fr_1.4fr_auto] xl:items-end">
      <EditField label="Contact" value={name} onChange={setName} />
      <EditField label="Company" value={companyName} onChange={setCompanyName} />
      <EditField label="Email" value={email} onChange={setEmail} />
      <EditField label="Phone" value={phone} onChange={setPhone} />
      <label className="text-[10px] font-medium text-slate-500">
        Assigned employees
        <select multiple value={assigned} onChange={(event) => setAssigned(Array.from(event.target.selectedOptions, (option) => option.value))} className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-xs">
          {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name}</option>)}
        </select>
      </label>
      <div className="flex items-center gap-2">
        <StatusBadge status={client.active ? "ACTIVE" : "INACTIVE"} />
        <button type="button" disabled={pending} onClick={() => void onSave(client._id, { name, companyName, email, phone, assignedEmployees: assigned, active: !client.active })} className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          <Save size={13} /> Save
        </button>
      </div>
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
