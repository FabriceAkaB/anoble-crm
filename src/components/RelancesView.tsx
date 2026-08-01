"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Avatar } from "./ui";
import { TONE_PILL } from "@/lib/constants";
import { nextAction } from "@/lib/nextAction";
import { convertPlayer, updateOrder, setPlayerStatus, setFollowUp } from "@/lib/actions";
import { MessageCircle, AtSign, Send, Truck, Heart, ArrowRight, CalendarClock, Check, Clock } from "lucide-react";

export type RelRow = {
  playerId: string; name: string; jersey: string | null; insta: string | null; photo: string | null;
  matchId: string; matchName: string; status: string; igStatus: string; sub: string;
  dmLink?: string | null; followUpDate?: string | null;
  order: { id: string; paid: boolean; deliveryStatus: string; repostCollected: boolean } | null;
};

const SECTIONS = [
  { key: "scheduled", title: "Planifiées", icon: CalendarClock, tint: "bg-amber-50 text-amber-600" },
  { key: "relances", title: "À relancer", icon: MessageCircle, tint: "bg-sky-50 text-sky-600" },
  { key: "ig", title: "Instagram à trouver", icon: AtSign, tint: "bg-pink-50 text-pink-600" },
  { key: "previews", title: "Previews à envoyer", icon: Send, tint: "bg-violet-50 text-violet-600" },
  { key: "deliveries", title: "Payés à livrer", icon: Truck, tint: "bg-teal-50 text-teal-600" },
  { key: "reposts", title: "Demander un témoignage", icon: Heart, tint: "bg-rose-50 text-rose-600" },
] as const;

function dayDiff(iso: string) {
  const d = new Date(iso); d.setHours(0, 0, 0, 0);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}
function followBadge(iso: string): { label: string; tone: string; due: boolean } {
  const diff = dayDiff(iso);
  const d = new Date(iso);
  const date = d.toLocaleDateString("fr-CA", { day: "numeric", month: "short" });
  if (diff < 0) return { label: `En retard · ${date}`, tone: "text-rose-600 bg-rose-50 ring-rose-200", due: true };
  if (diff === 0) return { label: "Aujourd'hui", tone: "text-brand-700 bg-brand-50 ring-brand-200", due: true };
  if (diff === 1) return { label: "Demain", tone: "text-amber-700 bg-amber-50 ring-amber-200", due: false };
  return { label: `Dans ${diff} j · ${date}`, tone: "text-slate-500 bg-slate-100 ring-slate-200", due: false };
}

