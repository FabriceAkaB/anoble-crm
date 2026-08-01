"use client";

import { useState, useMemo, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { setMatchNames, linkNameToPlayer, createPlayerFromName } from "@/lib/actions";
import { parseSpordleRoster } from "@/lib/parseRoster";
import { Btn } from "./Modal";
import { ClipboardList, Check, Search, X, AtSign, Link2, ExternalLink, Pencil, ListPlus, UserPlus } from "lucide-react";

type LinkPlayer = { id: string; name: string; jersey: string | null; insta: string | null };
type NameEntry = { name: string; jersey: string | null; found: boolean; insta: string; playerId: string | null };
type NameListT = { label: string; names: NameEntry[] };
type Data = { lists: NameListT[] };

function parseData(json: string | null): Data {
  try {
    const d = JSON.parse(json ?? "");
    if (d && Array.isArray(d.lists)) {
      const lists: NameListT[] = d.lists.slice(0, 2).map((l: NameListT, i: number) => ({
        label: l.label || `Équipe ${i + 1}`,
        names: (l.names ?? []).map((n: NameEntry) => ({ name: n.name, jersey: n.jersey ?? null, found: !!n.found, insta: n.insta ?? "", playerId: n.playerId ?? null })),
      }));
      while (lists.length < 2) lists.push({ label: `Équipe ${lists.length + 1}`, names: [] });
      return { lists };
    }
  } catch { /* ignore */ }
  return { lists: [{ label: "Équipe 1", names: [] }, { label: "Équipe 2", names: [] }] };
}

function normalize(s: string) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ""); }

export function MatchNameList({ matchId, nameList, teams, players }: { matchId: string; nameList: string | null; teams: string[]; players: LinkPlayer[] }) {
  const [data, setData] = useState<Data>(() => parseData(nameList));
  const [, start] = useTransition();

  function persist(next: Data) {
    setData(next);
    const empty = next.lists.every((l) => l.names.length === 0);
    start(() => setMatchNames(matchId, empty ? null : JSON.stringify(next)) as never);
  }
  function updateList(li: number, patch: Partial<NameListT>) {
    persist({ lists: data.lists.map((l, i) => (i === li ? { ...l, ...patch } : l)) });
  }

  return (
    <div className="card soft-shadow p-4">
      <h3 className="flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-500">
        <ClipboardList size={14} className="text-slate-500" /> Listes de noms par équipe
      </h3>
      <p className="mt-1 text-xs text-slate-400">Colle le roster de chaque équipe, coche les gars retrouvés sur Instagram et colle leur @. « Lier » attache le nom + l'@ à un <b>joueur déjà existant</b> du match — aucun joueur créé automatiquement.</p>

      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        {data.lists.map((list, li) => (
          <TeamNameList key={li} matchId={matchId} list={list} teams={teams} players={players} start={start}
            onChange={(patch) => updateList(li, patch)} />
        ))}
      </div>
    </div>
  );
}

