import { ReactNode } from "react";
import {
  StatusDef, Tone, TONE_PILL, TONE_DOT, defOf,
} from "@/lib/constants";

export function Pill({
  tone = "gray",
  children,
  dot = true,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_PILL[tone]}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[tone]}`} />}
      {children}
    </span>
  );
}

export function StatusPill({ list, value }: { list: StatusDef[]; value: string }) {
  const d = defOf(list, value);
  return <Pill tone={d.tone}>{d.label}</Pill>;
}

export function Avatar({ name, photo, size = 32 }: { name: string; photo?: string | null; size?: number }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const palette = ["from-violet-400 to-indigo-500", "from-sky-400 to-blue-500", "from-emerald-400 to-teal-500", "from-rose-400 to-pink-500", "from-amber-400 to-orange-500"];
  const idx = (name.charCodeAt(0) + (name.charCodeAt(name.length - 1) || 0)) % palette.length;
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt={name} style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover ring-1 ring-slate-200" />;
  }
  return (
    <div style={{ width: size, height: size, fontSize: size * 0.34 }} className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${palette[idx]} font-semibold text-white`}>
      {initials || "?"}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card soft-shadow ${className}`}>{children}</div>;
}

export function StatCard({
  label, value, sub, icon, accent = "text-brand-600",
}: {
  label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; accent?: string;
}) {
  return (
    <div className="card soft-shadow p-4 fade-up">
      <div className="flex items-start justify-between">
        <p className="text-[13px] font-medium text-slate-500">{label}</p>
        {icon && <span className={accent}>{icon}</span>}
      </div>
      <p className="mt-2 text-[26px] font-semibold tracking-tight text-slate-900">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export function ProgressBar({ value, tone = "bg-brand-500" }: { value: number; tone?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
    </div>
  );
}

export function PageHeader({
  title, subtitle, actions,
}: {
  title: string; subtitle?: string; actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--line)] px-6 py-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-white/50 py-12 text-center text-sm text-slate-400">
      {children}
    </div>
  );
}
