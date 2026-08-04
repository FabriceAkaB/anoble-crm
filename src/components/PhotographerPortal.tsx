"use client";

import { useMemo, useTransition } from "react";
import { respondToMatchInvite } from "@/lib/actions";
import { fmtMoney } from "@/lib/pricing";
import { Calendar, MapPin, Check, X, Wallet, CalendarDays, Clock, Trophy } from "lucide-react";

export type PortalMatch = {
  id: string; name: string; team: string | null; opponent: string | null;
  competition: string | null; location: string | null; date: string | null;
  status: string; photographerStatus: string; fee: number; paid: boolean;
};

function fmtDate(iso: string | null) {
  if (!iso) return "date à confirmer";
  return new Date(iso).toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" });
}
function fmtTime(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (d.getHours() === 0 && d.getMinutes() === 0) return null;
  return d.toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" });
}

export function PhotographerPortal({ token, matches }: { token: string; matches: PortalMatch[] }) {
  const [pending, start] = useTransition();
  const now = Date.now();

  const invites = useMemo(() => matches.filter((m) => m.photographerStatus === "Invité"), [matches]);
  const upcoming = useMemo(
    () => matches.filter((m) => m.photographerStatus === "Accepté" && (!m.date || new Date(m.date).getTime() >= now - 86_400_000)),
    [matches, now],
  );
  const past = useMemo(
    () => matches.filter((m) => m.photographerStatus === "Accepté" && m.date && new Date(m.date).getTime() < now - 86_400_000),
    [matches, now],
  );

  // Gains : tous les matchs acceptés comptent
  const accepted = matches.filter((m) => m.photographerStatus === "Accepté");
  const total = accepted.reduce((s, m) => s + m.fee, 0);
  const paid = accepted.filter((m) => m.paid).reduce((s, m) => s + m.fee, 0);
  const due = total - paid;

  function respond(matchId: string, accept: boolean) {
    start(() => respondToMatchInvite(token, matchId, accept) as never);
  }

  return (
    <div className="space-y-5">
      {/* Gains */}
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Total gagné" value={fmtMoney(total)} sub={`${accepted.length} match${accepted.length > 1 ? "s" : ""}`} tone="slate" />
        <Stat label="Déjà reçu" value={fmtMoney(paid)} tone="emerald" />
        <Stat label="À recevoir" value={fmtMoney(due)} tone={due > 0 ? "amber" : "slate"} />
      </div>

      {/* Demandes en attente */}
      {invites.length > 0 && (
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-500">
            Demandes <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-700">{invites.length}</span>
          </h2>
          <div className="space-y-2">
            {invites.map((m) => (
              <div key={m.id} className="card soft-shadow border-l-4 border-l-brand-500 p-4">
                <MatchLine m={m} />
                <div className="mt-3 flex gap-2">
                  <button onClick={() => respond(m.id, true)} disabled={pending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50">
                    <Check size={15} /> J&apos;accepte
                  </button>
                  <button onClick={() => respond(m.id, false)} disabled={pending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50">
                    <X size={15} /> Je ne peux pas
                  </button>
                  <span className="ml-auto self-center text-sm font-bold text-slate-700">{fmtMoney(m.fee)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Calendrier à venir */}
      <div>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-500">
          <CalendarDays size={15} /> Mes prochains matchs
        </h2>
        <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden">
          {upcoming.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Aucun match à venir.</p>}
          {upcoming.map((m) => (
            <div key={m.id} className="p-4"><MatchLine m={m} showPay /></div>
          ))}
        </div>
      </div>

      {/* Historique */}
      {past.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-400">Matchs passés</h2>
          <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden opacity-80">
            {past.map((m) => (
              <div key={m.id} className="p-4"><MatchLine m={m} showPay /></div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MatchLine({ m, showPay = false }: { m: PortalMatch; showPay?: boolean }) {
  const time = fmtTime(m.date);
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[15px] font-semibold text-slate-800">
          <Trophy size={14} className="shrink-0 text-slate-400" /> {m.name}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="flex items-center gap-1 capitalize"><Calendar size={12} className="text-slate-400" />{fmtDate(m.date)}</span>
          {time && <span className="flex items-center gap-1"><Clock size={12} className="text-slate-400" />{time}</span>}
          {m.location && <span className="flex items-center gap-1"><MapPin size={12} className="text-slate-400" />{m.location}</span>}
        </p>
        {m.competition && <p className="mt-1 text-[11px] text-slate-400">{m.competition}</p>}
      </div>
      {showPay && (
        <div className="text-right">
          <p className="text-sm font-bold text-slate-800">{fmtMoney(m.fee)}</p>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
            m.paid ? "bg-emerald-50 text-emerald-600 ring-emerald-200" : "bg-amber-50 text-amber-600 ring-amber-200"}`}>
            <Wallet size={11} /> {m.paid ? "Payé" : "À recevoir"}
          </span>
        </div>
      )}
    </div>
  );
}

const TONES: Record<string, string> = {
  slate: "text-slate-900", emerald: "text-emerald-600", amber: "text-amber-600",
};

function Stat({ label, value, sub, tone = "slate" }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="card soft-shadow p-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 text-[22px] font-bold tracking-tight ${TONES[tone]}`}>{value}</p>
      {sub && <p className="text-[11px] text-slate-400">{sub}</p>}
    </div>
  );
}
