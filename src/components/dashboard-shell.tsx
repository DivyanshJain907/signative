"use client";

import {
  Archive,
  ChartNoAxesCombined,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
  X,
} from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { UserRole } from "@/types/domain";

const adminNavigation = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Quotations", href: "/admin/quotations", icon: FileText },
  { label: "Costing Snapshots", href: "/admin/costing", icon: ChartNoAxesCombined },
];

const employeeNavigation = [
  { label: "Dashboard", href: "/employee", icon: LayoutDashboard },
  { label: "My Quotations", href: "/employee/quotations", icon: FileText },
  { label: "Draft Quotations", href: "/employee/drafts", icon: Archive },
  { label: "My Profile", href: "/employee/profile", icon: Users },
];

export function DashboardShell({
  children,
  name,
  username,
  role,
}: {
  children: React.ReactNode;
  name: string;
  username: string;
  role: UserRole;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const navigation = role === "ADMIN" ? adminNavigation : employeeNavigation;
  const currentPage =
    navigation.find(
      (item) => item.href === pathname || (item.href !== `/${role.toLowerCase()}` && pathname.startsWith(`${item.href}/`)),
    )?.label ??
    (role === "ADMIN" && pathname.startsWith("/admin/settings")
      ? "Settings"
      : role === "ADMIN" && pathname.startsWith("/admin/products")
        ? "Products"
      : role === "ADMIN" && pathname.startsWith("/admin/employees")
        ? "Employees"
        : "Dashboard");

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link
        href={role === "ADMIN" ? "/admin" : "/employee"}
        prefetch={false}
        className="flex h-[88px] shrink-0 flex-col items-center justify-center gap-1 border-b border-slate-200 px-6"
      >
        <Image
          src="/logo.png"
          alt="SIGNATIVE Shop"
          width={160}
          height={40}
          className="h-auto w-[160px] max-w-full object-contain"
          priority
        />
        <span className="block text-center text-[10px] uppercase tracking-[0.15em] text-slate-500">
          {role === "ADMIN" ? "Administration" : "Quotation workspace"}
        </span>
      </Link>
      <nav className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-5" aria-label="Main navigation">
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a51e2a]">
          Workspace
        </p>
        {navigation.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href ||
            (href !== `/${role.toLowerCase()}` && pathname.startsWith(`${href}/`));
          return (
            <Link
              key={href}
              href={href}
              prefetch={false}
              onClick={() => setMenuOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 transition-colors ${
                role === "ADMIN"
                  ? "h-14 rounded-none border px-4 text-[15px]"
                  : "h-12 rounded-lg px-3.5 text-sm"
              } ${
                active
                  ? "border-[#f5d2d5] bg-[#fff0f1] font-semibold text-[#a51e2a]"
                  : "border-slate-100 bg-white font-medium text-slate-700 hover:border-[#f5d2d5] hover:bg-[#fff7f7] hover:text-[#a51e2a]"
              }`}
            >
              <span className={`grid shrink-0 place-items-center ${
                role === "ADMIN"
                  ? "size-10 rounded-none"
                  : "size-8 rounded-md"
              } ${
                active
                  ? "bg-white text-[#a51e2a] shadow-sm"
                  : "bg-[#fff7f7] text-[#a51e2a]"
              }`}>
                <Icon size={role === "ADMIN" ? 21 : 19} strokeWidth={2} />
              </span>
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-slate-200 p-4">
        <div className="flex items-center gap-3 rounded-lg border border-[#f5e1e2] bg-[#fffafa] p-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-[#ffe4e6] text-sm font-bold text-[#a51e2a]">
            {name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-800">{name}</p>
            <p className="truncate text-[11px] text-slate-500">@{username}</p>
          </div>
          {role === "ADMIN" && (
            <Link
              href="/admin/settings"
              prefetch={false}
              onClick={() => setMenuOpen(false)}
              title="Settings"
              aria-label="Settings"
              aria-current={pathname.startsWith("/admin/settings") ? "page" : undefined}
              className={`grid size-9 shrink-0 place-items-center rounded-lg transition-colors ${
                pathname.startsWith("/admin/settings")
                  ? "bg-[#fff0f1] text-[#a51e2a]"
                  : "text-[#a51e2a] hover:bg-[#fff0f1]"
              }`}
            >
              <Settings size={18} />
            </Link>
          )}
          <button
            type="button"
            title="Sign out"
            aria-label="Sign out"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="grid size-9 place-items-center rounded-lg text-[#a51e2a] transition-colors hover:bg-[#fff0f1]"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className={`fixed inset-y-0 left-0 z-30 hidden w-[252px] border-r border-slate-200 bg-white ${sidebarOpen ? "lg:block" : ""}`}>
        {sidebar}
      </aside>
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/30"
          />
          <aside className="absolute inset-y-0 left-0 w-[280px] bg-white shadow-xl">
            {sidebar}
          </aside>
        </div>
      )}
      <div className={sidebarOpen ? "lg:pl-[252px]" : "lg:pl-0"}>
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
              title={sidebarOpen ? "Close sidebar" : "Open sidebar"}
              onClick={() => setSidebarOpen((open) => !open)}
              className="hidden size-10 items-center justify-center rounded-lg border border-[#f5d2d5] bg-white text-[#a51e2a] transition-colors hover:bg-[#fff0f1] lg:inline-flex"
            >
              {sidebarOpen ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}
            </button>
            <button
              type="button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen(!menuOpen)}
              className="rounded-lg border border-[#f5d2d5] bg-white p-2.5 text-[#a51e2a] hover:bg-[#fff0f1] lg:hidden"
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <div>
              <p className="text-sm font-semibold text-slate-900">{currentPage}</p>
              <p className="hidden text-[11px] text-slate-500 sm:block">
                {role === "ADMIN" ? "Administration workspace" : "Employee workspace"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="size-2 rounded-full bg-emerald-500" />
            Secure workspace
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-7 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
