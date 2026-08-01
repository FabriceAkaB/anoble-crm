"use client";

import { useState, useRef, useEffect, useTransition } from "react";
import { StatusDef, TONE_DOT, defOf } from "@/lib/constants";
import { ChevronDown, Check } from "lucide-react";

export function StatusSelect({
  list,
  value,
  onChange,
  size = "sm",
}: {
  list: StatusDef[];
  value: string;
  onChange: (v: string) => Promise<void> | void;
  size?: "sm" | "md";
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const cur = defOf(list, value);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const pad = size === "md" ? "px-3 py-1.5 text-sm" : "px-2.5 py-1 text-xs";

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={pending}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 transition hover:bg-slate-50 ${pad} ${pending ? "opacity-60" : ""}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[cur.tone]}`} />
        {cur.label}
        <ChevronDown size={13} className="text-slate-400" />
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 pop-shadow fade-up">
          {list.map((s) => (
            <button
              key={s.value}
              onClick={() => {
                setOpen(false);
                if (s.value !== value) start(() => onChange(s.value) as never);
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[s.tone]}`} />
              <span className="flex-1">{s.label}</span>
              {s.value === value && <Check size={14} className="text-brand-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