export function RelancesView({ data }: { data: Record<string, RelRow[]> }) {
  const [tab, setTab] = useState<string>((data.scheduled?.length ?? 0) > 0 ? "scheduled" : "relances");
  const rows = data[tab] ?? [];
  const scheduledDueToday = (data.scheduled ?? []).filter((r) => r.followUpDate && dayDiff(r.followUpDate) <= 0).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const active = tab === s.key;
          const n = (data[s.key] ?? []).length;
          const badgeDue = s.key === "scheduled" && scheduledDueToday > 0;
          return (
            <button key={s.key} onClick={() => setTab(s.key)}
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${active ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
              <Icon size={15} className={active ? "" : "text-slate-400"} />
              {s.title}
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${badgeDue ? "bg-rose-500 text-white" : active ? "bg-white/20" : "bg-slate-100 text-slate-500"}`}>
                {badgeDue ? `${scheduledDueToday} auj.` : n}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "scheduled" ? (
        <ScheduledList rows={rows} />
      ) : (
        <div className="card soft-shadow overflow-hidden">
          {rows.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">Rien à faire ici 🎉</p>
          ) : (
            rows.map((r) => <Row key={r.playerId + (r.order?.id ?? "")} r={r} />)
          )}
        </div>
      )}
    </div>
  );
}

function ScheduledList({ rows }: { rows: RelRow[] }) {
  const due = rows.filter((r) => r.followUpDate && dayDiff(r.followUpDate) <= 0);
  const upcoming = rows.filter((r) => r.followUpDate && dayDiff(r.followUpDate) > 0);

  if (rows.length === 0) {
    return (
      <div className="card soft-shadow p-10 text-center">
        <CalendarClock size={26} className="mx-auto mb-2 text-slate-300" />
        <p className="text-sm text-slate-500">Aucune relance planifiée.</p>
        <p className="mt-1 text-xs text-slate-400">Quand un client dit « réécris-moi le X », planifie-le depuis l'extension ou la fiche joueur.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {due.length > 0 && (
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-rose-500">
            <Clock size={14} /> À relancer aujourd'hui <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs text-white">{due.length}</span>
          </h3>
          <div className="card soft-shadow overflow-hidden ring-1 ring-rose-100">
            {due.map((r) => <ScheduledRow key={r.playerId} r={r} />)}
          </div>
        </div>
      )}
      {upcoming.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-400">À venir <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{upcoming.length}</span></h3>
          <div className="card soft-shadow overflow-hidden">
            {upcoming.map((r) => <ScheduledRow key={r.playerId} r={r} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function ScheduledRow({ r }: { r: RelRow }) {
  const [pending, start] = useTransition();
  const badge = r.followUpDate ? followBadge(r.followUpDate) : null;
  const na = nextAction(r, r.order);
  const igHref = r.dmLink || (r.insta ? `https://instagram.com/${r.insta}` : null);

  function snooze(days: number) {
    const d = new Date(); d.setDate(d.getDate() + days);
    start(() => setFollowUp(r.playerId, d) as never);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--line)] px-4 py-3 last:border-0 hover:bg-slate-50/60">
      <Avatar name={r.name} photo={r.photo} />
      <Link href={`/players/${r.playerId}`} className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">{r.name} {r.jersey && <span className="text-slate-400">#{r.jersey}</span>}</p>
        <p className="flex items-center gap-2 truncate text-xs text-slate-400">
          {r.insta ? <span className="flex items-center gap-0.5"><AtSign size={11} />{r.insta}</span> : <span className="text-rose-400">IG introuvable</span>}
          <span className="text-slate-300">·</span>{r.matchName}
        </p>
      </Link>
      {badge && <span className={`shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold ring-1 ring-inset ${badge.tone}`}>{badge.label}</span>}
      {igHref && (
        <a href={igHref} target="_blank" className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50">
          <MessageCircle size={13} /> Message
        </a>
      )}
      {na?.kind === "collect" && (
        <button onClick={() => start(() => convertPlayer(r.playerId) as never)} disabled={pending}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition hover:opacity-80 ${TONE_PILL[na.tone]}`}>{na.label}</button>
      )}
      <button onClick={() => snooze(7)} disabled={pending} title="Reporter d'une semaine"
        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50">+7 j</button>
      <button onClick={() => start(() => setFollowUp(r.playerId, null) as never)} disabled={pending} title="Relance faite — retirer de la liste"
        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700">
        <Check size={13} /> Fait
      </button>
    </div>
  );
}

function Row({ r }: { r: RelRow }) {
  const [pending, start] = useTransition();
  const na = nextAction(r, r.order);

  function act() {
    if (!na) return;
    if (na.kind === "collect") start(() => convertPlayer(r.playerId) as never);
    else if (na.kind === "deliver" && r.order) start(() => updateOrder(r.order!.id, { deliveryStatus: "Delivered", status: "Delivered" }) as never);
    else if (na.kind === "repost" && r.order) start(() => updateOrder(r.order!.id, { repostCollected: true }) as never);
    else if (na.kind === "preview") start(() => setPlayerStatus(r.playerId, "Preview Sent") as never);
    else if (na.kind === "followup") start(() => setPlayerStatus(r.playerId, "Interested") as never);
  }

  return (
    <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3 last:border-0 hover:bg-slate-50/60">
      <Avatar name={r.name} photo={r.photo} />
      <Link href={`/players/${r.playerId}`} className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">{r.name} {r.jersey && <span className="text-slate-400">#{r.jersey}</span>}</p>
        <p className="flex items-center gap-2 truncate text-xs text-slate-400">
          {r.insta ? <span className="flex items-center gap-0.5"><AtSign size={11} />{r.insta}</span> : <span className="text-rose-400">IG introuvable</span>}
          <span className="text-slate-300">·</span>{r.sub}
        </p>
      </Link>
      <span className="hidden text-xs text-slate-400 sm:block">{r.matchName}</span>
      {r.insta && r.igStatus === "Found" && (
        <a href={`https://instagram.com/${r.insta}`} target="_blank" className="hidden rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 md:block">Ouvrir IG</a>
      )}
      {na && na.kind !== "ig" && (
        <button onClick={act} disabled={pending}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition hover:opacity-80 ${TONE_PILL[na.tone]}`}>
          {na.label}
        </button>
      )}
      {na?.kind === "ig" && (
        <Link href={`/players/${r.playerId}`} className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${TONE_PILL[na.tone]}`}>{na.label} <ArrowRight size={12} /></Link>
      )}
    </div>
  );
}
