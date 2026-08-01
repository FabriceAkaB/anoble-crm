"use client";

import { useState, useMemo, useTransition } from "react";
import { addTask, toggleTask, deleteTask } from "@/lib/actions";
import { Plus, Check, Trash2, Flag } from "lucide-react";

export type TaskLite = { id: string; title: string; done: boolean; priority: string; dueDate: string | null };

const PRIOS = [
  { value: "high", label: "Haute", rank: 3, tint: "bg-rose-50 text-rose-600 ring-rose-200", dot: "text-rose-500" },
  { value: "medium", label: "Moyenne", rank: 2, tint: "bg-amber-50 text-amber-600 ring-amber-200", dot: "text-amber-500" },
  { value: "low", label: "Basse", rank: 1, tint: "bg-slate-100 text-slate-500 ring-slate-200", dot: "text-slate-400" },
];
const prioOf = (v: string) => PRIOS.find((p) => p.value === v) || PRIOS[1];

const _today = new Date(); _today.setHours(0, 0, 0, 0);
function dueBadge(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso); d.setHours(0, 0, 0, 0);
  const diff = Math.round((d.getTime() - _today.getTime()) / 86400000);
  if (diff < 0) return { label: "En retard", tone: "text-rose-600 bg-rose-50 ring-rose-200" };
  if (diff === 0) return { label: "Aujourd'hui", tone: "text-brand-700 bg-brand-50 ring-brand-200" };
  if (diff === 1) return { label: "Demain", tone: "text-amber-700 bg-amber-50 ring-amber-200" };
  return { label: d.toLocaleDateString("fr-CA", { day: "numeric", month: "short" }), tone: "text-slate-500 bg-slate-100 ring-slate-200" };
}

export function TodoView({ tasks }: { tasks: TaskLite[] }) {
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [dueDate, setDueDate] = useState("");

  const open = useMemo(() =>
    tasks.filter((t) => !t.done).sort((a, b) => {
      const pr = prioOf(b.priority).rank - prioOf(a.priority).rank;
      if (pr !== 0) return pr;
      const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      return da - db;
    }), [tasks]);
  const done = useMemo(() => tasks.filter((t) => t.done), [tasks]);

  function add() {
    if (!title.trim()) return;
    start(async () => {
      await addTask({ title, priority, dueDate: dueDate || null });
      setTitle(""); setDueDate(""); setPriority("medium");
    });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Barre d'ajout */}
      <div className="card soft-shadow p-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[200px] flex-1">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">Nouvelle tâche</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }}
              placeholder="ex. Relancer les parents Revo, commander backup batterie…"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
          </label>
          <label className="w-32">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">Priorité</span>
            <select value={priority} onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-brand-400">
              {PRIOS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </label>
          <label className="w-36">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">Échéance (option.)</span>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm outline-none focus:border-brand-400" />
          </label>
          <button onClick={add} disabled={pending || !title.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50">
            <Plus size={15} /> Ajouter
          </button>
        </div>
      </div>

      {/* À faire */}
      <div>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-500">
          À faire <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{open.length}</span>
        </h2>
        <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden">
          {open.length === 0 && <p className="py-10 text-center text-sm text-slate-400">Rien à faire — ajoute une tâche 👆</p>}
          {open.map((t) => <Row key={t.id} t={t} pending={pending} start={start} />)}
        </div>
      </div>

      {/* Terminées */}
      {done.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-400">
            Terminées <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{done.length}</span>
          </h2>
          <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden opacity-70">
            {done.map((t) => <Row key={t.id} t={t} pending={pending} start={start} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ t, pending, start }: { t: TaskLite; pending: boolean; start: (cb: () => void) => void }) {
  const prio = prioOf(t.priority);
  const badge = dueBadge(t.dueDate);
  return (
    <div className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50/60">
      <button onClick={() => start(() => toggleTask(t.id, !t.done) as never)} disabled={pending}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${t.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 bg-white hover:border-brand-400"}`}>
        {t.done && <Check size={13} />}
      </button>

      {!t.done && <Flag size={13} className={`shrink-0 ${prio.dot}`} fill="currentColor" />}

      <span className={`min-w-0 flex-1 truncate text-sm ${t.done ? "text-slate-400 line-through" : "font-medium text-slate-800"}`}>{t.title}</span>

      {!t.done && <span className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset sm:inline ${prio.tint}`}>{prio.label}</span>}
      {badge && !t.done && <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${badge.tone}`}>{badge.label}</span>}

      <button onClick={() => start(() => deleteTask(t.id) as never)} disabled={pending}
        className="shrink-0 rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={14} /></button>
    </div>
  );
}
