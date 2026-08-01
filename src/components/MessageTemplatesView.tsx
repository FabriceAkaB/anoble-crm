"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { Copy, Check, Plus, Trash2, Zap, Pencil } from "lucide-react";
import { Modal } from "@/components/Modal";
import { Empty } from "@/components/ui";
import {
  TEMPLATE_CATEGORIES, TEMPLATE_VARS, categoryLabel, fillMessageTemplate,
} from "@/lib/messageTemplates";
import { createMessageTemplate, updateMessageTemplate, deleteMessageTemplate } from "@/lib/actions";

type Template = { id: string; title: string; category: string; body: string; usedCount: number };

// Aperçu avec un joueur fictif pour visualiser les variables remplies.
const SAMPLE = { prenom: "Benjamin", nom: "Massaro", nomComplet: "Benjamin Massaro", numero: "15", nbPhotos: 220, prix: 45 };

const CAT_TONES: Record<string, string> = {
  accroche: "bg-sky-50 text-sky-700 border-sky-200",
  offre: "bg-brand-50 text-brand-700 border-brand-200",
  paiement: "bg-emerald-50 text-emerald-700 border-emerald-200",
  livraison: "bg-teal-50 text-teal-700 border-teal-200",
  relance: "bg-amber-50 text-amber-700 border-amber-200",
  objection: "bg-rose-50 text-rose-700 border-rose-200",
  english: "bg-indigo-50 text-indigo-700 border-indigo-200",
  autre: "bg-slate-50 text-slate-600 border-slate-200",
};

function VarChips({ onInsert }: { onInsert: (v: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] text-slate-400">Variables :</span>
      {TEMPLATE_VARS.map((v) => (
        <button
          key={v.key} type="button" onClick={() => onInsert(v.key)} title={v.hint}
          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
        >
          {v.key}
        </button>
      ))}
    </div>
  );
}

function TemplateEditor({
  initial, onSave, onCancel, saving,
}: {
  initial: { title: string; category: string; body: string };
  onSave: (t: { title: string; category: string; body: string }) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [title, setTitle] = useState(initial.title);
  const [category, setCategory] = useState(initial.category);
  const [body, setBody] = useState(initial.body);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  function insertVar(v: string) {
    const el = bodyRef.current;
    if (!el) { setBody((b) => b + v); return; }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + v + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = start + v.length; });
  }

  const preview = useMemo(() => fillMessageTemplate(body, SAMPLE), [body]);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <div>
          <label className="mb-1 block text-[12px] font-medium text-slate-500">Titre du raccourci</label>
          <input
            value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex. Offre pack complet"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-medium text-slate-500">Catégorie</label>
          <select
            value={category} onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
          >
            {TEMPLATE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="mb-1 block text-[12px] font-medium text-slate-500">Message</label>
        <textarea
          ref={bodyRef} value={body} onChange={(e) => setBody(e.target.value)} rows={7}
          placeholder={"Salut {prenom} ! J'ai tes photos du match…"}
          className="w-full resize-y rounded-lg border border-slate-200 bg-white p-3 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
        />
        <div className="mt-2"><VarChips onInsert={insertVar} /></div>
      </div>
      {body.includes("{") && (
        <div>
          <p className="mb-1 text-[12px] font-medium text-slate-500">Aperçu (joueur exemple — Benjamin #15, 220 photos, 45$)</p>
          <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-[13px] text-slate-700">{preview}</pre>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Annuler</button>
        <button
          onClick={() => onSave({ title, category, body })}
          disabled={saving || !title.trim() || !body.trim()}
          className="rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
        >
          {saving ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </div>
  );
}

export function MessageTemplatesView({ templates }: { templates: Template[] }) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const byCategory = useMemo(() => {
    const map = new Map<string, Template[]>();
    for (const c of TEMPLATE_CATEGORIES) map.set(c.value, []);
    for (const t of templates) {
      if (!map.has(t.category)) map.set(t.category, []);
      map.get(t.category)!.push(t);
    }
    return [...map.entries()].filter(([, list]) => list.length > 0);
  }, [templates]);

  function copy(t: Template) {
    navigator.clipboard.writeText(t.body).then(() => {
      setCopiedId(t.id);
      setTimeout(() => setCopiedId((c) => (c === t.id ? null : c)), 1500);
    });
  }

  const editing = editingId ? templates.find((t) => t.id === editingId) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50/60 px-3.5 py-2.5 text-[13px] text-brand-800">
          <Zap size={15} className="shrink-0 text-brand-600" />
          <span>
            Ces raccourcis apparaissent dans l&apos;extension Instagram (bouton 💬). Les variables comme{" "}
            <code className="rounded bg-white/70 px-1 font-mono text-[11.5px]">{"{prenom}"}</code> sont remplies automatiquement avec la fiche du joueur.
          </span>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          <Plus size={16} /> Nouveau raccourci
        </button>
      </div>

      {templates.length === 0 && <Empty>Aucun raccourci — crée ton premier message type.</Empty>}

      {byCategory.map(([cat, list]) => (
        <section key={cat}>
          <h2 className="mb-2 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-slate-400">
            {categoryLabel(cat)}
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium normal-case text-slate-500">{list.length}</span>
          </h2>
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {list.map((t) => (
              <div key={t.id} className="card soft-shadow group flex flex-col p-4">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-slate-800">{t.title}</p>
                    <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${CAT_TONES[t.category] || CAT_TONES.autre}`}>
                      {categoryLabel(t.category)}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 opacity-0 transition group-hover:opacity-100">
                    <button onClick={() => setEditingId(t.id)} title="Modifier"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={15} /></button>
                    <button
                      onClick={() => { if (confirm(`Supprimer « ${t.title} » ?`)) startTransition(() => deleteMessageTemplate(t.id)); }}
                      title="Supprimer" className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    ><Trash2 size={15} /></button>
                  </div>
                </div>
                <pre className="mb-3 max-h-40 flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 text-[12.5px] leading-relaxed text-slate-600">{t.body}</pre>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">{t.usedCount > 0 ? `Utilisé ${t.usedCount}×` : "Jamais utilisé"}</span>
                  <button
                    onClick={() => copy(t)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      copiedId === t.id
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                    }`}
                  >
                    {copiedId === t.id ? <><Check size={13} /> Copié</> : <><Copy size={13} /> Copier</>}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <Modal open={creating} onClose={() => setCreating(false)} title="Nouveau raccourci">
        <TemplateEditor
          initial={{ title: "", category: "accroche", body: "" }}
          saving={pending}
          onCancel={() => setCreating(false)}
          onSave={(v) => startTransition(async () => { await createMessageTemplate(v); setCreating(false); })}
        />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditingId(null)} title="Modifier le raccourci">
        {editing && (
          <TemplateEditor
            initial={{ title: editing.title, category: editing.category, body: editing.body }}
            saving={pending}
            onCancel={() => setEditingId(null)}
            onSave={(v) => startTransition(async () => { await updateMessageTemplate(editing.id, v); setEditingId(null); })}
          />
        )}
      </Modal>
    </div>
  );
}
