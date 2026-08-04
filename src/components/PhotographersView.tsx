"use client";

import { useState, useTransition } from "react";
import { createPhotographer, updatePhotographer, deletePhotographer, invitePhotographerToMatch, setPhotographerPaid } from "@/lib/actions";
import { fmtMoney } from "@/lib/pricing";
import { Plus, Copy, Check, Trash2, Camera, Link2, Wallet, Send } from "lucide-react";

export type PhotographerRow = {
  id: string; name: string; email: string | null; phone: string | null; insta: string | null;
  portalToken: string; ratePerMatch: number; active: boolean;
  matches: { id: string; name: string; date: string | null; status: string; photographerStatus: string; fee: number; paid: boolean }[];
};
export type MatchOption = { id: string; name: string; date: string | null; photographerId: string | null };

const BADGE: Record<string, string> = {
  "Invité": "bg-brand-50 text-brand-600 ring-brand-200",
  "Accepté": "bg-emerald-50 text-emerald-600 ring-emerald-200",
  "Refusé": "bg-rose-50 text-rose-600 ring-rose-200",
  "Terminé": "bg-slate-100 text-slate-500 ring-slate-200",
};

export function PhotographersView({ photographers, matches }: { photographers: PhotographerRow[]; matches: MatchOption[] }) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [rate, setRate] = useState("100");
  const [assign, setAssign] = useState<Record<string, string>>({});

  function copyLink(p: PhotographerRow) {
    const url = `${window.location.origin}/photographe/${p.portalToken}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(p.id);
      setTimeout(() => setCopied((c) => (c === p.id ? null : c)), 1800);
    });
  }

  function add() {
    if (!name.trim()) return;
    start(async () => {
      await createPhotographer({ name, ratePerMatch: Number(rate) || 100 });
      setName(""); setRate("100"); setAdding(false);
    });
  }

  return (
    <div className="space-y-5">
      {/* Ajout */}
      <div className="card soft-shadow p-4">
        {adding ? (
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-[180px] flex-1">
              <span className="mb-1 block text-[11px] font-medium text-slate-500">Nom du photographe</span>
              <input value={name} autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }}
                placeholder="ex. Yoan" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400" />
            </label>
            <label className="w-32">
              <span className="mb-1 block text-[11px] font-medium text-slate-500">Tarif / match</span>
              <input type="number" value={rate} onChange={(e) => setRate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400" />
            </label>
            <button onClick={add} disabled={pending || !name.trim()}
              className="rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Créer</button>
            <button onClick={() => setAdding(false)} className="px-2 py-2 text-sm text-slate-400 hover:text-slate-600">Annuler</button>
          </div>
        ) : (
          <button onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700">
            <Plus size={15} /> Ajouter un photographe
          </button>
        )}
      </div>

      {photographers.length === 0 && (
        <p className="py-10 text-center text-sm text-slate-400">Aucun photographe pour l&apos;instant.</p>
      )}

      {photographers.map((p) => {
        const accepted = p.matches.filter((m) => m.photographerStatus === "Accepté");
        const totalDue = accepted.filter((m) => !m.paid).reduce((s, m) => s + m.fee, 0);
        const free = matches.filter((m) => !m.photographerId);
        return (
          <div key={p.id} className="card soft-shadow p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Camera size={19} /></span>
                <div>
                  <p className="text-[15px] font-semibold text-slate-800">{p.name}</p>
                  <p className="text-xs text-slate-400">
                    {accepted.length} match{accepted.length > 1 ? "s" : ""} · {fmtMoney(p.ratePerMatch)}/match
                    {totalDue > 0 && <span className="ml-1 font-medium text-amber-600">· {fmtMoney(totalDue)} à payer</span>}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => copyLink(p)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">
                  {copied === p.id ? <><Check size={13} className="text-emerald-600" /> Copié</> : <><Link2 size={13} /> Lien du portail</>}
                </button>
                <button onClick={() => { if (confirm(`Supprimer ${p.name} ?`)) start(() => deletePhotographer(p.id) as never); }}
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={15} /></button>
              </div>
            </div>

            {/* Envoyer une demande de match */}
            {free.length > 0 && (
              <div className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-slate-50 p-3">
                <label className="min-w-[200px] flex-1">
                  <span className="mb-1 block text-[11px] font-medium text-slate-500">Envoyer une demande de match</span>
                  <select value={assign[p.id] ?? ""} onChange={(e) => setAssign((a) => ({ ...a, [p.id]: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-brand-400">
                    <option value="">— choisir un match —</option>
                    {free.map((m) => (
                      <option key={m.id} value={m.id}>
                        {(m.date ? new Date(m.date).toLocaleDateString("fr-CA", { day: "numeric", month: "short" }) : "sans date")} · {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button onClick={() => { const mid = assign[p.id]; if (mid) start(async () => { await invitePhotographerToMatch(mid, p.id); setAssign((a) => ({ ...a, [p.id]: "" })); }); }}
                  disabled={pending || !assign[p.id]}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40">
                  <Send size={14} /> Envoyer
                </button>
              </div>
            )}

            {/* Ses matchs */}
            {p.matches.length > 0 && (
              <div className="mt-3 divide-y divide-[var(--line)] overflow-hidden rounded-lg border border-[var(--line)]">
                {p.matches.map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${BADGE[m.photographerStatus] ?? BADGE["Terminé"]}`}>
                      {m.photographerStatus}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-slate-700">{m.name}</span>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {m.date ? new Date(m.date).toLocaleDateString("fr-CA", { day: "numeric", month: "short" }) : "sans date"}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-slate-700">{fmtMoney(m.fee)}</span>
                    <button onClick={() => start(() => setPhotographerPaid(m.id, !m.paid) as never)} disabled={pending}
                      title={m.paid ? "Payé — cliquer pour annuler" : "Marquer comme payé"}
                      className={`shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                        m.paid ? "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200" : "bg-amber-50 text-amber-600 ring-1 ring-amber-200 hover:bg-amber-100"}`}>
                      <Wallet size={11} /> {m.paid ? "Payé" : "À payer"}
                    </button>
                    <button onClick={() => start(() => invitePhotographerToMatch(m.id, null) as never)} disabled={pending}
                      title="Retirer ce match" className="shrink-0 rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
