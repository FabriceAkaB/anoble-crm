"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Avatar } from "./ui";
import { PlayerStatusSelect } from "./selects";
import { PLAYER_STATUSES, defOf, TONE_DOT } from "@/lib/constants";
import { fmtMoney } from "@/lib/pricing";
import { Search, AtSign, Camera } from "lucide-react";

export type PlayerRow = {
  id: string; matchId: string; matchName: string; name: string; jersey: string | null;
  team: string | null; insta: string | null; igStatus: string; nbPhotos: number | null;
  status: string; paid: boolean; amount: number; photo: string | null;
};

export function PlayersView({ rows }: { rows: PlayerRow[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");

  const teams = useMemo(() => Array.from(new Set(rows.map((r) => r.team).filter(Boolean))) as string[], [rows]);
  const [team, setTeam] = useState("all");

  const filtered = useMemo(() => rows.filter((r) => {
    if (status !== "all" && r.status !== status) return false;
    if (team !== "all" && r.team !== team) return false;
    if (q && !`${r.name} ${r.jersey ?? ""} ${r.team ?? ""} ${r.insta ?? ""} ${r.matchName}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [rows, q, status, team]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, numéro, équipe, instagram…"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        </div>
        <select value={team} onChange={(e) => setTeam(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
          <option value="all">Toutes équipes</option>
          {teams.sort().map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
          <option value="all">Tous statuts</option>
          {PLAYER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>

      <p className="text-xs text-slate-400">{filtered.length} joueurs</p>

      <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-white soft-shadow">
        {filtered.slice(0, 400).map((r) => {
          const d = defOf(PLAYER_STATUSES, r.status);
          return (
            <div key={r.id} className="flex items-center gap-3 border-b border-[var(--line)] px-3 py-2.5 last:border-0 hover:bg-slate-50/70">
              <Avatar name={r.name} photo={r.photo} />
              <Link href={`/players/${r.id}`} className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800">{r.jersey && <span className="text-slate-400">#{r.jersey} </span>}{r.name}</p>
                <p className="flex items-center gap-2 truncate text-xs text-slate-400">
                  {r.insta ? <span className="flex items-center gap-0.5"><AtSign size={11} />{r.insta}</span> : <span className="text-rose-400">IG introuvable</span>}
                  {r.nbPhotos != null && <span className="flex items-center gap-0.5"><Camera size={11} />{r.nbPhotos}</span>}
                  <span className="text-slate-300">·</span><span>{r.matchName}</span>
                </p>
              </Link>
              {r.paid && <span className="text-sm font-semibold text-emerald-600">{fmtMoney(r.amount)}</span>}
              <span className="hidden sm:block"><PlayerStatusSelect id={r.id} value={r.status} /></span>
              <span className="sm:hidden inline-flex items-center gap-1.5 text-xs text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[d.tone]}`} />{d.label}</span>
            </div>
          );
        })}
        {filtered.length > 400 && <p className="py-3 text-center text-xs text-slate-400">Affiche les 400 premiers — affine ta recherche</p>}
        {filtered.length === 0 && <p className="py-10 text-center text-sm text-slate-400">Aucun joueur</p>}
      </div>
    </div>
  );
}
