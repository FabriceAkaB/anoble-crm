"use client";

import { useState, useMemo, useTransition, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { MATCH_STATUSES, defOf, TONE_DOT } from "@/lib/constants";
import { fmtMoney, fmtPct } from "@/lib/pricing";
import { ProgressBar } from "./ui";
import { deleteMatch, bulkSetMatchStatus, bulkDeleteMatches } from "@/lib/actions";
import { Search, Calendar, Trash2, Check, ChevronDown, X } from "lucide-react";

export type MatchRow = {
  id: string; name: string; team: string | null; competition: string | null; date: string | null;
  status: string; prospects: number; paid: number; interested: number;
  collected: number; potential: number; conversion: number;
};

export function MatchesView({ rows }: { rows: MatchRow[] }) {
  const [q, setQ] = useState("");
  // default view = matchs en vente
  const [status, setStatus] = useState<string>("Sales Active");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();
  const router = useRouter();

  const filtered = useMemo(() => rows.filter((r) => {
    if (status !== "all" && r.status !== status) return false;
    if (q && !`${r.name} ${r.team ?? ""} ${r.competition ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [rows, q, status]);

  const selCount = selected.size;
  const allOnPage = filtered.length > 0 && filtered.every((r) => selected.has(r.id));

  function toggle(id: string) {
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleAll() {
    setSelected((s) => {
      const n = new Set(s);
      if (allOnPage) filtered.forEach((r) => n.delete(r.id));
      else filtered.forEach((r) => n.add(r.id));
      return n;
    });
  }
  function clearSel() { setSelected(new Set()); }

  function bulkStatus(st: string) { const ids = [...selected]; start(() => bulkSetMatchStatus(ids, st)); clearSel(); }
  function bulkDelete() {
    const ids = [...selected];
    if (confirm(`Supprimer ${ids.length} match(s) et tous leurs joueurs ? Action irréversible.`)) { start(() => bulkDeleteMatches(ids)); clearSel(); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un match, équipe…"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <FilterChip active={status === "all"} onClick={() => setStatus("all")}>Tous</FilterChip>
          {MATCH_STATUSES.map((s) => (
            <FilterChip key={s.value} active={status === s.value} onClick={() => setStatus(s.value)} dot={s.tone}>{s.label}</FilterChip>
          ))}
        </div>
      </div>

      {/* Bulk action bar */}
      {selCount > 0 && (
        <div className="relative z-40 flex flex-wrap items-center gap-2 rounded-xl border border-brand-200 bg-brand-50/60 px-3 py-2 fade-up">
          <span className="text-sm font-semibold text-brand-700">{selCount} sélectionné{selCount > 1 ? "s" : ""}</span>
          <div className="ml-1 flex flex-wrap items-center gap-1.5">
            <StatusMenu onPick={bulkStatus} />
            <button onClick={() => bulkStatus("Completed")} disabled={pending}
              className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50">Clôturer la vente</button>
            <button onClick={bulkDelete} disabled={pending}
              className="flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"><Trash2 size={13} /> Supprimer</button>
          </div>
          <button onClick={clearSel} className="ml-auto flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700"><X size={13} /> Désélectionner</button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-white soft-shadow">
        <div className="hidden grid-cols-[auto_1.6fr_1fr_1fr_1.4fr_0.8fr] items-center gap-4 border-b border-[var(--line)] py-2.5 pl-3 pr-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:grid">
          <Box checked={allOnPage} onClick={toggleAll} />
          <span>Match</span><span>Statut</span><span>Date</span><span>Encaissé / potentiel</span><span className="text-right">Conv.</span>
        </div>
        {filtered.length === 0 && <p className="py-10 text-center text-sm text-slate-400">Aucun match {status !== "all" ? "dans ce statut" : ""}</p>}
        {filtered.map((r) => {
          const d = defOf(MATCH_STATUSES, r.status);
          const sel = selected.has(r.id);
          return (
            <div
              key={r.id}
              onClick={() => router.push(`/matches/${r.id}`)}
              className={`group relative grid cursor-pointer grid-cols-2 gap-2 border-b border-[var(--line)] py-3 pl-12 pr-4 transition last:border-0 hover:bg-slate-50 md:grid-cols-[auto_1.6fr_1fr_1fr_1.4fr_0.8fr] md:items-center md:gap-4 md:pl-3 ${sel ? "bg-brand-50/50" : ""}`}
            >
              <div className="absolute left-3 top-3 md:static" onClick={(e) => e.stopPropagation()}>
                <Box checked={sel} onClick={() => toggle(r.id)} />
              </div>
              <button onClick={(e) => { e.stopPropagation(); if (confirm(`Supprimer le match « ${r.name} » et tous ses joueurs ?`)) start(() => deleteMatch(r.id)); }}
                disabled={pending} title="Supprimer le match"
                className="absolute right-2 top-2 z-10 rounded-md p-1.5 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 group-hover:opacity-100">
                <Trash2 size={14} />
              </button>
              <div className="col-span-2 md:col-span-1">
                <p className="font-medium text-slate-800">{r.name}</p>
                <p className="text-xs text-slate-400">{r.team ?? "—"}{r.competition ? ` · ${r.competition}` : ""} · {r.prospects} joueurs</p>
              </div>
              <div><span className="inline-flex items-center gap-1.5 text-sm text-slate-600"><span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[d.tone]}`} />{d.label}</span></div>
              <div className="flex items-center gap-1.5 text-sm text-slate-500">
                <Calendar size={13} className="text-slate-300" />
                {r.date ? new Date(r.date).toLocaleDateString("fr-CA", { day: "numeric", month: "short" }) : "—"}
              </div>
              <div>
                <div className="flex items-baseline gap-1 text-sm">
                  <span className="font-semibold text-emerald-600">{fmtMoney(r.collected)}</span>
                  <span className="text-xs text-slate-400">/ {fmtMoney(r.potential)}</span>
                </div>
                <div className="mt-1 max-w-[180px]"><ProgressBar value={r.potential ? r.collected / r.potential : 0} /></div>
              </div>
              <div className="text-right text-sm font-medium text-slate-600">{fmtPct(r.conversion)}<span className="block text-xs font-normal text-slate-400">{r.paid} payés</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Box({ checked, onClick }: { checked: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border transition ${checked ? "border-brand-500 bg-brand-500 text-white" : "border-slate-300 bg-white hover:border-brand-400"}`}>
      {checked && <Check size={12} />}
    </button>
  );
}

function StatusMenu({ onPick }: { onPick: (s: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDoc(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
        Changer le statut <ChevronDown size={13} className="text-slate-400" />
      </button>
      {open && (
        <div className="absolute left-0 z-30 mt-1 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 pop-shadow fade-up">
          {MATCH_STATUSES.map((s) => (
            <button key={s.value} onClick={() => { setOpen(false); onPick(s.value); }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50">
              <span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[s.tone]}`} />{s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterChip({ active, onClick, children, dot }: { active: boolean; onClick: () => void; children: React.ReactNode; dot?: keyof typeof TONE_DOT }) {
  return (
    <button onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${active ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>
      {dot && !active && <span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[dot]}`} />}
      {children}
    </button>
  );
}
