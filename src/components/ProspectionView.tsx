"use client";

import { useState, useMemo, useTransition } from "react";
import { Card } from "./ui";
import { addActivity, deleteActivity, addLead, deleteLead, toggleLeadConverted } from "@/lib/actions";
import { Send, Repeat, Inbox, ArrowUp, ArrowDown, Minus, AtSign, Mail, Trash2, Plus, Check } from "lucide-react";

export type ActivityRow = { id: string; type: string; insta: string | null; email: string | null; at: string };
export type LeadRow = { id: string; insta: string | null; email: string | null; source: string | null; converted: boolean; at: string };

type Gran = "day" | "week" | "year";
const GRAN_LABELS: Record<Gran, string> = { day: "Jour", week: "Semaine", year: "Année" };

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function startOfWeek(d: Date) { const x = startOfDay(d); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return x; }
function startOfMonth(d: Date) { const x = startOfDay(d); x.setDate(1); return x; }
function addDays(d: Date, n: number) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function addMonths(d: Date, n: number) { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; }

type Bucket = { start: Date; end: Date; label: string };

function buildBuckets(gran: Gran): Bucket[] {
  const now = new Date();
  const out: Bucket[] = [];
  if (gran === "day") {
    const t = startOfDay(now);
    for (let i = 13; i >= 0; i--) { const start = addDays(t, -i); out.push({ start, end: addDays(start, 1), label: String(start.getDate()) }); }
  } else if (gran === "week") {
    const t = startOfWeek(now);
    for (let i = 11; i >= 0; i--) { const start = addDays(t, -7 * i); out.push({ start, end: addDays(start, 7), label: `${start.getDate()}/${start.getMonth() + 1}` }); }
  } else {
    const t = startOfMonth(now);
    for (let i = 11; i >= 0; i--) { const start = addMonths(t, -i); out.push({ start, end: addMonths(start, 1), label: start.toLocaleDateString("fr-CA", { month: "short" }).replace(".", "") }); }
  }
  return out;
}

const SERIES = [
  { key: "outreach" as const, label: "Outreach", text: "text-brand-600", dot: "#6c63f4" },
  { key: "followup" as const, label: "Relances", text: "text-amber-600", dot: "#fbbf24" },
  { key: "leads" as const, label: "Leads entrants", text: "text-emerald-600", dot: "#10b981" },
];

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("fr-CA", { day: "numeric", month: "short" });
}

// A clickable identity chip: @insta (→ IG) or email (→ mailto).
function Identity({ insta, email }: { insta: string | null; email: string | null }) {
  if (insta) return <a href={`https://instagram.com/${insta}`} target="_blank" className="flex min-w-0 items-center gap-1 truncate font-medium text-brand-600 hover:underline"><AtSign size={12} className="shrink-0" /><span className="truncate">{insta}</span></a>;
  if (email) return <a href={`mailto:${email}`} className="flex min-w-0 items-center gap-1 truncate font-medium text-slate-600 hover:underline"><Mail size={12} className="shrink-0" /><span className="truncate">{email}</span></a>;
  return <span className="text-slate-400">—</span>;
}

