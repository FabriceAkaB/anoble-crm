"use client";

import { useState } from "react";
import { GoalPlanner } from "./GoalPlanner";
import { MatchForecast } from "./MatchForecast";
import { SlidersHorizontal, Clapperboard } from "lucide-react";

type Props = {
  initialGoal: number; initialDailyGoal: number; todayRevenue: number; monthRevenue: number;
  daysInMonth: number; dayOfMonth: number; firstWeekday: number; monthLabel: string; dailyRevenue: number[];
};

export function GoalPlannerBeta(p: Props) {
  const [mode, setMode] = useState<"simple" | "matchs">("matchs");

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Sélecteur de mode */}
      <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
        <button onClick={() => setMode("simple")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${mode === "simple" ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-50"}`}>
          <SlidersHorizontal size={15} /> Simple
        </button>
        <button onClick={() => setMode("matchs")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${mode === "matchs" ? "bg-brand-600 text-white" : "text-slate-500 hover:bg-slate-50"}`}>
          <Clapperboard size={15} /> Par matchs
        </button>
      </div>

      {mode === "simple" ? (
        <GoalPlanner {...p} />
      ) : (
        <MatchForecast
          goal={p.initialGoal}
          monthRevenue={p.monthRevenue}
          daysInMonth={p.daysInMonth}
          dayOfMonth={p.dayOfMonth}
          firstWeekday={p.firstWeekday}
          monthLabel={p.monthLabel}
          dailyRevenue={p.dailyRevenue}
        />
      )}
    </div>
  );
}
