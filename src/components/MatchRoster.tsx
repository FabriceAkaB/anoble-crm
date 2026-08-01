"use client";

import { useState, useTransition } from "react";
import { setMatchRosterLink, setMatchRosterLink2, addInstaProspects, acceptProspect, deletePlayer } from "@/lib/actions";
import { Btn } from "./Modal";
import { AtSign, Link2, ListPlus, Check, Trash2, ExternalLink, UserPlus, ClipboardPaste } from "lucide-react";

export type ProspectLite = { id: string; name: string; insta: string | null; status: string };

export function MatchRoster({
  matchId, rosterLink, rosterLink2, prospects,
}: {
  matchId: string; rosterLink: string | null; rosterLink2: string | null; prospects: ProspectLite[]; teams: string[];
}) {
  const [pending, start] = useTransition();
  const [igInput, setIgInput] = useState("");

  function addProspects() {
    const handles = igInput.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    if (!handles.length) return;
    start(() => addInstaProspects(matchId, handles) as never);
    setIgInput("");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Instagram prospects */}
      <div className="card soft-shadow p-4">
        <h3 className="flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-500">
          <AtSign size={14} className="text-pink-500" /> Prospects Instagram
        </h3>
        <p className="mt-1 text-xs text-slate-400">Des @ que tu suis et penses être dans l'équipe. Marque « accepté » quand ils acceptent ta demande → ils passent dans tes relances.</p>

        <div className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <ClipboardPaste size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
            <input value={igInput} onChange={(e) => setIgInput(e.target.value)} placeholder="@handle1, @handle2…  (ou colle plusieurs lignes)"
              onKeyDown={(e) => { if (e.key === "Enter") addProspects(); }}
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
          </div>
          <Btn onClick={addProspects} disabled={pending || !igInput.trim()}><UserPlus size={15} /> Ajouter</Btn>
        </div>

        <div className="mt-3 space-y-1">
          {prospects.length === 0 && <p className="py-2 text-center text-xs text-slate-400">Aucun prospect pour l'instant.</p>}
          {prospects.map((p) => {
            const accepted = p.status !== "Lead";
            return (
              <div key={p.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                <a href={p.insta ? `https://instagram.com/${p.insta}` : "#"} target="_blank" className="flex min-w-0 flex-1 items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
                  <AtSign size={12} />{p.insta ?? p.name}<ExternalLink size={11} className="text-slate-300" />
                </a>
                {accepted ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">Accepté · à relancer</span>
                ) : (
                  <button onClick={() => start(() => acceptProspect(p.id) as never)} disabled={pending}
                    className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"><Check size={12} /> A accepté</button>
                )}
                <button onClick={() => start(() => deletePlayer(p.id) as never)} className="rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={13} /></button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Roster (Spordle) — 2 links */}
      <div className="card soft-shadow p-4">
        <h3 className="flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-500">
          <ListPlus size={14} className="text-brand-500" /> Liens Spordle
        </h3>
        <p className="mt-1 text-xs text-slate-400">Garde les liens des rosters Spordle des deux équipes.</p>

        <SpordleLink label="Roster équipe 1" value={rosterLink} onSave={(v) => start(() => setMatchRosterLink(matchId, v) as never)} />
        <SpordleLink label="Roster équipe 2" value={rosterLink2} onSave={(v) => start(() => setMatchRosterLink2(matchId, v) as never)} />
      </div>
    </div>
  );
}

function SpordleLink({ label, value, onSave }: { label: string; value: string | null; onSave: (v: string | null) => void }) {
  const [v, setV] = useState(value ?? "");
  return (
    <div className="mt-3">
      <p className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-500"><Link2 size={12} /> {label}</p>
      <div className="flex gap-2">
        <input value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { const nv = v.trim() || null; if (nv !== (value ?? null)) onSave(nv); }}
          placeholder="https://page.spordle.com/…"
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        {value && <a href={value} target="_blank" className="flex items-center rounded-lg border border-slate-200 px-2.5 text-slate-500 hover:bg-slate-50"><ExternalLink size={15} /></a>}
      </div>
    </div>
  );
}
