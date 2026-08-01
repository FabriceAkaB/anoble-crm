"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { X, Pencil, Share2, ChevronDown, Trash2, Check, CheckCircle2, RotateCcw, EyeOff, Eye } from "lucide-react";
import { Field, inputCls, Btn } from "./Modal";
import { updateMatch, deleteMatch, setMatchStatus, setMatchCountRevenue } from "@/lib/actions";
import { MATCH_STATUSES } from "@/lib/constants";

type MatchData = {
  id: string; name: string; team: string | null; opponent: string | null; competition: string | null;
  location: string | null; date: string | null; status: string; totalPhotos: number | null;
  driveLink: string | null; storageLink: string | null; catalogLink: string | null; notes: string | null;
  countRevenue: boolean;
};

export function MatchHeaderActions({ match }: { match: MatchData }) {
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function share() {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function save(fd: FormData) {
    start(async () => {
      await updateMatch(match.id, {
        name: fd.get("name"),
        team: (fd.get("team") as string) || null,
        opponent: (fd.get("opponent") as string) || null,
        competition: (fd.get("competition") as string) || null,
        location: (fd.get("location") as string) || null,
        date: fd.get("date") ? new Date(fd.get("date") as string) : null,
        totalPhotos: fd.get("totalPhotos") ? Number(fd.get("totalPhotos")) : null,
        driveLink: (fd.get("driveLink") as string) || null,
        storageLink: (fd.get("storageLink") as string) || null,
        catalogLink: (fd.get("catalogLink") as string) || null,
        notes: (fd.get("notes") as string) || null,
      });
      setEditing(false);
    });
  }

  const dtLocal = match.date ? new Date(match.date).toISOString().slice(0, 16) : "";

  return (
    <div className="flex items-center gap-2">
      <Btn variant="ghost" onClick={() => setEditing(true)}><Pencil size={15} /> Modifier</Btn>
      <Btn variant="ghost" onClick={share}>{copied ? <><Check size={15} /> Copié</> : <><Share2 size={15} /> Partager</>}</Btn>
      <div className="relative" ref={menuRef}>
        <Btn onClick={() => setMenu((m) => !m)}>Actions <ChevronDown size={14} /></Btn>
        {menu && (
          <div className="absolute right-0 z-30 mt-1 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 pop-shadow fade-up">
            <button onClick={() => { setMenu(false); setEditing(true); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-50"><Pencil size={14} /> Modifier le match</button>
            {match.status === "Completed" ? (
              <button onClick={() => { setMenu(false); start(() => setMatchStatus(match.id, "Sales Active")); }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-50"><RotateCcw size={14} /> Rouvrir la vente</button>
            ) : (
              <button onClick={() => { setMenu(false); if (confirm("Clôturer la vente ? Les joueurs non payés de ce match ne seront plus dans les relances et le potentiel passe à 0.")) start(() => setMatchStatus(match.id, "Completed")); }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-emerald-700 hover:bg-emerald-50"><CheckCircle2 size={14} /> Clôturer la vente</button>
            )}
            <button onClick={() => { setMenu(false); start(() => setMatchCountRevenue(match.id, !match.countRevenue)); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-50">
              {match.countRevenue ? <><EyeOff size={14} /> Exclure des revenus</> : <><Eye size={14} /> Inclure dans les revenus</>}
            </button>
            <div className="my-1 border-t border-slate-100" />
            <button onClick={() => { if (confirm("Supprimer ce match et tous ses joueurs ? Cette action est irréversible.")) start(() => { deleteMatch(match.id); router.push("/matches"); }); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50"><Trash2 size={14} /> Supprimer le match</button>
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-8">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setEditing(false)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white pop-shadow fade-up">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3.5">
              <h3 className="text-[15px] font-semibold text-slate-900">Modifier le match</h3>
              <button onClick={() => setEditing(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <form id="edit-match" action={save} className="max-h-[70vh] space-y-3 overflow-y-auto px-5 py-4">
              <Field label="Nom"><input name="name" defaultValue={match.name} className={inputCls} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Équipe"><input name="team" defaultValue={match.team ?? ""} className={inputCls} /></Field>
                <Field label="Adversaire"><input name="opponent" defaultValue={match.opponent ?? ""} className={inputCls} /></Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date & heure"><input name="date" type="datetime-local" defaultValue={dtLocal} className={inputCls} /></Field>
                <Field label="Compétition"><input name="competition" defaultValue={match.competition ?? ""} className={inputCls} /></Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Lieu"><input name="location" defaultValue={match.location ?? ""} className={inputCls} /></Field>
                <Field label="Total photos"><input name="totalPhotos" type="number" defaultValue={match.totalPhotos ?? ""} className={inputCls} /></Field>
              </div>
              <Field label="Lien Google Drive"><input name="driveLink" defaultValue={match.driveLink ?? ""} className={inputCls} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Stockage Wasabi"><input name="storageLink" defaultValue={match.storageLink ?? ""} className={inputCls} /></Field>
                <Field label="Catalogue Lightroom"><input name="catalogLink" defaultValue={match.catalogLink ?? ""} className={inputCls} /></Field>
              </div>
              <Field label="Notes"><textarea name="notes" rows={2} defaultValue={match.notes ?? ""} className={inputCls} /></Field>
              <div className="flex justify-end gap-2 pt-1">
                <Btn variant="ghost" onClick={() => setEditing(false)}>Annuler</Btn>
                <Btn type="submit" form="edit-match" disabled={pending}>Enregistrer</Btn>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
