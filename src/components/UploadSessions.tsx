"use client";

import { useEffect, useState } from "react";
import { HardDriveUpload, Check, AlertTriangle, Clapperboard, Film, Cloud, Wand2, ExternalLink } from "lucide-react";

type Session = {
  id: string; matchId: string | null; matchName: string; photographer: string | null;
  stage: string; progress: number; filesDone: number; filesTotal: number;
  message: string | null; driveLink: string | null;
  startedAt: string; updatedAt: string; finishedAt: string | null;
};

const STAGES: Record<string, { label: string; icon: React.ReactNode; tint: string }> = {
  copy:      { label: "Copie de la carte", icon: <HardDriveUpload size={14} />, tint: "bg-sky-50 text-sky-600 ring-sky-200" },
  video:     { label: "Vidéo",             icon: <Film size={14} />,            tint: "bg-violet-50 text-violet-600 ring-violet-200" },
  upload:    { label: "Upload Drive",      icon: <Cloud size={14} />,           tint: "bg-brand-50 text-brand-600 ring-brand-200" },
  lightroom: { label: "Lightroom",         icon: <Wand2 size={14} />,           tint: "bg-amber-50 text-amber-600 ring-amber-200" },
  done:      { label: "Terminé",           icon: <Check size={14} />,           tint: "bg-emerald-50 text-emerald-600 ring-emerald-200" },
  error:     { label: "Erreur",            icon: <AlertTriangle size={14} />,   tint: "bg-rose-50 text-rose-600 ring-rose-200" },
};

function ago(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `il y a ${s}s`;
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  return `il y a ${Math.round(s / 3600)} h`;
}

export function UploadSessions({ compact = false }: { compact?: boolean }) {
  const [sessions, setSessions] = useState<Session[] | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch("/api/pipeline/sessions", { cache: "no-store" });
        const d = await r.json();
        if (alive) setSessions(d.sessions ?? []);
      } catch { /* réseau instable : on garde l'affichage précédent */ }
    };
    load();
    const t = setInterval(load, 4000); // rafraîchissement live
    return () => { alive = false; clearInterval(t); };
  }, []);

  // rien à afficher tant qu'aucun transfert n'a jamais eu lieu
  if (!sessions || sessions.length === 0) return null;

  const active = sessions.filter((s) => !s.finishedAt);
  const recent = sessions.filter((s) => s.finishedAt).slice(0, compact ? 2 : 5);

  return (
    <div className="card soft-shadow p-5">
      <h2 className="mb-3 flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500">
        <HardDriveUpload size={15} className="text-brand-500" /> Transferts
        {active.length > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-600">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" />
            {active.length} en cours
          </span>
        )}
      </h2>

      <div className="space-y-2.5">
        {[...active, ...recent].map((s) => {
          const st = STAGES[s.stage] ?? STAGES.copy;
          const pct = Math.round((s.progress ?? 0) * 100);
          const live = !s.finishedAt;
          return (
            <div key={s.id} className={`rounded-xl border p-3 ${live ? "border-brand-200 bg-brand-50/30" : "border-slate-100"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${st.tint}`}>
                  {st.icon} {st.label}
                </span>
                <span className="flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-slate-800">
                  <Clapperboard size={13} className="shrink-0 text-slate-400" />
                  {s.matchName}
                </span>
                {s.photographer && <span className="text-[11px] text-slate-400">· {s.photographer}</span>}
                <span className="ml-auto shrink-0 text-[11px] text-slate-400">{ago(s.updatedAt)}</span>
              </div>

              {live && (
                <div className="mt-2">
                  <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="truncate">{s.message || "…"}</span>
                    <span className="ml-2 shrink-0 font-semibold">
                      {s.filesTotal > 0 ? `${s.filesDone}/${s.filesTotal} · ` : ""}{pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-indigo-500 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )}

              {!live && (
                <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                  {s.filesTotal > 0 && <span>{s.filesTotal} photos</span>}
                  {s.driveLink && (
                    <a href={s.driveLink} target="_blank" className="inline-flex items-center gap-0.5 font-medium text-brand-600 hover:underline">
                      Drive <ExternalLink size={11} />
                    </a>
                  )}
                  {s.stage === "error" && s.message && <span className="text-rose-500">{s.message}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
