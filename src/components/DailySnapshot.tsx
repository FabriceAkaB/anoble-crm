"use client";

import { useRef, useState, useTransition } from "react";
import { domToBlob } from "modern-screenshot";
import { fmtMoney } from "@/lib/pricing";
import { setDailyFilming, getSnapshot } from "@/lib/actions";
import { VIDEO_TYPES, TONE_PILL, Tone } from "@/lib/constants";
import {
  DollarSign, ShoppingCart, Truck, Send, MessageCircle, Inbox, Video,
  Camera, Users, Download, Copy, Check, ChevronLeft, ChevronRight, CalendarDays,
} from "lucide-react";

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function shiftDay(dayStr: string, delta: number) {
  const d = new Date(dayStr + "T12:00:00");
  d.setDate(d.getDate() + delta);
  return ymd(d);
}

export type SnapshotData = {
  day: string;
  revenue: number;
  orders: number;
  deliveries: number;
  outreach: number;
  followups: number;
  leads: number;
  videosTotal: number;
  videosByType: Record<string, number>;
  videos?: { id: string; type: string }[];
  filmedByMe: boolean;
  filmedByPhotographer: boolean;
};

function videoTone(type: string): Tone {
  const m = VIDEO_TYPES.find((v) => v.value.toLowerCase() === type.toLowerCase());
  return m ? m.tone : "gray";
}

