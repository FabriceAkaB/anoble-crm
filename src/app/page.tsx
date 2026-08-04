import Link from "next/link";
import { getDashboard } from "@/lib/queries";
import { prisma } from "@/lib/db";
import { fmtMoney, fmtPct } from "@/lib/pricing";
import { Avatar } from "@/components/ui";
import { Sparkline } from "@/components/Sparkline";
import { RevenueKpi } from "@/components/RevenueKpi";
import { NewMatchButton } from "@/components/NewMatchButton";
import { DailySnapshot } from "@/components/DailySnapshot";
import { UploadSessions } from "@/components/UploadSessions";
import { VideoCounter } from "@/components/VideoCounter";
import { localDay } from "@/lib/queries";
import {
  DollarSign, ShoppingCart, TrendingUp, Truck, Activity, ArrowRight, ArrowUpRight,
  CalendarDays, MessageCircle, AtSign, Send, Package, Scissors, Image as ImageIcon,
  ShoppingBag, CheckCircle2, ChevronRight, Trophy, Target,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const todayStr = localDay();
  const [d, photographers, videos, videoTypeRows] = await Promise.all([
    getDashboard(),
    prisma.photographer.findMany({ select: { id: true, name: true } }),
    prisma.videoPost.findMany({ where: { day: todayStr }, orderBy: { createdAt: "asc" } }),
    prisma.videoPost.findMany({ select: { type: true }, distinct: ["type"] }),
  ]);
  const videosToday = videos.map((v) => ({ id: v.id, type: v.type }));
  const usedVideoTypes = Array.from(new Set(videoTypeRows.map((v) => v.type)));
  const today = d.today;

  function daysAgo(date: Date | null) {
    if (!date) return null;
    const n = Math.round((today.getTime() - date.getTime()) / 86400000);
    return n <= 0 ? "auj." : `${n}j`;
  }
  function relLabel(date: Date | null) {
    if (!date) return "";
    const n = Math.round((date.getTime() - today.getTime()) / 86400000);
    if (n <= 0) return "Aujourd'hui";
    if (n === 1) return "Demain";
    return `Dans ${n} jours`;
  }
  function relanceSub(p: { status: string; igStatus: string }) {
    if (p.status === "Interested") return "Intéressé, en attente de paiement";
    if (p.status === "Preview Sent") return "Preview envoyée, aucune réponse";
    if (p.igStatus === "Found") return "IG trouvé, preview non envoyée";
    return "À contacter";
  }

  return (
    <div className="mx-auto max-w-[1500px]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-6">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-slate-900">Bonjour Fabrice 👋</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Voici ton suivi résumé pour aujourd'hui, {today.toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric" })}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600">
            <CalendarDays size={15} className="text-slate-400" />
            {today.toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric" })}
          </span>
          <NewMatchButton photographers={photographers} />
        </div>
      </div>

      <div className="space-y-5 p-6">
        {/* Transferts de cartes SD en cours (PhotoDump Pro) */}
        <UploadSessions />

        {/* Compteur de vidéos postées (déplacé depuis l'ancienne page Contenu) */}
        <VideoCounter videos={videosToday} usedTypes={usedVideoTypes} />

        {/* KPI row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
          <RevenueKpi revenue={d.revenue} series={d.revenueSeries} weekSeries={d.revenueWeekSeries} yearSeries={d.revenueYearSeries} />
          <Kpi label="Objectif du jour" value={fmtMoney(d.revenue.today.value)}
            sub={d.revenue.today.value >= d.dailyGoal ? `atteint 🎉 (cible ${fmtMoney(d.dailyGoal)})` : `sur ${fmtMoney(d.dailyGoal)} · ${Math.round(d.dailyGoal > 0 ? (d.revenue.today.value / d.dailyGoal) * 100 : 0)}%`}
            subTone={d.revenue.today.value >= d.dailyGoal ? "emerald" : undefined}
            icon={<Target size={17} />} tint={d.revenue.today.value >= d.dailyGoal ? "emerald" : "brand"} />
          <Kpi label="Commandes payées" value={String(d.ordersThisMonth)} delta={d.ordersDelta} deltaLabel="vs mois dernier"
            icon={<ShoppingCart size={17} />} tint="emerald" series={d.ordersSeries} color="#10b981" />
          <Kpi label="Potentiel en attente" value={fmtMoney(d.leftOnTable)} sub={`${d.potentialCount} commandes potentielles`}
            icon={<Activity size={17} />} tint="amber" series={d.remainingSeries} color="#f59e0b" />
          <Kpi label="Taux de conversion" value={fmtPct(d.conversionRate)} sub="objectif 35%"
            icon={<TrendingUp size={17} />} tint="sky" series={d.conversionSeries} color="#0ea5e9" />
          <Kpi label="Livraisons en attente" value={String(d.paidNotDelivered.length)}
            sub={d.overdueDeliveries.length > 0 ? `${d.overdueDeliveries.length} en retard` : d.dueTodayDeliveries.length > 0 ? `${d.dueTodayDeliveries.length} pour aujourd'hui` : "à jour ✓"}
            subTone={d.overdueDeliveries.length > 0 ? "rose" : undefined}
            icon={<Truck size={17} />} tint="rose" />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
          {/* À faire aujourd'hui */}
          <div className="card soft-shadow p-5">
            <h2 className="mb-4 text-[13px] font-bold uppercase tracking-wider text-slate-500">À faire aujourd'hui</h2>
            <div className="grid grid-cols-1 gap-x-6 gap-y-6 divide-slate-100 md:grid-cols-3 md:divide-x">
              {/* Relances */}
              <Column title="Relances à faire" count={d.toRelance.length} href="/relances" hrefLabel="Voir toutes les relances">
                {d.toRelance.slice(0, 5).map((p) => (
                  <Link key={p.id} href={`/players/${p.id}`} className="flex items-center gap-2.5 rounded-lg py-1.5 hover:bg-slate-50">
                    <Avatar name={p.name} photo={p.photo} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-slate-800">{p.name} {p.jersey && <span className="text-slate-400">#{p.jersey}</span>}</p>
                      <p className="truncate text-[11.5px] text-slate-400">{relanceSub(p)}</p>
                    </div>
                    <span className="text-[11px] text-slate-400">{daysAgo(p.lastContact ?? null)}</span>
                  </Link>
                ))}
              </Column>

              {/* Commandes à traiter */}
              <Column title="Commandes à traiter" count={d.paidNotDelivered.length} href="/orders" hrefLabel="Voir toutes les commandes" tone="amber">
                {d.paidNotDelivered.slice(0, 4).map((o) => (
                  <Link key={o.id} href={`/players/${o.player.id}`} className="flex items-center gap-2.5 rounded-lg py-1.5 hover:bg-slate-50">
                    <Avatar name={o.player.name} photo={o.player.photo} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-slate-800">{o.player.name} {o.player.jersey && <span className="text-slate-400">#{o.player.jersey}</span>}</p>
                      <p className="truncate text-[11.5px] text-slate-400">{o.package ?? "Pack"}</p>
                    </div>
                    <span className="text-[13px] font-semibold text-slate-700">{fmtMoney(o.price - o.discount + o.upsells)}</span>
                  </Link>
                ))}
              </Column>

              {/* Livraisons */}
              <Column title="Livraisons à effectuer" count={d.livraisonsParMatch.length} href="/orders" hrefLabel="Voir toutes les livraisons" tone="teal">
                {d.livraisonsParMatch.slice(0, 4).map((l) => (
                  <Link key={l.match.id} href={`/matches/${l.match.id}`} className="flex items-center gap-2.5 rounded-lg py-1.5 hover:bg-slate-50">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600"><Package size={15} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-slate-800">{l.match.name}</p>
                      <p className="truncate text-[11.5px] text-slate-400">{l.match.competition ?? ""}{l.match.date ? ` · ${l.match.date.toLocaleDateString("fr-CA", { day: "numeric", month: "short" })}` : ""}</p>
                    </div>
                    <span className="text-[11px] text-slate-400">{l.count}</span>
                  </Link>
                ))}
              </Column>
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-5">
            <div className="card soft-shadow p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-500">Prochains matchs</h2>
                <Link href="/calendar" className="flex items-center gap-0.5 text-xs font-medium text-brand-600 hover:text-brand-700">Voir calendrier <ArrowRight size={12} /></Link>
              </div>
              <div className="space-y-1">
                {d.upcomingMatches.length === 0 && <p className="py-3 text-sm text-slate-400">Aucun match à venir — ajoutes-en un.</p>}
                {d.upcomingMatches.map((m) => (
                  <Link key={m.id} href={`/matches/${m.id}`} className="flex items-center gap-3 rounded-lg py-1.5 hover:bg-slate-50">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-100 to-indigo-100 text-brand-600"><Trophy size={15} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-slate-800">{m.name}</p>
                      <p className="truncate text-[11.5px] text-slate-400">{m.competition ?? ""}{m.date ? ` · ${m.date.toLocaleDateString("fr-CA", { day: "numeric", month: "short" })} · ${m.date.toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" })}` : ""}</p>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-brand-600">{relLabel(m.date)}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="card soft-shadow p-5">
              <h2 className="mb-3 text-[13px] font-bold uppercase tracking-wider text-slate-500">Résumé du jour</h2>
              <div className="space-y-1">
                <SummaryRow icon={<MessageCircle size={15} />} tint="blue" label="Relances à faire" count={d.toRelance.length} href="/relances" />
                <SummaryRow icon={<AtSign size={15} />} tint="pink" label="Instagram à trouver" count={d.igMissing.length} href="/relances" />
                <SummaryRow icon={<Send size={15} />} tint="violet" label="Previews à envoyer" count={d.previewsToSend.length} href="/relances" />
                <SummaryRow icon={<ShoppingBag size={15} />} tint="amber" label="Commandes à traiter" count={d.paidNotDelivered.length} href="/orders" />
                <SummaryRow icon={<Truck size={15} />} tint="teal" label="Livraisons à effectuer" count={d.livraisonsParMatch.length} href="/orders" />
              </div>
            </div>
          </div>
        </div>

        {/* Aperçu rapide des matchs en cours */}
        <div className="card soft-shadow p-5">
          <h2 className="mb-4 text-[13px] font-bold uppercase tracking-wider text-slate-500">Aperçu rapide des matchs en cours</h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3 xl:grid-cols-5">
            <PipeCard icon={<Scissors size={15} />} tint="violet" label="Culling" g={d.pipelineGroups[0]} subKind="photos" />
            <PipeCard icon={<ImageIcon size={15} />} tint="amber" label="Previews" g={d.pipelineGroups[1]} subKind="photos" />
            <PipeCard icon={<ShoppingCart size={15} />} tint="emerald" label="Sales actives" g={d.pipelineGroups[2]} subKind="players" />
            <PipeCard icon={<Truck size={15} />} tint="sky" label="Livraison" g={d.pipelineGroups[3]} subKind="orders" />
            <PipeCard icon={<CheckCircle2 size={15} />} tint="slate" label="Terminé" g={d.pipelineGroups[4]} subKind="done" />
          </div>
        </div>

        <DailySnapshot data={d.todaySnapshot} />
      </div>
    </div>
  );
}

const TINTS: Record<string, string> = {
  brand: "bg-brand-50 text-brand-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  sky: "bg-sky-50 text-sky-600",
  rose: "bg-rose-50 text-rose-600",
  violet: "bg-violet-50 text-violet-600",
  teal: "bg-teal-50 text-teal-600",
  blue: "bg-sky-50 text-sky-600",
  pink: "bg-pink-50 text-pink-600",
  slate: "bg-slate-100 text-slate-600",
};

function Kpi({
  label, value, delta, deltaLabel, sub, subTone, icon, tint, series, color,
}: {
  label: string; value: string; delta?: number | null; deltaLabel?: string; sub?: string; subTone?: string;
  icon: React.ReactNode; tint: string; series?: number[]; color?: string;
}) {
  return (
    <div className="card soft-shadow flex flex-col p-4 fade-up">
      <div className="flex items-center gap-2.5">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${TINTS[tint]}`}>{icon}</span>
        <p className="text-[12.5px] font-medium leading-tight text-slate-500">{label}</p>
      </div>
      <p className="mt-3 text-[26px] font-bold tracking-tight text-slate-900">{value}</p>
      <div className="mt-0.5 text-[11.5px]">
        {delta != null ? (
          <span className={delta >= 0 ? "font-medium text-emerald-600" : "font-medium text-rose-500"}>
            {delta >= 0 ? "+" : ""}{(delta * 100).toFixed(0)}% <span className="font-normal text-slate-400">{deltaLabel}</span>
          </span>
        ) : sub ? (
          <span className={subTone === "rose" ? "font-medium text-rose-500" : "text-slate-400"}>{sub}</span>
        ) : null}
      </div>
      <div className="mt-auto pt-3">{series && color ? <Sparkline data={series} color={color} /> : <div className="h-9" />}</div>
    </div>
  );
}

function Column({
  title, count, href, hrefLabel, tone = "blue", children,
}: {
  title: string; count: number; href: string; hrefLabel: string; tone?: string; children: React.ReactNode;
}) {
  return (
    <div className="md:px-3 md:first:pl-0 md:last:pr-0">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-[13px] font-semibold text-slate-700">{title}</h3>
        <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${TINTS[tone]}`}>{count}</span>
      </div>
      <div className="min-h-[40px]">{children}</div>
      <Link href={href} className="mt-2 flex items-center gap-0.5 text-xs font-medium text-brand-600 hover:text-brand-700">{hrefLabel} <ArrowRight size={12} /></Link>
    </div>
  );
}

function SummaryRow({ icon, tint, label, count, href }: { icon: React.ReactNode; tint: string; label: string; count: number; href: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-lg px-1 py-2 hover:bg-slate-50">
      <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${TINTS[tint]}`}>{icon}</span>
      <span className="flex-1 text-[13px] text-slate-600">{label}</span>
      <span className="text-[15px] font-semibold text-slate-800">{count}</span>
    </Link>
  );
}

function PipeCard({
  icon, tint, label, g, subKind,
}: {
  icon: React.ReactNode; tint: string; label: string;
  g: { count: number; photos: number; players: number; orders: number; progress: number };
  subKind: "photos" | "players" | "orders" | "done";
}) {
  const subText =
    subKind === "photos" ? `${g.photos.toLocaleString("fr-CA")} photos`
    : subKind === "players" ? `${g.players} joueurs`
    : subKind === "orders" ? `${g.orders} commandes`
    : "Ce mois";
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${TINTS[tint]}`}>{icon}</span>
        <span className="text-[13px] font-medium text-slate-600">{label}</span>
      </div>
      <p className="text-[26px] font-bold tracking-tight text-slate-900">{g.count}</p>
      <p className="text-[11.5px] text-slate-400">{subKind === "done" ? "Ce mois" : "En cours"}</p>
      {subKind === "done" ? (
        <Link href="/matches" className="mt-2 flex items-center gap-0.5 text-xs font-medium text-brand-600">Voir tout <ChevronRight size={12} /></Link>
      ) : (
        <div className="mt-2.5">
          <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
            <span>{subText}</span><span>{Math.round(g.progress * 100)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${tint === "violet" ? "bg-violet-500" : tint === "amber" ? "bg-amber-500" : tint === "emerald" ? "bg-emerald-500" : "bg-sky-500"}`} style={{ width: `${Math.min(100, g.progress * 100)}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}
