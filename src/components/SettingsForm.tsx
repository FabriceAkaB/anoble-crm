"use client";

import { useState, useTransition } from "react";
import { setDeliveryDelay } from "@/lib/actions";
import { Btn } from "./Modal";
import { Truck, Check } from "lucide-react";

const PRESETS = [
  { d: 1, label: "Demain" },
  { d: 2, label: "Après-demain" },
  { d: 3, label: "Dans 3 jours" },
  { d: 7, label: "Dans 1 semaine" },
];

function previewDate(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" });
}

export function SettingsForm({ initialDelay }: { initialDelay: number }) {
  const [days, setDays] = useState(initialDelay);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  function save() {
    start(async () => { await setDeliveryDelay(days); setSaved(true); setTimeout(() => setSaved(false), 2000); });
  }

  return (
    <div className="card soft-shadow max-w-xl p-5">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-800">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-600"><Truck size={16} /></span>
        Délai de livraison par défaut
      </h2>
      <p className="mt-1.5 text-sm text-slate-500">
        Quand tu encaisses une commande, sa date de livraison est fixée automatiquement à <span className="font-medium text-slate-700">aujourd'hui + ce délai</span>. Tu peux toujours la changer commande par commande.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.d} onClick={() => setDays(p.d)}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${days === p.d ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center gap-3">
        <label className="text-sm text-slate-600">Délai :</label>
        <input type="number" min={0} max={60} value={days} onChange={(e) => setDays(Math.max(0, +e.target.value))}
          className="w-20 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        <span className="text-sm text-slate-500">jour{days > 1 ? "s" : ""}</span>
      </div>

      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-500">
        Livraison prévue : <span className="font-medium capitalize text-slate-700">{previewDate(days)}</span>
      </p>

      <div className="mt-4">
        <Btn onClick={save} disabled={pending}>{saved ? <><Check size={15} /> Enregistré</> : pending ? "…" : "Enregistrer"}</Btn>
      </div>
    </div>
  );
}
