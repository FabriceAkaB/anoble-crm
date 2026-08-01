"use client";

import { useEffect, useState, useCallback } from "react";
import {
  PackageCheck, Film, UploadCloud, ImageDown, Check, Loader2,
  AlertTriangle, Clock, Copy, ExternalLink, RefreshCw,
} from "lucide-react";
import { PageHeader, StatCard, Avatar, Empty } from "@/components/ui";

// ── Types ─────────────────────────────────────────────────────────────────────
type StepStatus = "pending" | "running" | "done" | "error";

interface StepInfo { status?: StepStatus }

interface UploadProgress {
  summary?: string;
  pct?: number;
  speed?: string;
  eta?: string;
  files_done?: number;
  files_total?: number;
}

interface Pipeline {
  file: string;
  player?: string;
  drive_folder?: string;
  pack_root?: string;
  started_at?: string;
  finished_at?: string;
  current_step?: string;
  detail?: string;
  drive_link?: string;
  mtime?: number;
  steps?: {
    export?: StepInfo;
    video?: StepInfo;
    upload?: StepInfo;
    email?: StepInfo;
  };
  upload_progress?: UploadProgress;
}

// ── Helpers ─────────────────────────────────────────────────────────────────
const STEP_DEFS: { key: "export" | "video" | "upload"; label: string; Icon: typeof Film }[] = [
  { key: "export", label: "Export", Icon: ImageDown },
  { key: "video", label: "Vidéo", Icon: Film },
  { key: "upload", label: "Upload Drive", Icon: UploadCloud },
];

function overallState(p: Pipeline): "done" | "error" | "running" {
  const s = p.steps ?? {};
  if (Object.values(s).some((x) => x?.status === "error")) return "error";
  if (p.current_step === "done" || s.upload?.status === "done") {
    if (p.finished_at || p.current_step === "done") return "done";
  }
  return "running";
}

