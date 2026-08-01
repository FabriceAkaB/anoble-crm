"use client";

import { useState, useMemo } from "react";
import { Copy, Check, Users, ClipboardList, ArrowUpDown } from "lucide-react";

type P = { number: string; first: string; last: string };

// Parse une liste collée (copiée d'un tableau) : colonnes séparées par tabulations ou 2+ espaces.
// Formats gérés : "15  Benjamin  Massaro" · "15  Benjamin" · "Benjamin  Massaro".
function parseRoster(raw: string): P[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      let cols = line.split(/\t+|\s{2,}/).map((c) => c.trim()).filter(Boolean);
      // Repli : une seule colonne → on tente les espaces simples.
      if (cols.length === 1) cols = cols[0].split(/\s+/);
      let number = "", first = "", last = "";
      const hasNum = /^\d+$/.test(cols[0]);
      const parts = hasNum ? cols.slice(1) : cols;
      if (hasNum) number = cols[0];
      first = parts[0] || "";
      last = parts.slice(1).join(" ");
      return { number, first, last };
    })
    .filter((p) => p.first || p.last);
}

function fillTemplate(tpl: string, p: P): string {
  const full = `${p.first} ${p.last}`.trim();
  return tpl
    .replace(/\{numero\}/gi, p.number)
    .replace(/\{prenom\}/gi, p.first)
    .replace(/\{nom_complet\}/gi, full)
    .replace(/\{nom\}/gi, p.last);
}

const DEFAULT_TPL = `Salut {prenom} ! 👋

J'ai des super photos de toi (#{numero}) prises au dernier match 📸
Je te prépare ton pack perso — ça te dit de voir tes photos ? 🔥`;

const VARS = ["{prenom}", "{nom}", "{numero}", "{nom_complet}"];

export function PlayerTextGenerator() {
  const [tpl, setTpl] = useState(DEFAULT_TPL);
  const [raw, setRaw] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const [preview, setPreview] = useState(0);
  const [sortByNum, setSortByNum] = useState(false);

  const parsed = useMemo(() => parseRoster(raw), [raw]);
  const players = useMemo(() => {
    if (!sortByNum) return parsed;
    return [...parsed].sort((a, b) => {
      const na = parseInt(a.number, 10), nb = parseInt(b.number, 10);
      if (isNaN(na) && isNaN(nb)) return 0;
      if (isNaN(na)) return 1;
      if (isNaN(nb)) return -1;
      return na - nb;
    });
  }, [parsed, sortByNum]);
  const previewText = players.length ? fillTemplate(tpl, players[Math.min(preview, players.length - 1)]) : "";

  function copy(i: number) {
    navigator.clipboard.writeText(fillTemplate(tpl, players[i])).then(() => {
      setCopied(i);
      setTimeout(() => setCopied((c) => (c === i ? null : c)), 1500);
    });
  }

  function insertVar(v: string) {
    setTpl((t) => (t.endsWith(" ") || t === "" ? t : t + " ") + v);
  }

  return (
    <div className="space-y-4">
      {/* Template */}
      <div className="card soft-shadow p-4">
        <label className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-slate-700">
          <ClipboardList size={15} className="text-brand-500" /> Texte type (modifie-le → tous les joueurs suivent)
        </label>
        <textarea value={tpl} onChange={(e) => setTpl(e.target.value)} rows={5}
          className="w-full resize-y rounded-lg border border-slate-200 bg-white p-3 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-400">Variables :</span>
          {VARS.map((v) => (
            <button key={v} onClick={() => insertVar(v)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700">{v}</button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Roster paste */}
        <div className="card soft-shadow p-4">
          <label className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-slate-700">
            <Users size={15} className="text-brand-500" /> Colle ta liste
            {players.length > 0 && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-normal text-slate-500">{players.length} joueur{players.length > 1 ? "s" : ""}</span>}
          </label>
          <textarea value={raw} onChange={(e) => setRaw(e.target.value)} rows={12} spellCheck={false}
            placeholder={"15\tBenjamin\tMassaro\n35\tOlivier\tMantha\n…"}
            className="w-full resize-y rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
          <p className="mt-1.5 text-[11px] text-slate-400">Numéro · Prénom · Nom (séparés par tabulation). Copié direct d&apos;un tableau, ça marche.</p>
        </div>

        {/* Players — click to copy */}
        <div className="card soft-shadow p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-slate-700">Clique un joueur → texte copié</p>
            <button onClick={() => setSortByNum((s) => !s)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${sortByNum ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>
              <ArrowUpDown size={13} /> {sortByNum ? "Par n°" : "Ordre collé"}
            </button>
          </div>
          {players.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">Colle ta liste à gauche 👈</p>
          ) : (
            <div className="max-h-[320px] space-y-1 overflow-y-auto pr-1">
              {players.map((p, i) => (
                <button key={i} onClick={() => copy(i)} onMouseEnter={() => setPreview(i)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition ${
                    copied === i ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-white hover:border-brand-300 hover:bg-brand-50"
                  }`}>
                  {p.number && <span className="w-7 shrink-0 text-center text-xs font-semibold text-slate-400">{p.number}</span>}
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{p.first} <span className="text-slate-500">{p.last}</span></span>
                  {copied === i
                    ? <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-600"><Check size={13} /> Copié</span>
                    : <Copy size={14} className="shrink-0 text-slate-300" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live preview */}
      {players.length > 0 && (
        <div className="card soft-shadow p-4">
          <p className="mb-1.5 text-[13px] font-semibold text-slate-700">Aperçu — {players[Math.min(preview, players.length - 1)].first} {players[Math.min(preview, players.length - 1)].last}</p>
          <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{previewText}</pre>
        </div>
      )}
    </div>
  );
}