export function ProspectionView({ activities, leads }: { activities: ActivityRow[]; leads: LeadRow[] }) {
  const [gran, setGran] = useState<Gran>("day");

  const buckets = useMemo(() => buildBuckets(gran), [gran]);
  const rows = useMemo(() => {
    const at = (s: string) => new Date(s).getTime();
    return buckets.map((b) => {
      const s = b.start.getTime(), e = b.end.getTime();
      let outreach = 0, followup = 0, ld = 0;
      for (const a of activities) { const t = at(a.at); if (t >= s && t < e) { if (a.type === "followup") followup++; else outreach++; } }
      for (const l of leads) { const t = at(l.at); if (t >= s && t < e) ld++; }
      return { label: b.label, outreach, followup, leads: ld, total: outreach + followup + ld };
    });
  }, [buckets, activities, leads]);

  const maxTotal = Math.max(1, ...rows.map((r) => r.total));
  const cur = rows[rows.length - 1];
  const prev = rows[rows.length - 2] ?? { outreach: 0, followup: 0, leads: 0 };
  const periodLabel = gran === "day" ? "Aujourd'hui" : gran === "week" ? "Cette semaine" : "Ce mois-ci";
  const prevLabel = gran === "day" ? "hier" : gran === "week" ? "sem. dernière" : "mois dernier";

  const totals = useMemo(() => {
    let o = 0, f = 0;
    for (const a of activities) { if (a.type === "followup") f++; else o++; }
    return { outreach: o, followup: f, leads: leads.length };
  }, [activities, leads]);
  const respRate = totals.outreach ? totals.leads / totals.outreach : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-1 w-fit">
        {(["day", "week", "year"] as Gran[]).map((g) => (
          <button key={g} onClick={() => setGran(g)}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition ${g === gran ? "bg-brand-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50"}`}>
            {GRAN_LABELS[g]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label={`Outreach · ${periodLabel}`} value={cur.outreach} prev={prev.outreach} prevLabel={prevLabel} icon={<Send size={18} />} accent="text-brand-600" />
        <KpiCard label={`Relances · ${periodLabel}`} value={cur.followup} prev={prev.followup} prevLabel={prevLabel} icon={<Repeat size={18} />} accent="text-amber-500" />
        <KpiCard label={`Leads entrants · ${periodLabel}`} value={cur.leads} prev={prev.leads} prevLabel={prevLabel} icon={<Inbox size={18} />} accent="text-emerald-500" />
      </div>

      {/* Add bar */}
      <AddBar />

      {/* Evolution chart */}
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-700">
            Évolution — {gran === "day" ? "14 derniers jours" : gran === "week" ? "12 dernières semaines" : "12 derniers mois"}
          </h3>
          <div className="flex items-center gap-3">
            {SERIES.map((s) => (
              <span key={s.key} className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.dot }} /> {s.label}
              </span>
            ))}
          </div>
        </div>
        {rows.every((r) => r.total === 0) ? (
          <p className="py-12 text-center text-sm text-slate-400">Aucune activité — ajoute quelqu'un ci-dessus ou depuis l'extension 📤</p>
        ) : (
          <div className="flex items-end gap-1.5" style={{ height: 210 }}>
            {rows.map((r, i) => (
              <div key={i} className="flex flex-1 flex-col items-center justify-end">
                <span className="mb-1 text-[10px] font-semibold text-slate-400">{r.total || ""}</span>
                <div className="flex w-full max-w-[28px] flex-col-reverse overflow-hidden rounded-t bg-slate-100"
                  style={{ height: r.total ? `${(r.total / maxTotal) * 170}px` : "3px" }}
                  title={`${r.outreach} outreach · ${r.followup} relances · ${r.leads} leads`}>
                  <div className="bg-brand-500" style={{ height: `${r.total ? (r.outreach / r.total) * 100 : 0}%` }} />
                  <div className="bg-amber-400" style={{ height: `${r.total ? (r.followup / r.total) * 100 : 0}%` }} />
                  <div className="bg-emerald-500" style={{ height: `${r.total ? (r.leads / r.total) * 100 : 0}%` }} />
                </div>
                <span className="mt-1.5 text-[10px] text-slate-400">{r.label}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Lists */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ActivityList activities={activities} />
        <LeadList leads={leads} />
      </div>

      {/* Totals + response rate */}
      <Card className="p-5">
        <h3 className="mb-4 text-sm font-semibold text-slate-700">Depuis le début</h3>
        <div className="grid grid-cols-3 gap-3">
          {SERIES.map((s) => (
            <div key={s.key} className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="text-2xl font-bold text-slate-900">{totals[s.key]}</p>
              <p className={`mt-0.5 text-[11px] font-semibold uppercase tracking-wide ${s.text}`}>{s.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3">
          <div>
            <p className="text-[13px] font-medium text-slate-600">Taux de réponse</p>
            <p className="text-[11px] text-slate-400">Leads entrants ÷ outreach envoyés</p>
          </div>
          <p className="text-2xl font-bold text-emerald-600">{(respRate * 100).toFixed(0)}%</p>
        </div>
      </Card>
    </div>
  );
}

// ─── Add bar (identity required) ──────────────────────────────────────────

function looksLikeEmail(v: string) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()); }

function AddBar() {
  const [pending, start] = useTransition();
  const [id, setId] = useState("");
  const [source, setSource] = useState("");
  const [err, setErr] = useState(false);

  function identity() {
    const v = id.trim();
    if (!v) return null;
    return looksLikeEmail(v) ? { insta: null, email: v } : { insta: v, email: null };
  }

  function act(kind: "outreach" | "followup") {
    const who = identity();
    if (!who) { setErr(true); return; }
    setErr(false);
    start(async () => { await addActivity({ type: kind, ...who }); setId(""); setSource(""); });
  }
  function lead() {
    const who = identity();
    if (!who) { setErr(true); return; }
    setErr(false);
    start(async () => { await addLead({ ...who, source: source || null }); setId(""); setSource(""); });
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[200px] flex-1">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">C'est qui ? <span className="text-rose-400">*</span> (obligatoire)</span>
          <input value={id} onChange={(e) => { setId(e.target.value); setErr(false); }} placeholder="@instagram ou email@…"
            className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 ${err ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100" : "border-slate-200 focus:border-brand-400 focus:ring-brand-100"}`} />
        </label>
        <label className="min-w-[160px] flex-1">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Source (si lead entrant)</span>
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="story d'un coéquipier, autre match…"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        </label>
        <div className="flex gap-2">
          <button onClick={() => act("outreach")} disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-50"><Send size={14} /> Outreach</button>
          <button onClick={() => act("followup")} disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700 transition hover:bg-amber-100 disabled:opacity-50"><Repeat size={14} /> Relance</button>
          <button onClick={lead} disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"><Inbox size={14} /> Lead</button>
        </div>
      </div>
      {err && <p className="mt-2 text-xs font-medium text-rose-500">Dis c'est qui d'abord — un @Instagram ou un email.</p>}
    </Card>
  );
}

// ─── Activity list (outreach + relances) ──────────────────────────────────

function ActivityList({ activities }: { activities: ActivityRow[] }) {
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState<"all" | "outreach" | "followup">("all");
  const list = useMemo(() => activities.filter((a) => filter === "all" || a.type === filter), [activities, filter]);
  const shown = list.slice(0, 60);

  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-700">Prospection <span className="text-slate-400">({activities.length})</span></h3>
        <div className="flex gap-0.5 rounded-lg border border-slate-200 p-0.5">
          {(["all", "outreach", "followup"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${f === filter ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-50"}`}>
              {f === "all" ? "Tout" : f === "outreach" ? "Outreach" : "Relances"}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">Personne encore.</p>
      ) : (
        <div className="max-h-[360px] space-y-1 overflow-y-auto">
          {shown.map((a) => (
            <div key={a.id} className="flex items-center gap-2.5 rounded-lg border border-slate-100 px-2.5 py-2 text-sm hover:bg-slate-50/60">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${a.type === "followup" ? "bg-amber-100 text-amber-600" : "bg-brand-50 text-brand-600"}`}>
                {a.type === "followup" ? <Repeat size={13} /> : <Send size={13} />}
              </span>
              <div className="min-w-0 flex-1"><Identity insta={a.insta} email={a.email} /></div>
              <span className="shrink-0 text-[11px] text-slate-400">{fmtDate(a.at)}</span>
              <button onClick={() => start(() => deleteActivity(a.id) as never)} disabled={pending}
                className="shrink-0 rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ─── Lead list ────────────────────────────────────────────────────────────

function LeadList({ leads }: { leads: LeadRow[] }) {
  const [pending, start] = useTransition();
  const shown = leads.slice(0, 60);

  return (
    <Card className="p-5">
      <h3 className="mb-3 text-sm font-semibold text-slate-700">Leads entrants <span className="text-slate-400">({leads.length})</span></h3>
      {shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">Aucun lead entrant encore.</p>
      ) : (
        <div className="max-h-[360px] space-y-1 overflow-y-auto">
          {shown.map((l) => (
            <div key={l.id} className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-sm ${l.converted ? "border-emerald-200 bg-emerald-50/50" : "border-slate-100 hover:bg-slate-50/60"}`}>
              <button onClick={() => start(() => toggleLeadConverted(l.id, !l.converted) as never)} disabled={pending}
                title={l.converted ? "Marqué converti" : "Marquer converti"}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${l.converted ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 hover:border-emerald-400"}`}>
                {l.converted && <Check size={12} />}
              </button>
              <div className="min-w-0 flex-1">
                <Identity insta={l.insta} email={l.email} />
                {l.source && <p className="truncate text-[11px] text-slate-400">{l.source}</p>}
              </div>
              <span className="shrink-0 text-[11px] text-slate-400">{fmtDate(l.at)}</span>
              <button onClick={() => start(() => deleteLead(l.id) as never)} disabled={pending}
                className="shrink-0 rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ─── KPI card ─────────────────────────────────────────────────────────────

function KpiCard({ label, value, prev, prevLabel, icon, accent }: { label: string; value: number; prev: number; prevLabel: string; icon: React.ReactNode; accent: string }) {
  const diff = value - prev;
  const Arrow = diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : Minus;
  const tone = diff > 0 ? "text-emerald-600" : diff < 0 ? "text-rose-500" : "text-slate-400";
  return (
    <div className="card soft-shadow p-4 fade-up">
      <div className="flex items-start justify-between">
        <p className="text-[13px] font-medium text-slate-500">{label}</p>
        <span className={accent}>{icon}</span>
      </div>
      <p className="mt-2 text-[30px] font-semibold leading-none tracking-tight text-slate-900">{value}</p>
      <p className={`mt-1.5 flex items-center gap-1 text-xs font-medium ${tone}`}>
        <Arrow size={13} /> {diff === 0 ? "égal à" : `${diff > 0 ? "+" : ""}${diff} vs`} {prevLabel}
      </p>
    </div>
  );
}
