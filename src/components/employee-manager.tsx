"use client";

import { AlertCircle, Plus, Save } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { StatusBadge } from "@/components/dashboard-home";

type Employee = {
  _id: string;
  name: string;
  username: string;
  active: boolean;
  lastLoginAt?: string;
  createdAt: string;
};

export function EmployeeManager() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  async function loadEmployees() {
    try {
      const response = await fetch("/api/users", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Employee records could not be loaded.");
      setEmployees(body.users.filter((user: Employee & { role: string }) => user.role === "EMPLOYEE"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Employee records could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/users", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Employee records could not be loaded.");
        return body.users as Array<Employee & { role: string }>;
      })
      .then((users) => {
        if (active) setEmployees(users.filter((user) => user.role === "EMPLOYEE"));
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

  async function createEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setPending(true);
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          username: values.get("username"),
          password: values.get("password"),
          role: "EMPLOYEE",
          active: true,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Employee could not be created.");
      form.reset();
      setSuccess("Employee account created. Share the initial password securely.");
      await loadEmployees();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Employee could not be created.");
    } finally {
      setPending(false);
    }
  }

  async function updateEmployee(id: string, payload: Record<string, unknown>) {
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch(`/api/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Employee account could not be updated.");
      setSuccess("Employee account updated. Any existing sessions were invalidated.");
      await loadEmployees();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Employee account could not be updated.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs font-medium text-slate-500">Access management</p>
        <h1 className="mt-1 text-[25px] font-semibold tracking-tight text-slate-900">Employees</h1>
        <p className="mt-1 text-sm text-slate-500">Create individual accounts and manage access securely.</p>
      </header>
      <Feedback error={error} success={success} />

      <form onSubmit={createEmployee} className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-slate-900">Create employee account</h2>
          <p className="mt-1 text-xs text-slate-500">Employees receive an individual username and initial password.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <FormField name="name" label="Full name" required maxLength={100} />
          <FormField name="username" label="Username" required minLength={3} maxLength={32} />
          <FormField name="password" label="Initial password" required type="password" />
          <button disabled={pending} className="inline-flex h-10 items-center justify-center gap-2 self-end rounded-md bg-[#214f66] px-4 text-xs font-semibold text-white hover:bg-[#193f52] disabled:opacity-50">
            <Plus size={15} /> Create account
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Employee accounts</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-[0.08em] text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Username</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Last login</th>
                <th className="px-5 py-3 font-semibold">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((employee) => (
                <tr key={employee._id}>
                  <td className="px-5 py-3.5 font-medium text-slate-900">{employee.name}</td>
                  <td className="px-4 py-3.5 text-slate-600">@{employee.username}</td>
                  <td className="px-4 py-3.5"><StatusBadge status={employee.active ? "ACTIVE" : "INACTIVE"} /></td>
                  <td className="px-4 py-3.5 text-slate-500">{formatDate(employee.lastLoginAt)}</td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void updateEmployee(employee._id, { active: !employee.active })}
                      className="rounded-md border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {employee.active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && employees.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-12 text-center text-xs text-slate-500">No employee accounts yet.</td></tr>
              )}
              {loading && <tr><td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-400">Loading employees…</td></tr>}
            </tbody>
          </table>
        </div>
        {employees.map((employee) => (
          <EmployeeEditRow key={`edit-${employee._id}`} employee={employee} pending={pending} onUpdate={updateEmployee} />
        ))}
      </div>
    </section>
  );
}

function EmployeeEditRow({
  employee,
  pending,
  onUpdate,
}: {
  employee: Employee;
  pending: boolean;
  onUpdate: (id: string, payload: Record<string, unknown>) => Promise<void>;
}) {
  const [name, setName] = useState(employee.name);
  const [password, setPassword] = useState("");
  return (
    <div className="grid gap-3 border-t border-slate-100 bg-slate-50/50 p-4 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
      <label className="text-[11px] font-medium text-slate-600">
        Edit name
        <input value={name} onChange={(event) => setName(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#527b8d]" />
      </label>
      <label className="text-[11px] font-medium text-slate-600">
        Set new password
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#527b8d]" placeholder="Leave empty to keep current" />
      </label>
      <button type="button" disabled={pending || !name.trim()} onClick={() => void onUpdate(employee._id, { name: name.trim() })} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
        <Save size={13} /> Save name
      </button>
      <button type="button" disabled={pending || !password} onClick={() => { void onUpdate(employee._id, { password }); setPassword(""); }} className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
        Change password
      </button>
    </div>
  );
}

export function Feedback({ error, success }: { error: string; success: string }) {
  if (!error && !success) return null;
  return (
    <div role={error ? "alert" : "status"} className={`flex items-start gap-2 rounded-md border px-4 py-3 text-xs ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
      {error && <AlertCircle size={15} className="mt-0.5 shrink-0" />}
      {error || success}
    </div>
  );
}

export function FormField({
  name,
  label,
  type = "text",
  required = false,
  minLength,
  maxLength,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
}) {
  return (
    <label className="text-[11px] font-medium text-slate-600">
      {label}
      <input name={name} type={type} required={required} minLength={minLength} maxLength={maxLength} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-xs outline-none focus:border-[#527b8d] focus:ring-2 focus:ring-[#527b8d]/15" />
    </label>
  );
}

function formatDate(value?: string) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
}
