"use client";

import { useState, useMemo, useTransition } from "react";
import { setMonthlyGoal, setDailyGoal } from "@/lib/actions";
import { fmtMoney } from "@/lib/pricing";
import { Target, TrendingUp, CalendarDays, Wallet, Check, Flag, Gauge, RotateCcw, Sun } from "lucide-react";

const PRESETS = [5000, 8000, 10000, 12000, 15000, 20000];
const DAY_PRESETS = [200, 300, 400, 500, 750, 1000];
const DAY_NAMES = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const m0 = (n: number) => Math.round(n).toLocaleString("fr-CA") + " $";

export function GoalPlanner({
  initialGoal, initialDailyGoal, todayRevenue, monthRevenue, daysInMonth, dayOfMonth, firstWeekday, monthLabel, dailyRevenue,
}: {
  initialGoal: number; initialDailyGoal: number; todayRevenue: number; monthRevenue: number; daysInMonth: number; dayOfMonth: number; firstWeekday: number; monthLabel: string; dailyRevenue: number[];
}) {
  const [goal, setGoal] = useState(initialGoal);
  const [dayGoal, setDayGoal] = useState(initialDailyGoal);
  const [, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const [savedDay, setSavedDay] = useState(false);
  const [plan, setPlan] = useState<Record<number, string>>({});

  const dayPct = dayGoal > 0 ? Math.min(100, (todayRevenue / dayGoal) * 100) : 0;
  const dayReached = todayRevenue >= dayGoal;
  function persistDay(v: number) {
    const n = Math.max(0, Math.round(v));
    setDayGoal(n);
    start(async () => { await setDailyGoal(n || 400); setSavedDay(true); setTimeout(() => setSavedDay(false), 1600); });
  }

  const g = goal > 0 ? goal : 0;
  const remaining = Math.max(0, g - monthRevenue);
  const daysRemaining = Math.max(0, daysInMonth - dayOfMonth + 1); // aujourd'hui inclus
  const perDay = daysRemaining > 0 ? remaining / daysRemaining : remaining;
  const pace = dayOfMonth > 0 ? monthRevenue / dayOfMonth : 0; // rythme moyen jusqu'ici
  const projection = pace * daysInMonth;
  const pct = g > 0 ? Math.min(100, (monthRevenue / g) * 100) : 0;
  const done = g > 0 && monthRevenue >= g;
  const onTrack = projection >= g;

  // ---- Calendrier what-if : réel (jours ≤ aujourd'hui) + planifiable (jours futurs) ----
  const planNum = (d: number) => { const v = plan[d]; return v != null && v !== "" ? Number(v) || 0 : null; };
  const calc = useMemo(() => {
    const beforeToday = dailyRevenue.slice(0, Math.max(0, dayOfMonth - 1)).reduce((s, x) => s + x, 0);
    const todayActual = dailyRevenue[dayOfMonth - 1] || 0;
    const todayEntered = planNum(dayOfMonth); // montant planifié pour aujourd'hui (sinon = réel)
    const todayPlanned = todayEntered != null ? todayEntered : todayActual;
    const futureDays: number[] = [];
    for (let d = dayOfMonth + 1; d <= daysInMonth; d++) futureDays.push(d);
    let plannedFuture = 0, emptyCount = 0;
    for (const d of futureDays) { const v = planNum(d); if (v != null) plannedFuture += v; else emptyCount++; }
    const actualToDate = beforeToday + todayActual; // réel encaissé jusqu'à maintenant
    const remaining = g - beforeToday - todayPlanned - plannedFuture;
    const perEmpty = emptyCount > 0 ? Math.max(0, remaining / emptyCount) : 0;
    const projected = beforeToday + todayPlanned + plannedFuture + perEmpty * emptyCount;
    // Encaissé si tu tiens exactement ce plan (réel passé + saisis d'aujourd'hui/futurs), sans remplir les cases vides
    const committed = beforeToday + todayPlanned + plannedFuture;
    const plannedSum = plannedFuture + (todayEntered != null ? todayEntered : 0);
    return { actualToDate, todayActual, todayPlanned, todayEntered, plannedSum, emptyCount, perEmpty, projected, committed, reached: projected >= g - 0.01 };
  }, [plan, g, dailyRevenue, dayOfMonth, daysInMonth]);

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  function persist(v: number) {
    const n = Math.max(0, Math.round(v));
    setGoal(n);
    start(async () => { await setMonthlyGoal(n || 12000); setSaved(true); setTimeout(() => setSaved(false), 1600); });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Objectif du jour */}
      <div className={`card soft-shadow p-5 ${dayReached ? "bg-emerald-50/60" : ""}`}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500">
            <Sun size={15} className="text-amber-500" /> Objectif du jour — aujourd&apos;hui
          </h2>
          {savedDay && <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600"><Check size={14} /> Enregistré</span>}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className={`text-[34px] font-bold leading-none tracking-tight ${dayReached ? "text-emerald-700" : "text-slate-900"}`}>
              {fmtMoney(todayRevenue)} <span className="text-lg font-normal text-slate-400">/ {fmtMoney(dayGoal)}</span>
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {dayReached ? "Objectif du jour atteint 🎉" : `Il te manque ${fmtMoney(Math.max(0, dayGoal - todayRevenue))} pour ta cible du jour`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">$</span>
              <input type="number" min={0} step={50} value={dayGoal}
                onChange={(e) => setDayGoal(Math.max(0, Number(e.target.value)))}
                onBlur={(e) => persistDay(Number(e.target.value))}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                className="w-28 rounded-lg border border-slate-200 bg-white py-2 pl-6 pr-2 text-lg font-bold text-slate-900 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
            </div>
            <span className="text-xs text-slate-400">/ jour</span>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div className={`h-full rounded-full ${dayReached ? "bg-emerald-500" : "bg-gradient-to-r from-amber-400 to-brand-500"}`} style={{ width: `${dayPct}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DAY_PRESETS.map((v) => (
            <button key={v} onClick={() => persistDay(v)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${dayGoal === v ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>
              {fmtMoney(v)}
            </button>
          ))}
        </div>
      </div>

      {/* Objectif éditable */}
      <div className="card soft-shadow p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500">
            <Flag size={15} className="text-brand-500" /> Ton objectif — {monthLabel}
          </h2>
          {saved && <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600"><Check size={14} /> Enregistré</span>}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">$</span>
            <input type="number" min={0} step={500} value={goal}
              onChange={(e) => setGoal(Math.max(0, Number(e.target.value)))}
              onBlur={(e) => persist(Number(e.target.value))}
              onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
              className="w-44 rounded-xl border border-slate-200 bg-white py-2.5 pl-8 pr-3 text-2xl font-bold text-slate-900 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
          </div>
          <span className="text-sm text-slate-400">/ mois</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {PRESETS.map((v) => (
            <button key={v} onClick={() => persist(v)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${goal === v ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>
              {fmtMoney(v)}
            </button>
          ))}
        </div>
      </div>

      {/* Le chiffre clé */}
      <div className={`card soft-shadow p-6 text-center ${done ? "bg-emerald-50" : ""}`}>
        {done ? (
          <>
            <p className="text-[13px] font-bold uppercase tracking-wider text-emerald-600">Objectif atteint 🎉</p>
            <p className="mt-2 text-[40px] font-bold leading-none tracking-tight text-emerald-700">{fmtMoney(monthRevenue)}</p>
            <p className="mt-2 text-sm text-emerald-700">Tu as dépassé ton objectif de {fmtMoney(monthRevenue - g)} — continue sur ta lancée !</p>
          </>
        ) : (
          <>
            <p className="flex items-center justify-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500"><Target size={15} className="text-brand-500" /> À encaisser par jour</p>
            <p className="mt-2 text-[46px] font-bold leading-none tracking-tight text-slate-900">{fmtMoney(perDay)}</p>
            <p className="mt-2 text-sm text-slate-500">
              pour faire les <span className="font-semibold text-slate-700">{fmtMoney(remaining)}</span> qu'il reste en <span className="font-semibold text-slate-700">{daysRemaining} jour{daysRemaining > 1 ? "s" : ""}</span> (aujourd&apos;hui inclus)
            </p>
          </>
        )}
        {/* progress */}
        <div className="mx-auto mt-5 max-w-md">
          <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
            <span>{fmtMoney(monthRevenue)}</span>
            <span>{Math.round(pct)}%</span>
            <span>{fmtMoney(g)}</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${done ? "bg-emerald-500" : "bg-gradient-to-r from-brand-500 to-indigo-500"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      {/* Détail */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<Wallet size={16} />} tint="emerald" label="Déjà encaissé" value={fmtMoney(monthRevenue)} sub={`${monthLabel}`} />
        <Stat icon={<Target size={16} />} tint="amber" label="Reste à faire" value={fmtMoney(remaining)} sub={done ? "objectif atteint" : `sur ${fmtMoney(g)}`} />
        <Stat icon={<CalendarDays size={16} />} tint="sky" label="Jours restants" value={String(daysRemaining)} sub={`sur ${daysInMonth} ce mois`} />
        <Stat icon={<Gauge size={16} />} tint="violet" label="Rythme actuel" value={`${fmtMoney(pace)}/j`} sub={`projection ${fmtMoney(projection)}`} subTone={onTrack ? "emerald" : "rose"} />
      </div>

      {/* Verdict rythme */}
      <div className={`flex items-center gap-3 rounded-xl border p-4 ${onTrack || done ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
        <TrendingUp size={18} className={onTrack || done ? "text-emerald-600" : "text-amber-600"} />
        <p className={`text-sm ${onTrack || done ? "text-emerald-800" : "text-amber-800"}`}>
          {done
            ? "Objectif du mois déjà atteint. 🔥"
            : onTrack
              ? `À ton rythme actuel (${fmtMoney(pace)}/jour), tu finirais le mois à ~${fmtMoney(projection)} — au-dessus de l'objectif. 👏`
              : `À ton rythme actuel (${fmtMoney(pace)}/jour), tu finirais à ~${fmtMoney(projection)}. Il faut passer à ${fmtMoney(perDay)}/jour pour tenir l'objectif.`}
        </p>
      </div>

      {/* Calendrier what-if */}
      <div className="card soft-shadow p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500">
            <CalendarDays size={15} className="text-brand-500" /> Calendrier — {monthLabel}
          </h2>
          {Object.keys(plan).length > 0 && (
            <button onClick={() => setPlan({})} className="flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-700">
              <RotateCcw size={13} /> Réinitialiser
            </button>
          )}
        </div>
        <p className="mb-3 text-xs text-slate-400">Réel des jours passés · sur <b className="font-semibold text-slate-500">aujourd&apos;hui</b> et les jours à venir, entre un montant prévu pour simuler — la cible des autres jours (en gris) s&apos;ajuste. Ex. « si je fais 800 $ aujourd&apos;hui » → les autres jours baissent.</p>

        <div className="mb-1 grid grid-cols-7 text-center">
          {DAY_NAMES.map((d) => <div key={d} className="pb-1 text-[11px] font-medium text-slate-400">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((d, i) => {
            if (d == null) return <div key={i} />;
            const past = d < dayOfMonth;
            const today = d === dayOfMonth;
            const future = d > dayOfMonth;
            const actual = dailyRevenue[d - 1] || 0;
            const entered = planNum(d);
            return (
              <div key={i} className={`flex min-h-[62px] flex-col rounded-lg border p-1.5 ${today ? "border-brand-400 bg-brand-50/40" : future ? "border-slate-200 bg-white" : actual > 0 ? "border-emerald-200 bg-emerald-50/60" : "border-slate-100 bg-slate-50/60"}`}>
                <span className={`text-[11px] font-semibold ${today ? "text-brand-600" : "text-slate-400"}`}>{d}{today ? " · auj." : ""}</span>
                {today && actual > 0 && <span className="text-right text-[9px] leading-tight text-emerald-600">réel {m0(actual)}</span>}
                {(future || today) ? (
                  <input
                    type="number" min={0} inputMode="numeric"
                    value={plan[d] ?? ""}
                    onChange={(e) => setPlan((p) => ({ ...p, [d]: e.target.value }))}
                    placeholder={today ? (actual > 0 ? m0(actual) : (calc.perEmpty > 0 ? m0(calc.perEmpty) : "0 $")) : (calc.perEmpty > 0 ? m0(calc.perEmpty) : "0 $")}
                    title={today ? "Planifie ce que tu comptes faire aujourd'hui (vide = ton réel actuel)" : undefined}
                    className={`mt-auto w-full rounded border-0 bg-transparent p-0 text-right text-[12px] outline-none placeholder:text-slate-300 ${entered != null ? "font-bold text-slate-800" : today ? "text-slate-500" : "text-slate-400"}`}
                  />
                ) : (
                  <span className={`mt-auto text-right text-[12px] font-semibold ${actual > 0 ? "text-emerald-700" : "text-slate-300"}`}>{actual > 0 ? m0(actual) : "—"}</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Résumé du plan */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <MiniStat label="Réel à ce jour" value={m0(calc.actualToDate)} />
          <MiniStat label="Prévu (saisi)" value={m0(calc.plannedSum)} />
          <MiniStat label="Encaissé (ce plan)" value={m0(calc.committed)}
            tone={calc.committed >= g - 0.01 ? "emerald" : "amber"}
            sub={calc.committed >= g - 0.01 ? `+${m0(calc.committed - g)} 🎉` : `manque ${m0(g - calc.committed)}`} />
          <MiniStat label="Cible / jour restant" value={calc.emptyCount > 0 ? m0(calc.perEmpty) : "—"} tone="brand" />
          <MiniStat label="Total projeté" value={m0(calc.projected)} tone={calc.reached ? "emerald" : "rose"} />
        </div>
        <p className={`mt-3 rounded-lg border p-3 text-sm ${calc.reached ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
          {calc.emptyCount === 0
            ? (calc.reached ? `Avec ce plan tu atteins ${m0(calc.projected)}. ✅` : `Ce plan atteint ${m0(calc.projected)} — il manque ${m0(g - calc.projected)}.`)
            : calc.perEmpty <= 0
              ? `Objectif déjà couvert par le réel + le prévu. Les autres jours peuvent être à 0. 🎉`
              : `Si tu fais ${m0(calc.perEmpty)} chacun des ${calc.emptyCount} jour${calc.emptyCount > 1 ? "s" : ""} restant${calc.emptyCount > 1 ? "s" : ""} (hors montants saisis), tu atteins ${m0(g)}.`}
        </p>
      </div>
    </div>
  );
}

function MiniStat({ label, value, tone, sub }: { label: string; value: string; tone?: string; sub?: string }) {
  const c = tone === "emerald" ? "text-emerald-600" : tone === "rose" ? "text-rose-500" : tone === "amber" ? "text-amber-600" : tone === "brand" ? "text-brand-600" : "text-slate-900";
  return (
    <div className="rounded-lg border border-slate-100 bg-white p-2.5">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className={`mt-0.5 text-[17px] font-bold tracking-tight ${c}`}>{value}</p>
      {sub && <p className={`mt-0.5 text-[10px] ${tone === "emerald" ? "text-emerald-500" : "text-slate-400"}`}>{sub}</p>}
    </div>
  );
}

const TINTS: Record<string, string> = {
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  sky: "bg-sky-50 text-sky-600",
  violet: "bg-violet-50 text-violet-600",
};
const SUBTONE: Record<string, string> = { emerald: "text-emerald-600", rose: "text-rose-500" };

function Stat({ icon, tint, label, value, sub, subTone }: { icon: React.ReactNode; tint: string; label: string; value: string; sub?: string; subTone?: string }) {
  return (
    <div className="card soft-shadow p-4">
      <div className="flex items-center gap-2">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${TINTS[tint]}`}>{icon}</span>
        <span className="text-[12px] font-medium leading-tight text-slate-500">{label}</span>
      </div>
      <p className="mt-2 text-[22px] font-bold tracking-tight text-slate-900">{value}</p>
      {sub && <p className={`mt-0.5 text-[11px] ${subTone ? SUBTONE[subTone] : "text-slate-400"}`}>{sub}</p>}
    </div>
  );
}
