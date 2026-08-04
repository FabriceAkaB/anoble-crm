"use client";

import { useState, useMemo, useTransition } from "react";
import { VIDEO_TYPES, TONE_PILL, Tone } from "@/lib/constants";
import { addVideoPost, deleteVideoPost, getVideosForDay } from "@/lib/actions";
import { Plus, X, Video, ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";

export type VideoLite = { id: string; type: string };

function videoTone(type: string): Tone {
  const m = VIDEO_TYPES.find((v) => v.value.toLowerCase() === type.toLowerCase());
  return m ? m.tone : "gray";
}
function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function shiftDay(dayStr: string, delta: number) {
  const d = new Date(dayStr + "T12:00:00");
  d.setDate(d.getDate() + delta);
  return ymd(d);
}

export function VideoCounter({ videos: initialVideos, usedTypes }: { videos: VideoLite[]; usedTypes: string[] }) {
  const [pending, start] = useTransition();
  const [loading, startLoad] = useTransition();
  const [custom, setCustom] = useState("");
  const todayStr = ymd(new Date());
  const [day, setDay] = useState(todayStr);
  const [videos, setVideos] = useState<VideoLite[]>(initialVideos);

  const isToday = day === todayStr;
  const dayLabel = isToday ? "aujourd'hui" : "le " + new Date(day + "T12:00:00").toLocaleDateString("fr-CA", { day: "numeric", month: "long" });

  async function refresh(d: string) {
    const rows = await getVideosForDay(d);
    setVideos(rows);
  }

  function goToDay(newDay: string) {
    if (!newDay || newDay === day) return;
    setDay(newDay);
    startLoad(() => refresh(newDay));
  }

  const byType = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of videos) m.set(v.type, (m.get(v.type) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [videos]);

  const quick = useMemo(() => {
    const base = VIDEO_TYPES.map((t) => t.value);
    const extra = usedTypes.filter((t) => !base.some((b) => b.toLowerCase() === t.toLowerCase()));
    return [...base, ...extra];
  }, [usedTypes]);

  function add(type: string) {
    const t = type.trim();
    if (!t) return;
    setCustom("");
    start(async () => { await addVideoPost(t, day); await refresh(day); });
  }
  function remove(id: string) {
    start(async () => { await deleteVideoPost(id); await refresh(day); });
  }

  return (
    <div className="card soft-shadow p-4">
      {/* Sélecteur de date */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
          <button onClick={() => goToDay(shiftDay(day, -1))} disabled={loading} title="Jour précédent"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600 disabled:opacity-50"><ChevronLeft size={15} /></button>
          <label className="relative flex cursor-pointer items-center gap-1.5 px-1.5 text-xs font-medium text-slate-600">
            <CalendarDays size={13} className="text-slate-400" />
            <span className="capitalize">{new Date(day + "T12:00:00").toLocaleDateString("fr-CA", { weekday: "short", day: "numeric", month: "short" })}</span>
            <input type="date" value={day} max={todayStr} onChange={(e) => goToDay(e.target.value)}
              onClick={(e) => { try { (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.(); } catch { /* ignore */ } }}
              className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
          <button onClick={() => goToDay(shiftDay(day, 1))} disabled={loading || day >= todayStr} title="Jour suivant"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600 disabled:opacity-40"><ChevronRight size={15} /></button>
        </div>
        {!isToday && (
          <button onClick={() => goToDay(todayStr)} disabled={loading}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-brand-600 transition hover:bg-brand-50 disabled:opacity-50">Aujourd&apos;hui</button>
        )}
        <span className="text-xs text-slate-400">Rattrape les jours oubliés en changeant la date</span>
      </div>

      <div className={`flex flex-wrap items-center gap-x-4 gap-y-3 transition-opacity ${loading ? "opacity-50" : ""}`}>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Video size={20} /></span>
          <div>
            <p className="text-[26px] font-bold leading-none tracking-tight text-slate-900">{videos.length}</p>
            <p className="text-xs text-slate-500">vidéo{videos.length > 1 ? "s" : ""} postée{videos.length > 1 ? "s" : ""} {dayLabel}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {byType.map(([type, n]) => (
            <span key={type} className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${TONE_PILL[videoTone(type)]}`}>{type} · {n}</span>
          ))}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {quick.map((t) => (
            <button key={t} onClick={() => add(t)} disabled={pending}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50">
              <Plus size={13} /> {t}
            </button>
          ))}
          <input value={custom} onChange={(e) => setCustom(e.target.value)} list="video-types"
            onKeyDown={(e) => { if (e.key === "Enter") add(custom); }}
            placeholder="Nouveau type…"
            className="w-28 rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-brand-400" />
          <datalist id="video-types">{quick.map((t) => <option key={t} value={t} />)}</datalist>
          {custom.trim() && <button onClick={() => add(custom)} disabled={pending} className="rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Ajouter</button>}
        </div>
      </div>

      {videos.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {videos.map((v) => (
            <span key={v.id} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${TONE_PILL[videoTone(v.type)]}`}>
              {v.type}
              <button onClick={() => remove(v.id)} disabled={pending} className="opacity-60 hover:opacity-100"><X size={11} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
