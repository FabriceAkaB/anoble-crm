"use client";

import { useTransition } from "react";
import { MATCH_STATUSES } from "@/lib/constants";
import { setMatchStatus } from "@/lib/actions";
import { Check } from "lucide-react";

export function MatchPipeline({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const current = Math.max(0, MATCH_STATUSES.findIndex((s) => s.value === status));

  return (
    <div className="flex items-start overflow-x-auto pb-1 no-scrollbar">
      {MATCH_STATUSES.map((s, i) => {
        const done = i < current;
        const isCurrent = i === current;
        return (
          <div key={s.value} className="flex min-w-[92px] flex-1 flex-col items-center">
            <div className="flex w-full items-center">
              <span className={`h-0.5 flex-1 ${i === 0 ? "opacity-0" : done || isCurrent ? "bg-brand-400" : "bg-slate-200"}`} />
              <button
                onClick={() => start(() => setMatchStatus(id, s.value) as never)}
                disabled={pending}
                title={`Marquer: ${s.label}`}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition ${
                  done ? "border-brand-500 bg-brand-500 text-white"
                  : isCurrent ? "border-amber-400 bg-amber-400 text-white ring-4 ring-amber-100"
                  : "border-slate-200 bg-white text-slate-300 hover:border-brand-300"
                }`}
              >
                {done ? <Check size={15} /> : i + 1}
              </button>
              <span className={`h-0.5 flex-1 ${i === MATCH_STATUSES.length - 1 ? "opacity-0" : done ? "bg-brand-400" : "bg-slate-200"}`} />
            </div>
            <p className={`mt-2 text-center text-[11.5px] font-medium leading-tight ${isCurrent ? "text-slate-800" : done ? "text-slate-600" : "text-slate-400"}`}>{s.label}</p>
            <p className={`text-[10.5px] ${isCurrent ? "font-medium text-amber-600" : "text-slate-400"}`}>
              {done ? "Fait" : isCurrent ? "En cours" : "En attente"}
            </p>
          </div>
        );
      })}
    </div>
  );
}