export function DailySnapshot({ data: initial }: { data: SnapshotData }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [pending, start] = useTransition();
  const [loading, startLoad] = useTransition();
  const [data, setData] = useState(initial);
  const [day, setDay] = useState(initial.day);
  const [me, setMe] = useState(initial.filmedByMe);
  const [photog, setPhotog] = useState(initial.filmedByPhotographer);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const todayStr = ymd(new Date());
  const dateLabel = new Date(day + "T12:00:00").toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  function flash(msg: string) { setToast(msg); setTimeout(() => setToast(null), 2500); }

  function goToDay(newDay: string) {
    if (!newDay || newDay === day) return;
    setDay(newDay);
    startLoad(async () => {
      const d = await getSnapshot(newDay);
      setData(d);
      setMe(d.filmedByMe);
      setPhotog(d.filmedByPhotographer);
    });
  }

  function toggleMe() {
    const v = !me; setMe(v);
    start(() => setDailyFilming(day, { filmedByMe: v }) as never);
  }
  function togglePhotog() {
    const v = !photog; setPhotog(v);
    start(() => setDailyFilming(day, { filmedByPhotographer: v }) as never);
  }

  async function render(): Promise<Blob | null> {
    if (!cardRef.current) return null;
    return domToBlob(cardRef.current, { scale: 2, backgroundColor: "#ffffff" });
  }

  async function download() {
    setBusy(true);
    try {
      const blob = await render();
      if (!blob) throw new Error("no blob");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `anoble-${data.day}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      flash("📥 Image téléchargée");
    } catch { flash("❌ Échec du téléchargement"); }
    finally { setBusy(false); }
  }

  async function copy() {
    setBusy(true);
    try {
      const blob = await render();
      if (!blob) throw new Error("no blob");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      flash("📋 Image copiée");
    } catch { flash("❌ Copie impossible (navigateur)"); }
    finally { setBusy(false); }
  }

  const videoTypes = Object.entries(data.videosByType).sort((a, b) => b[1] - a[1]);

  return (
    <div className="card soft-shadow p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-500">Snapshot du jour</h2>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sélecteur de date */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
            <button onClick={() => goToDay(shiftDay(day, -1))} disabled={loading} title="Jour précédent"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600 disabled:opacity-50"><ChevronLeft size={15} /></button>
            <label className="relative flex cursor-pointer items-center gap-1.5 px-1.5 text-xs font-medium text-slate-600">
              <CalendarDays size={13} className="text-slate-400" />
              <span className="capitalize">{new Date(day + "T12:00:00").toLocaleDateString("fr-CA", { day: "numeric", month: "short", year: "numeric" })}</span>
              <input type="date" value={day} max={todayStr} onChange={(e) => goToDay(e.target.value)}
                onClick={(e) => { try { (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.(); } catch { /* ignore */ } }}
                className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
            <button onClick={() => goToDay(shiftDay(day, 1))} disabled={loading || day >= todayStr} title="Jour suivant"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600 disabled:opacity-40"><ChevronRight size={15} /></button>
          </div>
          {day !== todayStr && (
            <button onClick={() => goToDay(todayStr)} disabled={loading}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-brand-600 transition hover:bg-brand-50 disabled:opacity-50">Aujourd&apos;hui</button>
          )}

          <button onClick={copy} disabled={busy || loading} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">
            <Copy size={14} /> Copier
          </button>
          <button onClick={download} disabled={busy || loading} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50">
            <Download size={14} /> Télécharger
          </button>
        </div>
      </div>

      {/* Carte capturée en image */}
      <div ref={cardRef} className={`mx-auto w-full max-w-[520px] rounded-2xl bg-white p-5 transition-opacity ${loading ? "opacity-50" : ""}`} style={{ boxShadow: "0 1px 3px rgba(15,23,42,.08)" }}>
        <div className="mb-4 flex items-end justify-between border-b border-slate-100 pb-3">
          <div>
            <p className="text-lg font-bold tracking-tight text-slate-900">anoble</p>
            <p className="text-xs font-medium capitalize text-slate-500">{dateLabel}</p>
          </div>
          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">Résumé du jour</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Tile icon={<DollarSign size={15} />} tint="emerald" label="Argent généré" value={fmtMoney(data.revenue)} />
          <Tile icon={<ShoppingCart size={15} />} tint="brand" label="Commandes" value={String(data.orders)} />
          <Tile icon={<Truck size={15} />} tint="teal" label="Livraisons envoyées" value={String(data.deliveries)} />
          <Tile icon={<Video size={15} />} tint="pink" label="Vidéos postées" value={String(data.videosTotal)}
            sub={videoTypes.length ? videoTypes.map(([t, n]) => `${t} ${n}`).join(" · ") : undefined} />
          <Tile icon={<Send size={15} />} tint="violet" label="Contacts envoyés" value={String(data.outreach)} />
          <Tile icon={<MessageCircle size={15} />} tint="sky" label="Relances" value={String(data.followups)} />
        </div>

        <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
          <Inbox size={15} className="text-slate-400" />
          <span className="text-xs text-slate-500">Leads entrants reçus</span>
          <span className="ml-auto text-sm font-bold text-slate-800">{data.leads}</span>
        </div>

        {/* Filmé aujourd'hui */}
        <div className="mt-3 border-t border-slate-100 pt-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Tournage aujourd&apos;hui</p>
          <div className="flex flex-wrap gap-2">
            <FilmToggle on={me} onClick={toggleMe} disabled={pending} icon={<Camera size={14} />} label="J'ai filmé" />
            <FilmToggle on={photog} onClick={togglePhotog} disabled={pending} icon={<Users size={14} />} label="Un photographe a filmé" />
          </div>
        </div>
      </div>

      {toast && <p className="mt-2 text-center text-xs font-medium text-slate-500">{toast}</p>}
    </div>
  );
}

const TINTS: Record<string, string> = {
  brand: "bg-brand-50 text-brand-600",
  emerald: "bg-emerald-50 text-emerald-600",
  teal: "bg-teal-50 text-teal-600",
  pink: "bg-pink-50 text-pink-600",
  violet: "bg-violet-50 text-violet-600",
  sky: "bg-sky-50 text-sky-600",
};

function Tile({ icon, tint, label, value, sub }: { icon: React.ReactNode; tint: string; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-2.5">
      <div className="flex items-center gap-2">
        <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${TINTS[tint]}`}>{icon}</span>
        <span className="text-[11px] font-medium leading-tight text-slate-500">{label}</span>
      </div>
      <p className="mt-1.5 text-[22px] font-bold leading-none tracking-tight text-slate-900">{value}</p>
      {sub && <p className="mt-1 truncate text-[10px] text-slate-400">{sub}</p>}
    </div>
  );
}

function FilmToggle({ on, onClick, disabled, icon, label }: { on: boolean; onClick: () => void; disabled: boolean; icon: React.ReactNode; label: string }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition disabled:opacity-60 ${
        on ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-white text-slate-500 ring-slate-200 hover:bg-slate-50"
      }`}>
      {on ? <Check size={14} /> : icon} {label}
    </button>
  );
}
