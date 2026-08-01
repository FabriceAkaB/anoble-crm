"use client";

import { useState, useMemo, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { Avatar } from "./ui";
import { Btn } from "./Modal";
import { POST_TYPES, VIDEO_TYPES, TONE_PILL, Tone } from "@/lib/constants";
import { createPost, setPostStatus, updatePost, deletePost, addVideoPost, deleteVideoPost, getVideosForDay } from "@/lib/actions";
import {
  Plus, Check, Trash2, X, Music, FolderOpen, Link2, StickyNote,
  ChevronLeft, ChevronRight, Video, CalendarDays,
} from "lucide-react";

export type PlayerLite = { id: string; name: string; jersey: string | null };
export type PostLite = {
  id: string; title: string; type: string; date: string | null; status: string; notes: string | null;
  player: { id: string; name: string; photo: string | null } | null;
};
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

export function toneForType(type: string): Tone {
  const t = type.toLowerCase();
  const m = POST_TYPES.find((s) => s.value === type || s.label.toLowerCase() === t);
  return m ? m.tone : "gray";
}
export function typeLabel(type: string): string {
  return POST_TYPES.find((s) => s.value === type)?.label ?? type;
}

const _today = new Date(); _today.setHours(0, 0, 0, 0);
function dateBadge(iso: string | null): { label: string; tone: string } | null {
  if (!iso) return null;
  const d = new Date(iso); d.setHours(0, 0, 0, 0);
  const diff = Math.round((d.getTime() - _today.getTime()) / 86400000);
  if (diff < 0) return { label: "En retard", tone: "text-rose-600 bg-rose-50 ring-rose-200" };
  if (diff === 0) return { label: "Aujourd'hui", tone: "text-brand-700 bg-brand-50 ring-brand-200" };
  if (diff === 1) return { label: "Demain", tone: "text-amber-700 bg-amber-50 ring-amber-200" };
  return { label: d.toLocaleDateString("fr-CA", { day: "numeric", month: "short" }), tone: "text-slate-500 bg-slate-100 ring-slate-200" };
}

function NoteText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <span className="break-words">
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" className="inline-flex items-center gap-0.5 text-brand-600 hover:underline">
            {/music|spotify|youtu|soundcloud/i.test(p) ? <Music size={11} /> : /drive|dropbox|folder|wasabi/i.test(p) ? <FolderOpen size={11} /> : <Link2 size={11} />}
            {p.replace(/^https?:\/\/(www\.)?/, "").slice(0, 28)}…
          </a>
        ) : <span key={i}>{p}</span>
      )}
    </span>
  );
}

