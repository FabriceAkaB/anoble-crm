"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { Avatar } from "./ui";
import { setOrderPaid, updateOrder, deleteOrder } from "@/lib/actions";
import { fmtMoney } from "@/lib/pricing";
import { Search, Check, ExternalLink, Truck, CreditCard, Layers, X, Package, PackageCheck, Undo2, Users, Star, Trash2 } from "lucide-react";

export type OrderRow = {
  id: string; matchId: string; matchName: string; team: string | null; priority: boolean; playerId: string; playerName: string; playerInsta: string | null;
  playerPhoto: string | null; package: string | null; net: number; paid: boolean; status: string;
  deliveryStatus: string; packReady: boolean; isUpsell: boolean; paidAt: string | null; deadline: string | null; express: boolean; finalLink: string | null;
};

function dateInputVal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function fmtDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("fr-CA", { day: "numeric", month: "long" }) : "—";
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// Pretty date label + icon, but click opens the native date picker (editable inline)
function EditableDate({
  value, onChange, icon, tone = "text-slate-500", label, disabled,
}: {
  value: string | null; onChange: (v: string) => void; icon: React.ReactNode; tone?: string; label?: string; disabled?: boolean;
}) {
  return (
    <label className={`relative inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-xs transition hover:bg-slate-100/70 ${tone}`} title="Cliquer pour modifier">
      {icon}
      <span>{label ?? fmtDate(value)}</span>
      <input
        type="date"
        value={dateInputVal(value)}
        disabled={disabled}
        onClick={(e) => { try { (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.(); } catch { /* ignore */ } }}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  );
}

function toDay(s: string) {
  return new Date(s + "T00:00:00").getTime();
}
function ymd(d: Date) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function OrdersView({ rows }: { rows: OrderRow[] }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("todeliver"); // l'onglet principal : à livrer
  const [from, setFrom] = useState(""); // plage date de livraison (deadline)
  const [to, setTo] = useState("");
  const [groupBy, setGroupBy] = useState<"none" | "match" | "team">("none"); // regroupement
  const [pending, start] = useTransition();
  const todayDay = startOfDay(new Date());

  // Prioritaires d'abord (tri stable → garde l'ordre par échéance pour le reste)
  const prioFirst = (a: OrderRow, b: OrderRow) => (b.priority ? 1 : 0) - (a.priority ? 1 : 0);

  const counts = useMemo(() => ({
    todeliver: rows.filter((r) => r.paid && r.deliveryStatus !== "Delivered").length,
    ready: rows.filter((r) => r.paid && r.deliveryStatus !== "Delivered" && r.packReady).length,
    all: rows.length,
    unpaid: rows.filter((r) => !r.paid).length,
    paid: rows.filter((r) => r.paid).length,
  }), [rows]);

  const filtered = useMemo(() => rows.filter((r) => {
    if (filter === "unpaid" && r.paid) return false;
    if (filter === "paid" && !r.paid) return false;
    if (filter === "todeliver" && !(r.paid && r.deliveryStatus !== "Delivered")) return false;
    if (filter === "ready" && !(r.paid && r.deliveryStatus !== "Delivered" && r.packReady)) return false;
    if (from || to) {
      if (!r.deadline) return false;
      const dd = startOfDay(new Date(r.deadline)).getTime();
      if (from && dd < toDay(from)) return false;
      if (to && dd > toDay(to)) return false;
    }
    if (q && !`${r.playerName} ${r.matchName} ${r.playerInsta ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [rows, q, filter, from, to]);

  // Vue plate : prioritaires en tête.
  const sorted = useMemo(() => [...filtered].sort(prioFirst), [filtered]);

  // Regroupement (match ou équipe) : prioritaires en tête de chaque groupe, groupes triés par livraison la plus proche.
  const groups = useMemo(() => {
    const keyOf = (r: OrderRow) => groupBy === "team" ? (r.team?.trim() || "Sans équipe") : r.matchName;
    const map = new Map<string, OrderRow[]>();
    for (const r of filtered) { const k = keyOf(r); (map.get(k) ?? map.set(k, []).get(k)!).push(r); }
    for (const [, list] of map) list.sort(prioFirst);
    const minDeadline = (list: OrderRow[]) => Math.min(...list.map((r) => (r.deadline && r.deliveryStatus !== "Delivered" ? new Date(r.deadline).getTime() : Infinity)));
    return [...map.entries()].sort((a, b) => {
      const da = minDeadline(a[1]), db = minDeadline(b[1]);
      if (da !== db) return da - db;
      return a[0].localeCompare(b[0]);
    });
  }, [filtered, groupBy]);

  function setPreset(days: number) {
    const t = new Date();
    setFrom(ymd(t));
    setTo(ymd(new Date(t.getTime() + days * 86400000)));
  }
  function clearDates() { setFrom(""); setTo(""); }
  const dateActive = !!(from || to);

  const chips: { v: string; l: string; primary?: boolean; ready?: boolean }[] = [
    { v: "todeliver", l: "À livrer", primary: true },
    { v: "ready", l: "Prêts à envoyer", ready: true },
    { v: "all", l: "Toutes" },
    { v: "unpaid", l: "Non payées" },
    { v: "paid", l: "Payées" },
  ];

  const renderRow = (r: OrderRow) => {
    const delivered = r.deliveryStatus === "Delivered";
    const ddl = r.deadline ? startOfDay(new Date(r.deadline)) : null;
    const late = ddl && !delivered && ddl.getTime() < todayDay.getTime();
    const dueToday = ddl && !delivered && ddl.getTime() === todayDay.getTime();
    const soon = ddl && !delivered && !late && !dueToday && ddl.getTime() - todayDay.getTime() <= 2 * 86400000;
    return (
      <div key={r.id} className={`grid grid-cols-2 items-center gap-2 border-b border-[var(--line)] px-3 py-2.5 last:border-0 hover:bg-slate-50/70 md:grid-cols-[1.6fr_70px_110px_120px_120px_84px] md:gap-3 ${r.priority ? "bg-amber-50/50" : ""}`}>
        <Link href={`/players/${r.playerId}`} className="col-span-2 flex min-w-0 items-center gap-2 md:col-span-1">
          <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); start(() => updateOrder(r.id, { priority: !r.priority }) as never); }} disabled={pending}
            title={r.priority ? "Prioritaire — cliquer pour retirer" : "Marquer prioritaire (à faire avant)"}
            className={`shrink-0 rounded p-0.5 transition ${r.priority ? "text-amber-500" : "text-slate-300 hover:text-amber-400"}`}>
            <Star size={15} fill={r.priority ? "currentColor" : "none"} />
          </button>
          <Avatar name={r.playerName} photo={r.playerPhoto} />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-800">
              {r.playerName}
              {r.isUpsell && <span className="shrink-0 rounded-full bg-fuchsia-50 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-600 ring-1 ring-inset ring-fuchsia-200">Upsell</span>}
            </p>
            <p className="truncate text-xs text-slate-400">{r.matchName}{r.package ? ` · ${r.package}` : ""}{r.express ? " · Express" : ""}</p>
          </div>
        </Link>

        <span className="text-right text-sm font-semibold text-slate-800">{fmtMoney(r.net)}</span>

        <button onClick={() => start(() => setOrderPaid(r.id, !r.paid) as never)} disabled={pending}
          className={`flex items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${r.paid ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-rose-50 text-rose-600 ring-1 ring-rose-200 hover:bg-rose-100"}`}>
          {r.paid ? <><Check size={12} /> PAYÉ</> : "NON PAYÉ"}
        </button>

        <EditableDate value={r.paidAt} disabled={pending}
          icon={<CreditCard size={12} className="shrink-0 text-slate-300" />}
          onChange={(v) => start(() => updateOrder(r.id, { paidAt: v ? new Date(v + "T12:00:00") : null }) as never)} />

        <EditableDate value={r.deadline} disabled={pending}
          label={delivered ? "Livré" : dueToday ? "Aujourd'hui" : undefined}
          tone={delivered ? "text-teal-600" : late ? "font-semibold text-rose-600" : dueToday ? "font-semibold text-brand-600" : soon ? "font-medium text-amber-600" : "text-slate-500"}
          icon={delivered ? <Check size={12} className="shrink-0 text-teal-600" /> : <Truck size={12} className={`shrink-0 ${late ? "text-rose-500" : dueToday ? "text-brand-500" : "text-slate-300"}`} />}
          onChange={(v) => start(() => updateOrder(r.id, { deadline: v ? new Date(v + "T12:00:00") : null }) as never)} />

        <span className="flex items-center justify-end gap-1">
          {!delivered && r.paid && (
            <button onClick={() => start(() => updateOrder(r.id, { packReady: !r.packReady }) as never)} disabled={pending}
              title={r.packReady ? "Prêt ✓" : "Prêt ?"}
              className={`rounded-md p-1 transition ${r.packReady ? "bg-amber-50 text-amber-600" : "text-slate-300 hover:bg-amber-50 hover:text-amber-500"}`}>
              {r.packReady ? <PackageCheck size={15} /> : <Package size={15} />}
            </button>
          )}
          {!delivered && r.paid && (
            <button onClick={() => start(() => updateOrder(r.id, { deliveryStatus: "Delivered", status: "Delivered" }) as never)} disabled={pending}
              title="Livré" className="rounded-md p-1 text-slate-300 hover:bg-teal-50 hover:text-teal-600"><Check size={15} /></button>
          )}
          {delivered && r.paid && (
            <button onClick={() => start(() => updateOrder(r.id, { deliveryStatus: "Pending", status: "Paid" }) as never)} disabled={pending}
              title="Annuler la livraison" className="rounded-md p-1 text-slate-300 hover:bg-amber-50 hover:text-amber-600"><Undo2 size={15} /></button>
          )}
          {r.finalLink && <a href={r.finalLink} target="_blank" className="text-slate-300 hover:text-brand-600"><ExternalLink size={14} /></a>}
          <button onClick={() => { if (confirm(`Supprimer la commande de ${r.playerName} (${fmtMoney(r.net)}) ? C'est irréversible.`)) start(() => deleteOrder(r.id) as never); }} disabled={pending}
            title="Supprimer la commande" className="rounded-md p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={14} /></button>
        </span>
      </div>
    );
  };

  const inputCls = "rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Joueur, match…"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        </div>
        {chips.map(({ v, l, primary, ready }) => {
          const active = filter === v;
          const n = counts[v as keyof typeof counts];
          return (
            <button key={v} onClick={() => setFilter(v)}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? primary ? "bg-teal-600 text-white" : ready ? "bg-amber-500 text-white" : "bg-slate-900 text-white"
                  : primary ? "border border-teal-300 bg-teal-50 text-teal-700 hover:bg-teal-100" : ready ? "border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100" : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}>
              {primary && <Truck size={13} />}{ready && <PackageCheck size={13} />}{l}
              <span className={`rounded-full px-1.5 text-[10px] ${active ? "bg-white/25" : primary ? "bg-teal-200/60 text-teal-800" : ready ? "bg-amber-200/60 text-amber-800" : "bg-slate-100 text-slate-500"}`}>{n}</span>
            </button>
          );
        })}
      </div>

      {/* Barre secondaire : regroupement + filtre par date de livraison */}
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setGroupBy((g) => (g === "match" ? "none" : "match"))}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${groupBy === "match" ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>
          <Layers size={13} /> Par match
        </button>
        <button onClick={() => setGroupBy((g) => (g === "team" ? "none" : "team"))}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${groupBy === "team" ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>
          <Users size={13} /> Par équipe
        </button>

        <span className="ml-1 flex items-center gap-1.5 text-xs text-slate-400"><Truck size={13} /> Livraison :</span>
        <button onClick={() => setPreset(0)} className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${from === ymd(new Date()) && to === ymd(new Date()) ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>Aujourd&apos;hui</button>
        <button onClick={() => setPreset(7)} className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-50">7 jours</button>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls} aria-label="Livraison — du" />
        <span className="text-xs text-slate-400">→</span>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inputCls} aria-label="Livraison — au" />
        {dateActive && (
          <button onClick={clearDates} className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-700" title="Effacer le filtre de date">
            <X size={13} /> Effacer
          </button>
        )}
        <span className="ml-auto text-xs text-slate-400">{filtered.length} commande{filtered.length > 1 ? "s" : ""}</span>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-white soft-shadow">
        {/* header */}
        <div className="hidden grid-cols-[1.6fr_70px_110px_120px_120px_84px] items-center gap-3 border-b border-[var(--line)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:grid">
          <span>Commande</span><span className="text-right">Montant</span><span>Paiement</span><span>Payé le</span><span>À livrer le</span><span></span>
        </div>

        {groupBy !== "none"
          ? groups.map(([key, list]) => {
              const total = list.reduce((s, r) => s + r.net, 0);
              const pendingCount = list.filter((r) => r.deliveryStatus !== "Delivered").length;
              return (
                <div key={key}>
                  <div className="flex items-center gap-2 border-b border-[var(--line)] bg-slate-50/80 px-3 py-2">
                    <span className="text-sm font-semibold text-slate-700">{key}</span>
                    <span className="rounded-full bg-slate-200/70 px-1.5 text-[10px] font-semibold text-slate-500">{list.length}</span>
                    {pendingCount > 0 && <span className="flex items-center gap-1 rounded-full bg-teal-100 px-2 text-[10px] font-semibold text-teal-700"><Truck size={11} /> {pendingCount} à livrer</span>}
                    <span className="ml-auto text-xs font-semibold text-slate-500">{fmtMoney(total)}</span>
                  </div>
                  {list.map(renderRow)}
                </div>
              );
            })
          : sorted.map(renderRow)}

        {filtered.length === 0 && <p className="py-10 text-center text-sm text-slate-400">Aucune commande {filter === "todeliver" ? "à livrer 🎉" : ""}</p>}
      </div>
    </div>
  );
}