function TeamNameList({
  matchId, list, teams, players, start, onChange,
}: {
  matchId: string; list: NameListT; teams: string[]; players: LinkPlayer[]; start: (cb: () => void) => void;
  onChange: (patch: Partial<NameListT>) => void;
}) {
  const [editing, setEditing] = useState(list.names.length === 0);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");

  const foundCount = list.names.filter((n) => n.found).length;
  const linkedIds = new Set(list.names.map((n) => n.playerId).filter(Boolean));
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const shown = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return ql ? list.names.filter((n) => n.name.toLowerCase().includes(ql)) : list.names;
  }, [list.names, q]);

  function analyze() {
    const parsed = parseSpordleRoster(text, null);
    if (!parsed.length) return;
    const existing = new Map(list.names.map((n) => [n.name.toLowerCase(), n]));
    const merged: NameEntry[] = parsed.map((p) => {
      const ex = existing.get(p.name.toLowerCase());
      return ex ? { ...ex, jersey: p.jersey ?? ex.jersey } : { name: p.name, jersey: p.jersey, found: false, insta: "", playerId: null };
    });
    onChange({ names: merged });
    setText("");
    setEditing(false);
  }

  function patchName(idx: number, patch: Partial<NameEntry>) {
    onChange({ names: list.names.map((n, i) => (i === idx ? { ...n, ...patch } : n)) });
  }

  function linkTo(idx: number, playerId: string) {
    const n = list.names[idx];
    start(() => linkNameToPlayer(playerId, { insta: n.insta, jersey: n.jersey }) as never);
    patchName(idx, { playerId, found: true });
  }
  function createNew(idx: number) {
    const n = list.names[idx];
    start(async () => {
      const pid = await createPlayerFromName(matchId, { name: n.name, jersey: n.jersey, insta: n.insta, team: list.label });
      onChange({ names: list.names.map((x, i) => (i === idx ? { ...x, playerId: pid, found: true } : x)) });
    });
  }

  return (
    <div className="rounded-xl border border-[var(--line)] p-3">
      {/* Label + progress */}
      <div className="flex items-center gap-2">
        <input value={list.label} onChange={(e) => onChange({ label: e.target.value })} list="teamnames"
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm font-bold text-slate-700 outline-none hover:border-slate-200 focus:border-brand-400 focus:bg-white" />
        <datalist id="teamnames">{teams.map((t) => <option key={t} value={t} />)}</datalist>
        {list.names.length > 0 && (
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">{foundCount}/{list.names.length} retrouvés</span>
        )}
        {!editing && (
          <button onClick={() => { setText(list.names.map((n) => `${n.name}${n.jersey ? `\n${n.jersey}` : ""}`).join("\n")); setEditing(true); }}
            className="shrink-0 text-slate-400 hover:text-brand-600" title="Rééditer la liste"><Pencil size={13} /></button>
        )}
      </div>

      {list.names.length > 0 && !editing && (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${list.names.length ? (foundCount / list.names.length) * 100 : 0}%` }} />
        </div>
      )}

      {editing ? (
        <div className="mt-3 space-y-2">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7}
            placeholder={"Colle le roster (nom / numéro / lettre, format Spordle)…\nADAM MOUNABEH\n22\nA\nALEXI CASTONGUAY\n24\n…"}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">{parseSpordleRoster(text, null).length} détectés</span>
            <div className="flex gap-2">
              {list.names.length > 0 && <Btn variant="ghost" onClick={() => { setText(""); setEditing(false); }}>Annuler</Btn>}
              <Btn onClick={analyze} disabled={!parseSpordleRoster(text, null).length}><ListPlus size={15} /> Analyser</Btn>
            </div>
          </div>
        </div>
      ) : list.names.length === 0 ? (
        <p className="mt-3 py-4 text-center text-sm text-slate-400">Colle un roster pour commencer.</p>
      ) : (
        <div className="mt-3">
          {list.names.length > 8 && (
            <div className="relative mb-2">
              <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer…"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-8 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
              {q && <button onClick={() => setQ("")} className="absolute right-2 top-2 text-slate-300 hover:text-slate-600"><X size={16} /></button>}
            </div>
          )}
          <ul className="max-h-[440px] space-y-1 overflow-y-auto">
            {shown.map((n) => {
              const idx = list.names.indexOf(n);
              const linked = n.playerId ? byId.get(n.playerId) : null;
              return (
                <li key={idx} className={`rounded-lg border px-2 py-1.5 ${n.found ? "border-emerald-200 bg-emerald-50/40" : "border-slate-100"}`}>
                  <div className="flex items-center gap-2.5">
                    <button onClick={() => patchName(idx, { found: !n.found })}
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${n.found ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 bg-white"}`}>
                      {n.found && <Check size={11} />}
                    </button>
                    {n.jersey && <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">#{n.jersey}</span>}
                    <span className={`min-w-0 flex-1 truncate text-sm ${n.found ? "text-slate-500" : "text-slate-700"}`}>{n.name}</span>
                    {n.playerId && (
                      <span className="flex shrink-0 items-center gap-1">
                        <Link href={`/players/${n.playerId}`} className="flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100">
                          <Link2 size={11} /> {linked ? linked.name.split(" ")[0] : "Lié"} <ExternalLink size={10} />
                        </Link>
                        <button onClick={() => patchName(idx, { playerId: null })} title="Délier" className="text-slate-300 hover:text-rose-500"><X size={13} /></button>
                      </span>
                    )}
                  </div>
                  {n.found && !n.playerId && (
                    <div className="mt-1.5 flex items-center gap-1.5 pl-6">
                      <div className="relative flex-1">
                        <AtSign size={12} className="absolute left-2 top-2 text-slate-400" />
                        <input value={n.insta} onChange={(e) => patchName(idx, { insta: e.target.value })}
                          onBlur={(e) => patchName(idx, { insta: e.target.value.trim() })}
                          placeholder="coller son @instagram…"
                          className="w-full rounded-md border border-slate-200 bg-white py-1 pl-6 pr-2 text-xs outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
                      </div>
                      <PlayerLinkPicker
                        players={players} nameHint={n.name} jerseyHint={n.jersey} linkedIds={linkedIds}
                        onLink={(pid) => linkTo(idx, pid)} onCreate={() => createNew(idx)}
                      />
                    </div>
                  )}
                </li>
              );
            })}
            {shown.length === 0 && <li className="py-3 text-center text-sm text-slate-400">Aucun nom ne correspond.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

function PlayerLinkPicker({
  players, nameHint, jerseyHint, linkedIds, onLink, onCreate,
}: {
  players: LinkPlayer[]; nameHint: string; jerseyHint: string | null; linkedIds: Set<string | null>;
  onLink: (playerId: string) => void; onCreate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const sugg = useMemo(() => {
    const nq = normalize(q || nameHint);
    return [...players]
      .map((p) => {
        const np = normalize(p.name);
        let score = 99;
        if (jerseyHint && p.jersey === jerseyHint) score = 0;
        else if (np === normalize(nameHint)) score = 1;
        else if (np.startsWith(nq)) score = 2;
        else if (np.includes(nq)) score = 3;
        else if (q === "") score = 5;
        return { p, score };
      })
      .filter((x) => x.score < 99)
      .sort((a, b) => a.score - b.score)
      .slice(0, 8)
      .map((x) => x.p);
  }, [players, q, nameHint, jerseyHint]);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 rounded-md bg-brand-600 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-brand-700">
        <Link2 size={12} /> Lier
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-60 rounded-lg border border-slate-200 bg-white p-1.5 pop-shadow">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Chercher (${nameHint})…`}
            className="mb-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-brand-400" />
          <div className="max-h-52 overflow-y-auto">
            {sugg.length === 0 && <p className="px-2 py-2 text-center text-xs text-slate-400">Aucun joueur</p>}
            {sugg.map((p) => {
              const already = linkedIds.has(p.id);
              return (
                <button key={p.id} onMouseDown={(e) => { e.preventDefault(); onLink(p.id); setOpen(false); }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-brand-50">
                  {p.jersey && <span className="rounded bg-slate-100 px-1 text-[10px] font-semibold text-slate-500">#{p.jersey}</span>}
                  <span className="min-w-0 flex-1 truncate text-slate-700">{p.name}</span>
                  {p.insta ? <AtSign size={11} className="text-brand-400" /> : null}
                  {already && <span className="text-[10px] text-amber-500">déjà lié</span>}
                </button>
              );
            })}
          </div>
          <button onMouseDown={(e) => { e.preventDefault(); onCreate(); setOpen(false); }}
            className="mt-1 flex w-full items-center gap-1.5 rounded-md border-t border-slate-100 px-2 py-1.5 text-left text-[11px] font-medium text-slate-500 hover:bg-slate-50">
            <UserPlus size={12} /> Pas dans la liste — créer « {nameHint.split(" ")[0]} »
          </button>
        </div>
      )}
    </div>
  );
}