function fmtTime(raw?: string): string {
  if (!raw) return "";
  const d = new Date(raw.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" });
}

function fmtElapsed(start?: string, end?: string): string {
  if (!start) return "";
  const s = new Date(start.replace(" ", "T")).getTime();
  const e = end ? new Date(end.replace(" ", "T")).getTime() : Date.now();
  if (Number.isNaN(s) || Number.isNaN(e)) return "";
  const sec = Math.max(0, Math.round((e - s) / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
}

// ── Sous-composants ───────────────────────────────────────────────────────────
function StepChip({ label, Icon, status }: { label: string; Icon: typeof Film; status?: StepStatus }) {
  const st = status ?? "pending";
  const map = {
    done: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    running: "bg-brand-50 text-brand-700 ring-brand-200",
    error: "bg-rose-50 text-rose-700 ring-rose-200",
    pending: "bg-slate-50 text-slate-400 ring-slate-200",
  }[st];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${map}`}>
      {st === "running" ? <Loader2 size={13} className="animate-spin" />
        : st === "done" ? <Check size={13} />
        : st === "error" ? <AlertTriangle size={13} />
        : <Icon size={13} />}
      {label}
    </span>
  );
}

function PipelineCard({ p }: { p: Pipeline }) {
  const [copied, setCopied] = useState(false);
  const state = overallState(p);
  const name = p.player || "Pack";
  const up = p.upload_progress;
  const uploading = p.steps?.upload?.status === "running";

  const copyLink = async () => {
    if (!p.drive_link) return;
    try {
      await navigator.clipboard.writeText(p.drive_link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* ignore */ }
  };

  const border =
    state === "done" ? "border-emerald-200" :
    state === "error" ? "border-rose-200" :
    "border-brand-200";

  return (
    <div className={`card soft-shadow border ${border} p-4 fade-up`}>
      <div className="flex items-start gap-3">
        <Avatar name={name} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[15px] font-semibold text-slate-900">{name}</p>
            {state === "done" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                <Check size={11} /> Prêt
              </span>
            )}
            {state === "running" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                <Loader2 size={11} className="animate-spin" /> En cours
              </span>
            )}
            {state === "error" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                <AlertTriangle size={11} /> Erreur
              </span>
            )}
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
            <Clock size={12} />
            {p.started_at ? `Démarré ${fmtTime(p.started_at)}` : ""}
            {" · "}
            {state === "done"
              ? `terminé ${fmtTime(p.finished_at)} (${fmtElapsed(p.started_at, p.finished_at)})`
              : `${fmtElapsed(p.started_at)} écoulé`}
          </p>
          {p.drive_folder && (
            <p className="mt-0.5 truncate text-xs text-slate-400">
              Drive : {p.drive_folder}/{name}
            </p>
          )}
        </div>
      </div>

      {/* Étapes */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {STEP_DEFS.map(({ key, label, Icon }) => (
          <StepChip key={key} label={label} Icon={Icon} status={p.steps?.[key]?.status} />
        ))}
      </div>

      {/* Détail courant / progression upload */}
      {state !== "done" && p.detail && (
        <p className="mt-2.5 text-[13px] text-slate-600">{p.detail}</p>
      )}
      {uploading && up && typeof up.pct === "number" && (
        <div className="mt-2">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-indigo-500 transition-all"
                 style={{ width: `${Math.min(100, Math.max(0, up.pct))}%` }} />
          </div>
          <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-400">
            <span>{up.pct}%</span>
            {up.speed && <span>{up.speed}</span>}
            {up.eta && <span>ETA {up.eta}</span>}
            {typeof up.files_done === "number" && typeof up.files_total === "number" && (
              <span>{up.files_done}/{up.files_total} fichiers</span>
            )}
          </p>
        </div>
      )}

      {/* Lien Drive quand prêt */}
      {state === "done" && p.drive_link && (
        <div className="mt-3 flex items-center gap-2">
          <button
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-200 transition hover:bg-brand-100"
          >
            {copied ? <><Check size={13} /> Copié !</> : <><Copy size={13} /> Copier le lien</>}
          </button>
          <a
            href={p.drive_link}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 hover:text-slate-700"
          >
            <ExternalLink size={13} /> Ouvrir Drive
          </a>
        </div>
      )}
      {state === "done" && !p.drive_link && (
        <p className="mt-3 text-xs text-amber-600">Uploadé — lien Drive non récupéré (à récupérer manuellement).</p>
      )}
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function LivraisonsPage() {
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/pipelines", { cache: "no-store" });
      const json = await res.json();
      setPipelines(Array.isArray(json.pipelines) ? json.pipelines : []);
      setLastSync(new Date());
    } catch { /* réseau local momentané */ }
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, [load]);

  const running = pipelines.filter((p) => overallState(p) === "running");
  const done = pipelines.filter((p) => overallState(p) === "done");
  const errored = pipelines.filter((p) => overallState(p) === "error");

  return (
    <div>
      <PageHeader
        title="Livraisons"
        subtitle="Suivi en direct des exports, vidéos et uploads Google Drive"
        actions={
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-500 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 hover:text-slate-700"
          >
            <RefreshCw size={14} /> Actualiser
          </button>
        }
      />

      <div className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="En cours" value={running.length} sub="Export / vidéo / upload" icon={<Loader2 size={18} />} accent="text-brand-600" />
          <StatCard label="Prêts" value={done.length} sub="Uploadés sur Drive" icon={<PackageCheck size={18} />} accent="text-emerald-500" />
          <StatCard label="Erreurs" value={errored.length} sub="À vérifier" icon={<AlertTriangle size={18} />} accent="text-rose-500" />
        </div>

        {!loaded ? (
          <Empty><Loader2 size={18} className="animate-spin" /> Chargement…</Empty>
        ) : pipelines.length === 0 ? (
          <Empty>
            <PackageCheck size={22} className="text-slate-300" />
            Aucun pipeline pour l’instant.
            <span className="text-xs">Lance un export depuis Lightroom — il apparaîtra ici en direct.</span>
          </Empty>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {pipelines.map((p) => <PipelineCard key={p.file} p={p} />)}
          </div>
        )}

        {lastSync && (
          <p className="text-center text-[11px] text-slate-300">
            Mis à jour {lastSync.toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} · rafraîchit toutes les 2 s
          </p>
        )}
      </div>
    </div>
  );
}
