"use client";

import { useState } from "react";
import { Sparkline } from "./Sparkline";
import { fmtMoney } from "@/lib/pricing";
import type { RevPeriod } from "@/lib/queries";
import { DollarSign } from "lucide-react";

type Period = "today" | "week" | "month" | "year";

const META: Record<Period, { label: string; deltaLabel: string }> = {
  today: { label: "Aujourd'hui", deltaLabel: "vs hier" },
  week: { label: "Semaine", deltaLabel: "vs sem. dernière" },
  month: { label: "Mois", deltaLabel: "vs mois dernier" },
  year: { label: "Année", deltaLabel: "vs an dernier" },
};

export function RevenueKpi({
  revenue, series, weekSeries, yearSeries,
}: {
  revenue: Record<Period, RevPeriod>;
  series: number[]; weekSeries: number[]; yearSeries: number[];
}) {
  const [period, setPeriod] = useState<Period>("today");
  const cur = revenue[period];
  const spark = period === "year" ? yearSeries : period === "month" ? series : weekSeries;

  return (
    <div className="card soft-shadow flex flex-col p-4 sm:col-span-2 xl:col-span-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><DollarSign size={17} /></span>
        <p className="text-[12.5px] font-medium text-slate-500">Argent généré</p>
        <div className="ml-auto flex rounded-lg bg-slate-100 p-0.5">
          {(Object.keys(META) as Period[]).map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${period === p ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
              {META[p].label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-3 text-[26px] font-bold tracking-tight text-slate-900">{fmtMoney(cur.value)}</p>
      <div className="mt-0.5 text-[11.5px]">
        {cur.delta != null ? (
          <span className={cur.delta >= 0 ? "font-medium text-emerald-600" : "font-medium text-rose-500"}>
            {cur.delta >= 0 ? "+" : ""}{(cur.delta * 100).toFixed(0)}% <span className="font-normal text-slate-400">{META[period].deltaLabel}</span>
          </span>
        ) : (
          <span className="text-slate-400">{cur.count} commande{cur.count > 1 ? "s" : ""} {META[period].label.toLowerCase()}</span>
        )}
        {cur.delta != null && <span className="text-slate-400"> · {cur.count} commande{cur.count > 1 ? "s" : ""}</span>}
      </div>

      <div className="mt-auto pt-3">{spark.length >= 2 ? <Sparkline data={spark} color="#6c63f4" /> : <div className="h-9" />}</div>
    </div>
  );
}
