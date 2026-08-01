"use client";

import { useState, useTransition } from "react";
import { Modal, Field, inputCls, Btn } from "./Modal";
import { addIncome, deleteIncome } from "@/lib/actions";
import { fmtMoney } from "@/lib/pricing";
import { Plus, Trash2, Landmark, FileSignature, Coins, Wallet } from "lucide-react";

export type IncomeLite = { id: string; amount: number; date: string; type: string; source: string | null };

const TYPES = ["Gouvernement", "Contrat", "Autre"];
function typeIcon(t: string) {
  if (t === "Gouvernement") return <Landmark size={14} />;
  if (t === "Contrat") return <FileSignature size={14} />;
  return <Coins size={14} />;
}
function typeTint(t: string) {
  if (t === "Gouvernement") return "bg-sky-50 text-sky-600 ring-sky-200";
  if (t === "Contrat") return "bg-violet-50 text-violet-600 ring-violet-200";
  return "bg-amber-50 text-amber-600 ring-amber-200";
}
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function IncomeManager({ incomes }: { incomes: IncomeLite[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayStr());
  const [type, setType] = useState("Gouvernement");
  const [source, setSource] = useState("");

  const total = incomes.reduce((s, i) => s + i.amount, 0);

  function submit() {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return;
    start(async () => {
      await addIncome({ amount: n, date, type, source });
      setAmount(""); setSource(""); setType("Gouvernement"); setDate(todayStr()); setOpen(false);
    });
  }

  return (
    <div className="card soft-shadow p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Wallet size={18} /></span>
          <div>
            <h2 className="text-[14px] font-semibold text-slate-800">Revenus hors match</h2>
            <p className="text-[11px] text-slate-400">Bonus gouvernement, contrat, gros paiement unique — compté dans tes revenus &amp; objectifs</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {incomes.length > 0 && <span className="text-sm font-bold text-emerald-600">{fmtMoney(total)}</span>}
          <Btn onClick={() => setOpen(true)}><Plus size={15} /> Ajouter</Btn>
        </div>
      </div>

      {incomes.length > 0 && (
        <div className="divide-y divide-[var(--line)] overflow-hidden rounded-lg border border-[var(--line)]">
          {incomes.map((i) => (
            <div key={i.id} className="flex items-center gap-3 px-3 py-2 hover:bg-slate-50/60">
              <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${typeTint(i.type)}`}>{typeIcon(i.type)} {i.type}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-slate-600">{i.source || <span className="text-slate-400">—</span>}</span>
              <span className="shrink-0 text-xs text-slate-400">{new Date(i.date).toLocaleDateString("fr-CA", { day: "numeric", month: "short", year: "numeric" })}</span>
              <span className="shrink-0 text-sm font-semibold text-slate-800">{fmtMoney(i.amount)}</span>
              <button onClick={() => start(() => deleteIncome(i.id) as never)} disabled={pending}
                className="shrink-0 rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Ajouter un revenu hors match"
        footer={<><Btn variant="ghost" onClick={() => setOpen(false)}>Annuler</Btn><Btn onClick={submit} disabled={pending || !(Number(amount) > 0)}><Plus size={15} /> Ajouter</Btn></>}>
        <div className="space-y-3">
          <Field label="Montant *">
            <input type="number" min={0} step={1} autoFocus value={amount} onChange={(e) => setAmount(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") submit(); }} placeholder="ex. 1500" className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type">
              <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Date">
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </Field>
          </div>
          <Field label="Source / note (optionnel)">
            <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="ex. Subvention CNESST, contrat photo corpo…" className={inputCls} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
