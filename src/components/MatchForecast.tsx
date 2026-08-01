"use client";

import { useState, useMemo } from "react";
import { fmtMoney } from "@/lib/pricing";
import { Clapperboard, Plus, Trash2, Coins, Target, TrendingUp, RotateCcw } from "lucide-react";

type M = { id: string; date: string; name: string; potential: number };
type A = { id: string; date: string; matchId: string; amount: number };

const DAY_NAMES = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const m0 = (n: number) => Math.round(n).toLocaleString("fr-CA") + " $";
const uid = () => Math.random().toString(36).slice(2, 9);

const COLORS = [
  { dot: "bg-brand-500", pill: "bg-brand-50 text-brand-700 ring-brand-200", bar: "bg-brand-500" },
  { dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200", bar: "bg-emerald-500" },
  { dot: "bg-amber-500", pill: "bg-amber-50 text-amber-700 ring-amber-200", bar: "bg-amber-500" },
  { dot: "bg-pink-500", pill: "bg-pink-50 text-pink-700 ring-pink-200", bar: "bg-pink-500" },
  { dot: "bg-sky-500", pill: "bg-sky-50 text-sky-700 ring-sky-200", bar: "bg-sky-500" },
  { dot: "bg-violet-500", pill: "bg-violet-50 text-violet-700 ring-violet-200", bar: "bg-violet-500" },
];

export function MatchForecast({
  goal, monthRevenue, daysInMonth, dayOfMonth, firstWeekday, monthLabel, dailyRevenue,
}: {
  goal: number; monthRevenue: number; daysInMonth: number; dayOfMonth: number; firstWeekday: number; monthLabel: string; dailyRevenue: number[];
}) {
  const base = useMemo(() => new Date(), []);
  const YEAR = base.getFullYear();
  const MONTH = base.getMonth();
  const pad = (n: number) => String(n).padStart(2, "0");
  const dayStr = (d: number) => `${YEAR}-${pad(MONTH + 1)}-${pad(d)}`;
  const todayStr = dayStr(dayOfMonth);
  const minDate = dayStr(1);
  const maxDate = dayStr(daysInMonth);

  const [matches, setMatches] = useState<M[]>([]);
  const [allocs, setAllocs] = useState<A[]>([]);

  // form: nouveau match
  const [mDate, setMDate] = useState(todayStr);
  const [mName, setMName] = useState("");
  const [mPot, setMPot] = useState("");
  // form: nouvelle allocation
  const [aDate, setADate] = useState(todayStr);
  const [aAmount, setAAmount] = useState("");
  const [aMatch, setAMatch] = useState("");

  const colorOf = (id: string) => COLORS[Math.max(0, matches.findIndex((m) => m.id === id)) % COLORS.length];
  const matchById = useMemo(() => Object.fromEntries(matches.map((m) => [m.id, m])), [matches]);

  // par match : réparti / reste
  const perMatch = useMemo(() => matches.map((m) => {
    const allocated = allocs.filter((a) => a.matchId === m.id).reduce((s, a) => s + a.amount, 0);
    return { ...m, allocated, reste: m.potential - allocated };
  }), [matches, allocs]);

  const allocByDay = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of allocs) map[a.date] = (map[a.date] ?? 0) + a.amount;
    return map;
  }, [allocs]);
  const matchesByDay = useMemo(() => {
    const map: Record<string, M[]> = {};
    for (const m of matches) (map[m.date] ??= []).push(m);
    return map;
  }, [matches]);

  // projection
  const realBeforeToday = dailyRevenue.slice(0, Math.max(0, dayOfMonth - 1)).reduce((s, x) => s + x, 0);
  const todayActual = dailyRevenue[dayOfMonth - 1] || 0;
  const todayAlloc = allocByDay[todayStr] ?? 0;
  const futureAlloc = allocs.filter((a) => a.date > todayStr).reduce((s, a) => s + a.amount, 0);
  const totalAlloc = allocs.reduce((s, a) => s + a.amount, 0);
  const totalPotential = matches.reduce((s, m) => s + m.potential, 0);
  const projected = realBeforeToday + Math.max(todayActual, todayAlloc) + futureAlloc;
  const projPct = goal > 0 ? Math.min(100, (projected / goal) * 100) : 0;
  const reached = projected >= goal - 0.01;

  function addMatch() {
    const pot = Number(mPot);
    if (!mName.trim() || !Number.isFinite(pot) || pot <= 0) return;
    const id = uid();
    setMatches((ms) => [...ms, { id, date: mDate, name: mName.trim(), potential: Math.round(pot) }]);
    if (!aMatch) setAMatch(id);
    setMName(""); setMPot("");
  }
  function addAlloc() {
    const amt = Number(aAmount);
    const mid = aMatch || matches[0]?.id;
    if (!mid || !Number.isFinite(amt) || amt <= 0) return;
    setAllocs((as) => [...as, { id: uid(), date: aDate, matchId: mid, amount: Math.round(amt) }]);
    setAAmount("");
  }

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const dateLabel = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("fr-CA", { day: "numeric", month: "short" });

  return (
    <div className="space-y-5">
      {/* Résumé projeté */}
      <div className={`card soft-shadow p-5 text-center ${reached ? "bg-emerald-50/60" : ""}`}>
        <p className="flex items-center justify-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500"><Target size={15} className="text-brand-500" /> Projeté ce mois (selon tes matchs)</p>
        <p className={`mt-2 text-[40px] font-bold leading-none tracking-tight ${reached ? "text-emerald-700" : "text-slate-900"}`}>{m0(projected)} <span className="text-lg font-normal text-slate-400">/ {m0(goal)}</span></p>
        <div className="mx-auto mt-4 max-w-md">
          <div className="mb-1 flex justify-between text-xs text-slate-400"><span>{m0(monthRevenue)} réel</span><span>{Math.round(projPct)}%</span><span>{m0(goal)}</span></div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${reached ? "bg-emerald-500" : "bg-gradient-to-r from-brand-500 to-indigo-500"}`} style={{ width: `${projPct}%` }} />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <Mini label="Réel encaissé" value={m0(monthRevenue)} />
          <Mini label="Potentiel des matchs" value={m0(totalPotential)} tone="brand" />
          <Mini label="Réparti (planifié)" value={m0(totalAlloc)} tone={totalAlloc > totalPotential && totalPotential > 0 ? "rose" : "slate"} />
        </div>
      </div>

      {/* 1. Matchs planifiés */}
      <div className="card soft-shadow p-4">
        <h2 className="mb-1 flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500"><Clapperboard size={15} className="text-brand-500" /> Tes matchs / shoots</h2>
        <p className="mb-3 text-xs text-slate-400">Ajoute chaque match avec l&apos;argent potentiel que tu peux en tirer (plusieurs par jour possible).</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="w-36"><span className="mb-1 block text-[11px] font-medium text-slate-500">Date</span>
            <input type="date" value={mDate} min={minDate} max={maxDate} onChange={(e) => setMDate(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm outline-none focus:border-brand-400" /></label>
          <label className="min-w-[140px] flex-1"><span className="mb-1 block text-[11px] font-medium text-slate-500">Nom du match</span>
            <input value={mName} onChange={(e) => setMName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addMatch(); }} placeholder="ex. Revo U15" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400" /></label>
          <label className="w-28"><span className="mb-1 block text-[11px] font-medium text-slate-500">Potentiel $</span>
            <input type="number" min={0} value={mPot} onChange={(e) => setMPot(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addMatch(); }} placeholder="500" className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-brand-400" /></label>
          <button onClick={addMatch} disabled={!mName.trim() || !(Number(mPot) > 0)} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"><Plus size={15} /> Match</button>
        </div>

        {perMatch.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {perMatch.map((m) => {
              const c = colorOf(m.id);
              const pct = m.potential > 0 ? Math.min(100, (m.allocated / m.potential) * 100) : 0;
              return (
                <div key={m.id} className="flex items-center gap-3 rounded-lg border border-slate-100 px-3 py-2">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${c.dot}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-800">{m.name}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{dateLabel(m.date)}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${c.bar}`} style={{ width: `${pct}%` }} /></div>
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    <div className="font-semibold text-slate-700">{m0(m.allocated)} <span className="font-normal text-slate-400">/ {m0(m.potential)}</span></div>
                    <div className={m.reste < 0 ? "text-rose-500" : "text-slate-400"}>{m.reste < 0 ? `dépassé ${m0(-m.reste)}` : `reste ${m0(m.reste)}`}</div>
                  </div>
                  <button onClick={() => { setMatches((ms) => ms.filter((x) => x.id !== m.id)); setAllocs((as) => as.filter((a) => a.matchId !== m.id)); }} className="shrink-0 rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={14} /></button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Répartition */}
      <div className="card soft-shadow p-4">
        <h2 className="mb-1 flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500"><Coins size={15} className="text-amber-500" /> Répartis le potentiel jour par jour</h2>
        <p className="mb-3 text-xs text-slate-400">« Ce jour-là je vais faire X $ » — et dis de quel match vient cet argent.</p>
        {matches.length === 0 ? (
          <p className="rounded-lg bg-slate-50 py-4 text-center text-sm text-slate-400">Ajoute d&apos;abord un match ci-dessus 👆</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <label className="w-36"><span className="mb-1 block text-[11px] font-medium text-slate-500">Jour</span>
                <input type="date" value={aDate} min={minDate} max={maxDate} onChange={(e) => setADate(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm outline-none focus:border-brand-400" /></label>
              <label className="w-28"><span className="mb-1 block text-[11px] font-medium text-slate-500">Montant $</span>
                <input type="number" min={0} value={aAmount} onChange={(e) => setAAmount(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addAlloc(); }} placeholder="300" className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-brand-400" /></label>
              <label className="min-w-[140px] flex-1"><span className="mb-1 block text-[11px] font-medium text-slate-500">Vient du match</span>
                <select value={aMatch || matches[0]?.id} onChange={(e) => setAMatch(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-brand-400">
                  {matches.map((m) => <option key={m.id} value={m.id}>{m.name} ({dateLabel(m.date)})</option>)}
                </select></label>
              <button onClick={addAlloc} disabled={!(Number(aAmount) > 0)} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-white transition hover:bg-amber-600 disabled:opacity-50"><Plus size={15} /> Répartir</button>
            </div>

            {allocs.length > 0 && (
              <div className="mt-3 divide-y divide-[var(--line)] overflow-hidden rounded-lg border border-[var(--line)]">
                {[...allocs].sort((a, b) => a.date.localeCompare(b.date)).map((a) => {
                  const m = matchById[a.matchId]; const c = colorOf(a.matchId);
                  return (
                    <div key={a.id} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50/60">
                      <span className="w-16 shrink-0 text-xs text-slate-400">{dateLabel(a.date)}{a.date === todayStr ? " · auj." : ""}</span>
                      <span className="w-16 shrink-0 font-semibold text-slate-800">{m0(a.amount)}</span>
                      <span className={`inline-flex min-w-0 flex-1 items-center gap-1.5 truncate rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${c.pill}`}><span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />{m?.name || "?"}</span>
                      <button onClick={() => setAllocs((as) => as.filter((x) => x.id !== a.id))} className="shrink-0 rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={13} /></button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Calendrier visuel */}
      <div className="card soft-shadow p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500">Calendrier — {monthLabel}</h2>
          {(matches.length > 0 || allocs.length > 0) && (
            <button onClick={() => { setMatches([]); setAllocs([]); }} className="flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-700"><RotateCcw size={13} /> Réinitialiser</button>
          )}
        </div>
        <div className="mb-1 grid grid-cols-7 text-center">{DAY_NAMES.map((d) => <div key={d} className="pb-1 text-[11px] font-medium text-slate-400">{d}</div>)}</div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((d, i) => {
            if (d == null) return <div key={i} />;
            const iso = dayStr(d);
            const today = d === dayOfMonth;
            const past = d < dayOfMonth;
            const dayMatches = matchesByDay[iso] ?? [];
            const alloc = allocByDay[iso] ?? 0;
            const real = dailyRevenue[d - 1] || 0;
            return (
              <div key={i} className={`flex min-h-[64px] flex-col rounded-lg border p-1.5 ${today ? "border-brand-400 bg-brand-50/40" : dayMatches.length ? "border-slate-200 bg-white" : past ? "border-slate-100 bg-slate-50/50" : "border-slate-200 bg-white"}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-semibold ${today ? "text-brand-600" : "text-slate-400"}`}>{d}{today ? "·auj." : ""}</span>
                  <div className="flex gap-0.5">{dayMatches.map((m) => <span key={m.id} title={`${m.name} · potentiel ${m0(m.potential)}`} className={`h-2 w-2 rounded-full ${colorOf(m.id).dot}`} />)}</div>
                </div>
                <div className="mt-auto text-right leading-tight">
                  {alloc > 0 && <div className="text-[12px] font-bold text-brand-600">{m0(alloc)}</div>}
                  {past && real > 0 && <div className="text-[9px] text-emerald-600">réel {m0(real)}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Verdict */}
      <div className={`flex items-center gap-3 rounded-xl border p-4 ${reached ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
        <TrendingUp size={18} className={reached ? "text-emerald-600" : "text-amber-600"} />
        <p className={`text-sm ${reached ? "text-emerald-800" : "text-amber-800"}`}>
          {matches.length === 0
            ? "Ajoute tes matchs à venir et leur potentiel pour prévoir ton mois."
            : reached
              ? `Avec ce plan tu projettes ${m0(projected)} — au-dessus de ton objectif de ${m0(goal)}. 🔥`
              : `Avec ce plan tu projettes ${m0(projected)}. Il manque ${m0(goal - projected)} — ajoute des matchs ou répartis plus de leur potentiel.`}
        </p>
      </div>
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: string }) {
  const c = tone === "brand" ? "text-brand-600" : tone === "rose" ? "text-rose-500" : "text-slate-900";
  return (
    <div className="rounded-lg border border-slate-100 bg-white p-2.5">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className={`mt-0.5 text-[17px] font-bold tracking-tight ${c}`}>{value}</p>
    </div>
  );
}
