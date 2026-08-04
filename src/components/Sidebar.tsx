"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard, Trophy, Users, ShoppingBag, ListTodo,
  BarChart3, Menu, X, MessageCircle, LifeBuoy, Settings, Target, Zap, PackageCheck, Scissors, Camera,
} from "lucide-react";
import { fmtMoney } from "@/lib/pricing";

// Navigation groupée : moins d'entrées, regroupées par moment de la journée.
const GROUPS: { title: string | null; items: { href: string; label: string; icon: React.ElementType; badgeKey?: "relances" }[] }[] = [
  {
    title: null,
    items: [{ href: "/", label: "Vue d'ensemble", icon: LayoutDashboard }],
  },
  {
    title: "Vendre",
    items: [
      { href: "/matches", label: "Matchs", icon: Trophy },
      { href: "/players", label: "Joueurs", icon: Users },
      { href: "/orders", label: "Commandes", icon: ShoppingBag },
      { href: "/relances", label: "Relances", icon: MessageCircle, badgeKey: "relances" },
      { href: "/messages", label: "Messages", icon: Zap },
    ],
  },
  {
    title: "Produire",
    items: [
      { href: "/livraisons", label: "Livraisons", icon: PackageCheck },
      { href: "/trieurs", label: "Trieurs", icon: Scissors },
      { href: "/photographes", label: "Photographes", icon: Camera },
    ],
  },
  {
    title: "Piloter",
    items: [
      { href: "/objectif", label: "Objectif", icon: Target },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/todo", label: "To-do", icon: ListTodo },
    ],
  },
  {
    title: null,
    items: [{ href: "/settings", label: "Paramètres", icon: Settings }],
  },
];

export function Sidebar({ relancesCount = 0, monthRevenue = 0, goal = 12000, todayRevenue = 0, dailyGoal = 400 }: { relancesCount?: number; monthRevenue?: number; goal?: number; todayRevenue?: number; dailyGoal?: number }) {
  const GOAL = goal;
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2.5">
      {GROUPS.map((group, gi) => (
        <div key={gi} className={group.title ? "mt-2.5" : ""}>
          {group.title && (
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400/80">{group.title}</p>
          )}
          {group.items.map(({ href, label, icon: Icon, badgeKey }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition ${
                  active ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-100/70 hover:text-slate-800"
                }`}
              >
                <Icon size={15} className={active ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600"} />
                <span className="flex-1">{label}</span>
                {badgeKey === "relances" && relancesCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">{relancesCount}</span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const bottom = (
    <div className="space-y-3 px-4 pb-1">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-xs font-semibold text-white">FA</div>
        <div className="leading-tight">
          <p className="text-[13px] font-semibold text-slate-800">Fabrice Allard</p>
          <p className="text-[11px] text-slate-400">Admin</p>
        </div>
      </div>
      <Link href="/objectif" className="block rounded-xl border border-[var(--line)] bg-white p-3 transition hover:border-brand-300 hover:bg-brand-50/30">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium text-slate-500">Objectif du jour</p>
          <p className="text-[11px] font-semibold text-slate-500">{Math.round(Math.min(100, dailyGoal > 0 ? (todayRevenue / dailyGoal) * 100 : 0))}%</p>
        </div>
        <p className="mt-0.5 text-[13px] font-semibold text-slate-800">{fmtMoney(todayRevenue)} <span className="font-normal text-slate-400">/ {fmtMoney(dailyGoal)}</span></p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className={`h-full rounded-full ${todayRevenue >= dailyGoal ? "bg-emerald-500" : "bg-gradient-to-r from-amber-400 to-brand-500"}`} style={{ width: `${Math.min(100, dailyGoal > 0 ? (todayRevenue / dailyGoal) * 100 : 0)}%` }} />
        </div>

        <p className="mt-3 text-[11px] font-medium text-slate-500">Objectif mensuel</p>
        <p className="mt-0.5 text-[13px] font-semibold text-slate-800">{fmtMoney(monthRevenue)} <span className="font-normal text-slate-400">/ {fmtMoney(GOAL)}</span></p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-indigo-500" style={{ width: `${Math.min(100, (monthRevenue / GOAL) * 100)}%` }} />
        </div>
      </Link>
      <button className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-slate-400 hover:bg-slate-100/70 hover:text-slate-700">
        <LifeBuoy size={15} /> Besoin d'aide ?
      </button>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="flex items-center justify-between border-b border-[var(--line)] bg-white px-4 py-3 md:hidden">
        <Brand />
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><Menu size={20} /></button>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden w-[196px] shrink-0 flex-col gap-3 border-r border-[var(--line)] bg-[#fbfbfd] py-4 md:flex">
        <div className="px-5"><Brand /></div>
        {nav}
        {bottom}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-0 flex h-full w-[260px] flex-col gap-5 bg-[#fbfbfd] py-5 pop-shadow fade-up">
            <div className="flex items-center justify-between px-5">
              <Brand />
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-white"><X size={18} /></button>
            </div>
            {nav}
            {bottom}
          </div>
        </div>
      )}
    </>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden>
        <defs>
          <linearGradient id="anoble-mark" x1="2" y1="4" x2="30" y2="28" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8b5cf6" /><stop offset="0.5" stopColor="#6c63f4" /><stop offset="1" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <path d="M6 22c4-12 9-16 13-16 5 0 6 5 3 9-3 4-9 5-13 4 5 3 12 2 16-3" stroke="url(#anoble-mark)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
      <span className="text-[19px] font-bold lowercase tracking-tight text-slate-900">anoble</span>
    </div>
  );
}
