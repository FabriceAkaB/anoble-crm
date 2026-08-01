"use client";

import { useState, useTransition, useRef } from "react";
import { useRouter } from "next/navigation";
import { Modal, Field, inputCls, Btn } from "./Modal";
import { createMatch } from "@/lib/actions";
import { parseRoster, RosterPlayer } from "@/lib/parseRoster";
import { MATCH_STATUSES } from "@/lib/constants";
import { Plus, Upload, Check, X, Users } from "lucide-react";

export function NewMatchButton({ photographers }: { photographers: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [roster, setRoster] = useState<RosterPlayer[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [fileName, setFileName] = useState("");
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  function reset() { setOpen(false); setRoster([]); setTotal(null); setFileName(""); }

  function onCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    setFileName(f.name);
    const reader = new FileReader();
    reader.onload = () => { const { players, totalPhotos } = parseRoster(reader.result as string); setRoster(players); setTotal(totalPhotos); };
    reader.readAsText(f);
  }

  const teams = Array.from(new Set(roster.map((p) => p.team).filter(Boolean))) as string[];

  return (
    <>
      <Btn onClick={() => setOpen(true)}><Plus size={16} /> Nouveau match</Btn>
      <Modal open={open} onClose={reset} title="Nouveau match">
        <form
          id="new-match"
          action={(fd) => start(async () => { const id = await createMatch(fd, roster); reset(); router.push(`/matches/${id}`); })}
          className="space-y-3"
        >
          <Field label="Nom du match *">
            <input name="name" required placeholder="ex. Trident U19 vs Rousillon" className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Équipe"><input name="team" placeholder="Trident" className={inputCls} /></Field>
            <Field label="Adversaire"><input name="opponent" placeholder="Rousillon" className={inputCls} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date & heure"><input name="date" type="datetime-local" className={inputCls} /></Field>
            <Field label="Compétition"><input name="competition" placeholder="U19 Élite" className={inputCls} /></Field>
          </div>
          <Field label="Lieu"><input name="location" placeholder="Stade / ville" className={inputCls} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Statut">
              <select name="status" className={inputCls} defaultValue="Scheduled">
                {MATCH_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </Field>
            <Field label="Photographe">
              <select name="photographerId" className={inputCls}>
                <option value="">—</option>
                {photographers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Notes"><textarea name="notes" rows={2} className={inputCls} /></Field>
        </form>

        {/* CSV import */}
        <div className="mt-4">
          <p className="mb-1 text-xs font-medium text-slate-500">Importer les joueurs (CSV)</p>
          {roster.length === 0 ? (
            <button onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/50 py-3 text-sm font-medium text-slate-500 transition hover:border-brand-300 hover:bg-brand-50/30">
              <Upload size={15} /> Choisir le fichier CSV (Équipe ; joueur ; nb photos)
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-sm">
              <Check size={16} className="text-emerald-600" />
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <Users size={14} className="text-slate-400" /> {roster.length} joueurs
                {teams.length > 0 && <span className="text-slate-400">· {teams.join(", ")}</span>}
                {total != null && <span className="text-slate-400">· {total.toLocaleString("fr-CA")} photos</span>}
              </span>
              <button onClick={() => { setRoster([]); setTotal(null); setFileName(""); }} className="ml-auto rounded p-1 text-slate-400 hover:bg-white hover:text-slate-600"><X size={15} /></button>
            </div>
          )}
          {fileName && roster.length === 0 && <p className="mt-1 text-xs text-rose-500">Aucun joueur détecté dans « {fileName} ». Vérifie le format.</p>}
          <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" onChange={onCsv} className="hidden" />
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Btn variant="ghost" onClick={reset}>Annuler</Btn>
          <Btn type="submit" form="new-match" disabled={pending}>{pending ? "Création…" : roster.length ? `Créer + ${roster.length} joueurs` : "Créer le match"}</Btn>
        </div>
      </Modal>
    </>
  );
}