type View = "todo" | "week" | "calendar" | "days";
const VIEW_LABELS: Record<View, string> = { todo: "À faire", week: "Semaine", calendar: "Mois", days: "Par jour" };
const DAY_NAMES = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function ContentTodo({ posts, players, videosToday, usedVideoTypes }: { posts: PostLite[]; players: PlayerLite[]; videosToday: VideoLite[]; usedVideoTypes: string[] }) {
  const [pending, start] = useTransition();
  const [view, setView] = useState<View>("todo");
  const customTypes = useMemo(
    () => Array.from(new Set(posts.map((p) => p.type).filter((t) => !POST_TYPES.some((s) => s.value === t)))),
    [posts],
  );

  return (
    <div className="space-y-5">
      <VideoCounter videos={videosToday} usedTypes={usedVideoTypes} />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-1">
          {(["todo", "calendar", "days"] as View[]).map((v) => (
            <button key={v} onClick={() => setView(v)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${v === view ? "bg-brand-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50"}`}>
              {VIEW_LABELS[v]}
            </button>
          ))}
        </div>
      </div>

      <AddBar players={players} customTypes={customTypes} />

      {view === "todo"     && <TodoView     posts={posts} players={players} pending={pending} start={start} />}
      {view === "week"     && <WeekView     posts={posts} players={players} pending={pending} start={start} />}
      {view === "calendar" && <CalendarView posts={posts} players={players} pending={pending} start={start} />}
      {view === "days"     && <DayListView  posts={posts} players={players} pending={pending} start={start} />}
    </div>
  );
}

// ─── Compteur de vidéos postées (jour sélectionnable) ──────────────────────

function VideoCounter({ videos: initialVideos, usedTypes }: { videos: VideoLite[]; usedTypes: string[] }) {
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

// ─── Todo (current behaviour) ──────────────────────────────────────────────

function TodoView({ posts, players, pending, start }: SharedProps) {
  const todo = posts
    .filter((p) => p.status !== "Posted")
    .sort((a, b) => (a.date ? new Date(a.date).getTime() : 8.6e15) - (b.date ? new Date(b.date).getTime() : 8.6e15));
  const done = posts.filter((p) => p.status === "Posted");
  return (
    <div className="space-y-5">
      <div>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-500">
          À faire <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{todo.length}</span>
        </h2>
        <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden">
          {todo.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Rien à poster — ajoute du contenu ci-dessus 👆</p>}
          {todo.map((p) => <Row key={p.id} p={p} players={players} pending={pending} start={start} />)}
        </div>
      </div>
      {done.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-400">
            Posté <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{done.length}</span>
          </h2>
          <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden opacity-70">
            {done.map((p) => <Row key={p.id} p={p} players={players} pending={pending} start={start} />)}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Week ──────────────────────────────────────────────────────────────────

function getMonday(d: Date) {
  const day = new Date(d);
  const dow = (day.getDay() + 6) % 7; // Mon=0
  day.setDate(day.getDate() - dow);
  day.setHours(0, 0, 0, 0);
  return day;
}

function WeekView({ posts, players, pending, start }: SharedProps) {
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const todayKey = new Date().toISOString().slice(0, 10);

  const days = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      return d;
    }), [weekStart]);

  const byDate = useMemo(() => {
    const m = new Map<string, PostLite[]>();
    for (const p of posts) {
      if (!p.date) continue;
      const key = new Date(p.date).toISOString().slice(0, 10);
      m.set(key, [...(m.get(key) ?? []), p]);
    }
    return m;
  }, [posts]);

  const noDate = useMemo(() => posts.filter((p) => !p.date), [posts]);

  const weekLabel = `${days[0].toLocaleDateString("fr-CA", { day: "numeric", month: "short" })} — ${days[6].toLocaleDateString("fr-CA", { day: "numeric", month: "short", year: "numeric" })}`;

  function prevWeek() { setWeekStart((w) => { const d = new Date(w); d.setDate(d.getDate() - 7); return d; }); }
  function nextWeek() { setWeekStart((w) => { const d = new Date(w); d.setDate(d.getDate() + 7); return d; }); }

  return (
    <div className="space-y-4">
      {/* Week nav */}
      <div className="flex items-center justify-between gap-3">
        <button onClick={prevWeek}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition">
          <ChevronLeft size={16} />
        </button>
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-sm font-semibold text-slate-700">{weekLabel}</span>
          <button onClick={() => setWeekStart(getMonday(new Date()))}
            className="text-[11px] font-medium text-brand-600 hover:underline">Cette semaine</button>
        </div>
        <button onClick={nextWeek}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition">
          <ChevronRight size={16} />
        </button>
      </div>

      {/* 7-column grid */}
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-slate-100 bg-slate-100" style={{ minHeight: "calc(100vh - 280px)" }}>
        {days.map((day) => {
          const key = day.toISOString().slice(0, 10);
          const dayPosts = byDate.get(key) ?? [];
          const isToday = key === todayKey;
          const isPast = key < todayKey;
          return (
            <div key={key} className={`flex flex-col bg-white ${isToday ? "bg-brand-50/40" : ""}`}>
              {/* Day header */}
              <div className={`border-b border-slate-100 px-2 py-2 ${isToday ? "bg-brand-600 text-white" : ""}`}>
                <div className={`text-[10px] font-bold uppercase tracking-wide ${isToday ? "text-brand-100" : "text-slate-400"}`}>
                  {day.toLocaleDateString("fr-CA", { weekday: "short" })}
                </div>
                <div className={`text-xl font-bold leading-tight ${isToday ? "text-white" : isPast ? "text-slate-300" : "text-slate-700"}`}>
                  {day.getDate()}
                </div>
                {dayPosts.length > 0 && (
                  <div className={`text-[10px] font-medium ${isToday ? "text-brand-200" : "text-slate-400"}`}>
                    {dayPosts.length} contenu{dayPosts.length > 1 ? "s" : ""}
                  </div>
                )}
              </div>

              {/* Posts for the day */}
              <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
                {dayPosts.map((p) => {
                  const posted = p.status === "Posted";
                  const tone = toneForType(p.type);
                  return (
                    <div key={p.id} className={`group rounded-lg p-1.5 ring-1 ring-inset transition ${TONE_PILL[tone]} ${posted ? "opacity-50" : "hover:opacity-90"}`}>
                      <div className="flex items-start gap-1.5">
                        <button
                          onClick={() => start(() => setPostStatus(p.id, posted ? "Planned" : "Posted") as never)}
                          disabled={pending}
                          className={`mt-px flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition
                            ${posted ? "border-emerald-600 bg-emerald-500 text-white" : "border-current/30 bg-white/60 hover:border-current/60"}`}>
                          {posted && <Check size={9} />}
                        </button>
                        <div className="min-w-0">
                          <div className={`text-[11px] font-medium leading-snug ${posted ? "line-through opacity-70" : ""}`}>
                            {p.title}
                          </div>
                          <div className="text-[10px] opacity-60">{typeLabel(p.type)}</div>
                          {p.player && (
                            <div className="mt-0.5 text-[10px] opacity-70 truncate">{p.player.name}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {dayPosts.length === 0 && (
                  <div className="flex h-full min-h-[60px] items-center justify-center text-[11px] text-slate-300">—</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* No-date posts */}
      {noDate.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-400">
            Sans date <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal">{noDate.length}</span>
          </h2>
          <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden">
            {noDate.map((p) => <Row key={p.id} p={p} players={players} pending={pending} start={start} />)}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Calendar (month) ──────────────────────────────────────────────────────

function CalendarView({ posts, players, pending, start }: SharedProps) {
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d; });
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const todayKey = new Date().toISOString().slice(0, 10);

  const byDate = useMemo(() => {
    const m = new Map<string, PostLite[]>();
    for (const p of posts) {
      if (!p.date) continue;
      const key = new Date(p.date).toISOString().slice(0, 10);
      m.set(key, [...(m.get(key) ?? []), p]);
    }
    return m;
  }, [posts]);

  const cells = useMemo(() => {
    const year = month.getFullYear(), mo = month.getMonth();
    const firstDow = (new Date(year, mo, 1).getDay() + 6) % 7; // Mon=0
    const daysInMonth = new Date(year, mo + 1, 0).getDate();
    const arr: (Date | null)[] = Array(firstDow).fill(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(new Date(year, mo, d));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [month]);

  const noDate = useMemo(() => posts.filter((p) => !p.date), [posts]);
  const selectedPosts = selectedKey ? (byDate.get(selectedKey) ?? []) : [];

  return (
    <div className="space-y-4">
      {/* Month nav */}
      <div className="flex items-center justify-between">
        <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition">
          <ChevronLeft size={16} />
        </button>
        <span className="text-sm font-semibold capitalize text-slate-700">
          {month.toLocaleDateString("fr-CA", { month: "long", year: "numeric" })}
        </span>
        <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition">
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Grid */}
      <div>
        <div className="mb-1 grid grid-cols-7 text-center">
          {DAY_NAMES.map((d) => <div key={d} className="text-[11px] font-medium text-slate-400 pb-1">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-slate-100 bg-slate-100">
          {cells.map((day, i) => {
            if (!day) return <div key={i} className="min-h-[130px] bg-white/60" />;
            const key = day.toISOString().slice(0, 10);
            const dayPosts = byDate.get(key) ?? [];
            const isToday = key === todayKey;
            const isSelected = key === selectedKey;
            return (
              <button key={i} onClick={() => setSelectedKey(isSelected ? null : key)}
                className={`min-h-[130px] bg-white p-1.5 text-left transition hover:bg-brand-50/50 ${isSelected ? "ring-2 ring-inset ring-brand-400" : ""}`}>
                <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold leading-none ${isToday ? "bg-brand-600 text-white" : "text-slate-500"}`}>
                  {day.getDate()}
                </span>
                <div className="mt-1 space-y-px">
                  {dayPosts.slice(0, 5).map((p) => (
                    <div key={p.id} className={`truncate rounded px-1 py-px text-[10px] leading-tight ring-1 ring-inset ${TONE_PILL[toneForType(p.type)]} ${p.status === "Posted" ? "opacity-40 line-through" : ""}`}>
                      {p.title}
                    </div>
                  ))}
                  {dayPosts.length > 5 && (
                    <div className="text-[10px] text-slate-400">+{dayPosts.length - 5} autres</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected day detail */}
      {selectedKey && (
        <div>
          <h2 className="mb-2 text-sm font-bold capitalize text-slate-600">
            {new Date(selectedKey + "T12:00:00").toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" })}
            {selectedPosts.length === 0 && <span className="ml-2 text-xs font-normal text-slate-400">— aucun contenu</span>}
          </h2>
          {selectedPosts.length > 0 && (
            <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden">
              {selectedPosts.map((p) => <Row key={p.id} p={p} players={players} pending={pending} start={start} />)}
            </div>
          )}
        </div>
      )}

      {/* No-date posts */}
      {noDate.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-400">
            Sans date <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{noDate.length}</span>
          </h2>
          <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden">
            {noDate.map((p) => <Row key={p.id} p={p} players={players} pending={pending} start={start} />)}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Day list ──────────────────────────────────────────────────────────────

function DayListView({ posts, players, pending, start }: SharedProps) {
  const todayKey = new Date().toISOString().slice(0, 10);

  const byDate = useMemo(() => {
    const m = new Map<string, PostLite[]>();
    for (const p of posts) {
      if (!p.date) continue;
      const key = new Date(p.date).toISOString().slice(0, 10);
      m.set(key, [...(m.get(key) ?? []), p]);
    }
    return new Map([...m.entries()].sort(([a], [b]) => a.localeCompare(b)));
  }, [posts]);

  const noDate = useMemo(() => posts.filter((p) => !p.date), [posts]);

  if (byDate.size === 0 && noDate.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">Aucun contenu pour l'instant.</p>;
  }

  return (
    <div className="space-y-4">
      {Array.from(byDate.entries()).map(([key, dayPosts]) => {
        const d = new Date(key + "T12:00:00");
        const isToday = key === todayKey;
        const isPast = key < todayKey;
        const label = isToday
          ? "Aujourd'hui"
          : d.toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" });
        return (
          <div key={key}>
            <h2 className={`mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide ${isPast ? "text-rose-500" : isToday ? "text-brand-600" : "text-slate-500"}`}>
              {isPast && (
                <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 ring-1 ring-rose-200">En retard</span>
              )}
              {label}
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal text-slate-400">{dayPosts.length}</span>
            </h2>
            <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden">
              {dayPosts.map((p) => <Row key={p.id} p={p} players={players} pending={pending} start={start} />)}
            </div>
          </div>
        );
      })}

      {noDate.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-400">
            Sans date <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal">{noDate.length}</span>
          </h2>
          <div className="card soft-shadow divide-y divide-[var(--line)] overflow-hidden">
            {noDate.map((p) => <Row key={p.id} p={p} players={players} pending={pending} start={start} />)}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Shared ────────────────────────────────────────────────────────────────

type SharedProps = {
  posts: PostLite[];
  players: PlayerLite[];
  pending: boolean;
  start: (cb: () => void) => void;
};

function Row({ p, players, pending, start }: { p: PostLite; players: PlayerLite[]; pending: boolean; start: (cb: () => void) => void }) {
  const posted = p.status === "Posted";
  const badge = dateBadge(p.date);
  const tone = toneForType(p.type);
  const [editingNote, setEditingNote] = useState(false);
  const [note, setNote] = useState(p.notes ?? "");

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 hover:bg-slate-50/60">
      <button onClick={() => start(() => setPostStatus(p.id, posted ? "Planned" : "Posted") as never)} disabled={pending}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${posted ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 bg-white hover:border-brand-400"}`}>
        {posted && <Check size={13} />}
      </button>

      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${TONE_PILL[tone]}`}>{typeLabel(p.type)}</span>

      <span className={`min-w-0 flex-1 truncate text-sm font-medium ${posted ? "text-slate-400 line-through" : "text-slate-800"}`}>{p.title}</span>

      {p.player && (
        <Link href={`/players/${p.player.id}`} className="flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2 text-xs text-slate-600 hover:bg-slate-200">
          <Avatar name={p.player.name} photo={p.player.photo} size={20} /> {p.player.name}
        </Link>
      )}

      {badge && <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${badge.tone}`}>{badge.label}</span>}

      <button onClick={() => setEditingNote((e) => !e)} title="Note" className={`shrink-0 rounded p-1 ${p.notes ? "text-amber-500" : "text-slate-300"} hover:bg-slate-100`}><StickyNote size={14} /></button>
      <button onClick={() => start(() => deletePost(p.id) as never)} className="shrink-0 rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={14} /></button>

      {p.notes && !editingNote && <div className="w-full pl-8 text-xs text-slate-500"><NoteText text={p.notes} /></div>}
      {editingNote && (
        <div className="flex w-full items-center gap-2 pl-8">
          <input value={note} onChange={(e) => setNote(e.target.value)} autoFocus placeholder="lien musique 🎵, où est le dossier 📁…"
            onBlur={() => { if (note !== (p.notes ?? "")) start(() => updatePost(p.id, { notes: note.trim() || null }) as never); setEditingNote(false); }}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
            className="w-full rounded-md border border-slate-200 px-2 py-1 text-xs outline-none focus:border-brand-400" />
        </div>
      )}
    </div>
  );
}

function AddBar({ players, customTypes }: { players: PlayerLite[]; customTypes: string[] }) {
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [type, setType] = useState("Story");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [player, setPlayer] = useState<PlayerLite | null>(null);

  function add() {
    if (!title.trim()) return;
    start(async () => {
      await createPost({ title: title.trim(), type: type.trim() || "Story", date: date || null, notes: notes.trim() || null, playerId: player?.id ?? null });
      setTitle(""); setNotes(""); setDate(""); setPlayer(null);
    });
  }

  return (
    <div className="card soft-shadow p-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[180px] flex-1">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Quoi poster ?</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} placeholder="ex. Story best-of Revo MTL"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        </label>
        <label className="w-32">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Type</span>
          <input value={type} onChange={(e) => setType(e.target.value)} list="content-types" placeholder="Story…"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400" />
          <datalist id="content-types">
            {POST_TYPES.map((t) => <option key={t.value} value={t.label} />)}
            {customTypes.map((t) => <option key={t} value={t} />)}
          </datalist>
        </label>
        <label className="w-40">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Joueur (optionnel)</span>
          <PlayerPicker players={players} value={player} onChange={setPlayer} />
        </label>
        <label className="w-36">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Date (optionnel)</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm outline-none focus:border-brand-400" />
        </label>
        <Btn onClick={add} disabled={pending || !title.trim()}><Plus size={15} /> Ajouter</Btn>
      </div>
      <input value={notes} onChange={(e) => setNotes(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }}
        placeholder="Note : lien musique 🎵, où est le dossier 📁, idée…"
        className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
    </div>
  );
}

function PlayerPicker({ players, value, onChange }: { players: PlayerLite[]; value: PlayerLite | null; onChange: (p: PlayerLite | null) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDoc(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }
    document.addEventListener("mousedown", onDoc); return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const sugg = useMemo(() => {
    const ql = q.toLowerCase().replace(/\s+/g, "");
    if (!ql) return players.slice(0, 8);
    return players.filter((p) => `${p.name}${p.jersey ?? ""}`.toLowerCase().replace(/\s+/g, "").includes(ql)).slice(0, 8);
  }, [q, players]);

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm">
        <span className="truncate">{value.name}</span>
        <button onClick={() => onChange(null)} className="text-slate-400 hover:text-slate-700"><X size={14} /></button>
      </div>
    );
  }
  return (
    <div className="relative" ref={ref}>
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="chercher…"
        className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-brand-400" />
      {open && sugg.length > 0 && (
        <div className="absolute left-0 right-0 z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 pop-shadow">
          {sugg.map((p) => (
            <button key={p.id} onMouseDown={(e) => { e.preventDefault(); onChange(p); setQ(""); setOpen(false); }}
              className="block w-full truncate px-2.5 py-1.5 text-left text-sm text-slate-600 hover:bg-slate-50">{p.name}{p.jersey ? ` #${p.jersey}` : ""}</button>
          ))}
        </div>
      )}
    </div>
  );
}
