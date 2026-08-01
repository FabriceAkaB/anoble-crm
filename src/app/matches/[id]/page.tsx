import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { computeMatchStats, MatchWithRels, orderNet } from "@/lib/queries";
import { suggestedPrice, fmtMoney, fmtPct } from "@/lib/pricing";
import { StatusPill, ProgressBar } from "@/components/ui";
import { MATCH_STATUSES } from "@/lib/constants";
import { MatchPipeline } from "@/components/MatchPipeline";
import { MatchHeaderActions } from "@/components/MatchHeaderActions";
import { MatchPlayers, PlayerLite } from "@/components/MatchPlayers";
import { MatchRoster } from "@/components/MatchRoster";
import { MatchNameList } from "@/components/MatchNameList";
import { ContactSheetCard } from "@/components/ContactSheetCard";
import { Sparkline } from "@/components/Sparkline";
import { ArrowLeft, Calendar, MapPin, Camera, DollarSign, Activity, Users, CheckCircle2, Truck, ShoppingCart } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function MatchDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const match = await prisma.match.findUnique({
    where: { id },
    include: { players: { include: { orders: true }, orderBy: { createdAt: "asc" } }, orders: true, photographer: true },
  });
  if (!match) notFound();

  const stats = computeMatchStats(match as MatchWithRels);
  const today = new Date();

  // Previous match (chronologically) for deltas
  const prev = match.date
    ? await prisma.match.findFirst({
        where: { date: { lt: match.date }, id: { not: match.id } },
        orderBy: { date: "desc" },
        include: { players: { include: { orders: true } }, orders: true },
      })
    : null;
  const prevStats = prev ? computeMatchStats(prev as MatchWithRels) : null;
  const revDelta = prevStats && prevStats.collected ? (stats.collected - prevStats.collected) / prevStats.collected : null;
  const avgBasket = stats.paid ? stats.collected / stats.paid : 0;
  const prevAvg = prevStats && prevStats.paid ? prevStats.collected / prevStats.paid : 0;
  const avgDelta = prevAvg ? (avgBasket - prevAvg) / prevAvg : null;

  // Cumulative revenue sparkline since match date
  const sparkline = (() => {
    const startD = match.date ?? new Date(today.getTime() - 14 * 86400000);
    const dayMs = 86400000;
    const span = Math.max(2, Math.min(30, Math.round((today.getTime() - startD.getTime()) / dayMs) + 1));
    const series: number[] = [];
    let cum = 0;
    for (let i = 0; i < span; i++) {
      const dayEnd = startD.getTime() + (i + 1) * dayMs;
      cum = match.orders.filter((o) => o.paid && o.paidAt && o.paidAt.getTime() < dayEnd).reduce((s, o) => s + orderNet(o), 0);
      series.push(cum);
    }
    return series.length >= 2 ? series : [0, stats.collected];
  })();

  const prospects = match.players.filter((p) => p.isProspect).map((p) => ({ id: p.id, name: p.name, insta: p.insta, status: p.status }));
  const players: PlayerLite[] = match.players.filter((p) => !p.isProspect).map((p) => ({
    id: p.id, name: p.name, jersey: p.jersey, team: p.team, insta: p.insta, igStatus: p.igStatus,
    nbPhotos: p.nbPhotos, status: p.status, photo: p.photo, parentName: p.parentName, parentPhone: p.parentPhone,
    parentEmail: p.parentEmail, notes: p.notes, previewLink: p.previewLink, dmLink: p.dmLink, isInfluencer: p.isInfluencer,
    suggested: suggestedPrice(p.nbPhotos, p.team),
    orders: p.orders.map((o) => ({
      id: o.id, package: o.package, price: o.price, discount: o.discount, upsells: o.upsells,
      paid: o.paid, paidAt: o.paidAt ? o.paidAt.toISOString() : null, status: o.status,
      deliveryStatus: o.deliveryStatus, packReady: o.packReady, isUpsell: o.isUpsell, finalLink: o.finalLink,
      deadline: o.deadline ? o.deadline.toISOString() : null, repostCollected: o.repostCollected,
    })),
  }));

  const def = MATCH_STATUSES.find((s) => s.value === match.status);
  const teamNames = Array.from(new Set(players.map((p) => p.team).filter(Boolean))) as string[];

  return (
    <div className="mx-auto max-w-[1500px]">
      {/* Header */}
      <div className="border-b border-[var(--line)] px-6 py-5">
        <Link href="/matches" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-slate-600"><ArrowLeft size={15} /> Retour aux matchs</Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[26px] font-bold tracking-tight text-slate-900">{match.name}</h1>
              {match.competition && <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">{match.competition}</span>}
              {!match.countRevenue && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">Hors revenus</span>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
              {match.date && <span className="flex items-center gap-1.5"><Calendar size={14} className="text-slate-400" />{match.date.toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric" })}</span>}
              {match.date && <span className="text-slate-400">{match.date.toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" })}</span>}
              {match.location && <span className="flex items-center gap-1.5"><MapPin size={14} className="text-slate-400" />{match.location}</span>}
              {match.photographer && <span className="flex items-center gap-1.5"><Camera size={14} className="text-slate-400" />{match.photographer.name}</span>}
              {def && <StatusPill list={MATCH_STATUSES} value={match.status} />}
            </div>
          </div>
          <MatchHeaderActions match={{
            id: match.id, name: match.name, team: match.team, opponent: match.opponent, competition: match.competition,
            location: match.location, date: match.date ? match.date.toISOString() : null, status: match.status,
            totalPhotos: match.totalPhotos, driveLink: match.driveLink, storageLink: match.storageLink,
            catalogLink: match.catalogLink, notes: match.notes, countRevenue: match.countRevenue,
          }} />
        </div>
      </div>

      <div className="space-y-5 p-6">
        {/* KPI cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <KpiCard icon={<DollarSign size={16} />} tint="brand" label="Revenus générés" value={fmtMoney(stats.collected)} delta={revDelta} deltaLabel="vs dernier match" spark={sparkline} sparkColor="#6c63f4" />
          <KpiCard icon={<Activity size={16} />} tint="slate" label="Potentiel estimé" value={fmtMoney(stats.potential)} sub={`${stats.prospects} joueurs`} />
          <KpiCard icon={<Users size={16} />} tint="sky" label="Joueurs contactés" value={`${stats.contacted} / ${stats.prospects}`} progress={stats.prospects ? stats.contacted / stats.prospects : 0} progressTone="bg-sky-500" />
          <KpiCard icon={<ShoppingCart size={16} />} tint="emerald" label="Payés" value={String(stats.paid)} progress={stats.prospects ? stats.paid / stats.prospects : 0} progressTone="bg-emerald-500" progressLabel={fmtPct(stats.conversion)} />
          <KpiCard icon={<Truck size={16} />} tint="teal" label="Livrés" value={String(stats.delivered)} progress={stats.prospects ? stats.delivered / stats.prospects : 0} progressTone="bg-teal-500" progressLabel={fmtPct(stats.prospects ? stats.delivered / stats.prospects : 0)} />
          <KpiCard icon={<DollarSign size={16} />} tint="violet" label="Panier moyen" value={fmtMoney(avgBasket)} delta={avgDelta} deltaLabel="vs dernier match" />
        </div>

        {/* Pipeline */}
        <div className="card soft-shadow p-5">
          <h2 className="mb-4 text-[13px] font-bold uppercase tracking-wider text-slate-500">Pipeline du match</h2>
          <MatchPipeline id={match.id} status={match.status} />
        </div>

        {/* Contact sheet (imported culling grid) */}
        {match.contactSheet && <ContactSheetCard matchId={match.id} src={match.contactSheet} />}

        {/* Players table */}
        <MatchPlayers matchId={match.id} players={players} matchName={match.name} matchCollected={stats.collected} />

        {/* Roster (Spordle) & Instagram prospects */}
        <MatchRoster
          matchId={match.id}
          rosterLink={match.rosterLink}
          rosterLink2={match.rosterLink2}
          prospects={prospects}
          teams={teamNames}
        />

        {/* Listes de noms par équipe (référence — lie les noms aux joueurs existants) */}
        <MatchNameList
          matchId={match.id}
          nameList={match.nameList}
          teams={teamNames}
          players={players.map((p) => ({ id: p.id, name: p.name, jersey: p.jersey, insta: p.insta }))}
        />
      </div>
    </div>
  );
}

const TINTS: Record<string, string> = {
  brand: "bg-brand-50 text-brand-600",
  emerald: "bg-emerald-50 text-emerald-600",
  sky: "bg-sky-50 text-sky-600",
  teal: "bg-teal-50 text-teal-600",
  violet: "bg-violet-50 text-violet-600",
  slate: "bg-slate-100 text-slate-600",
};

function KpiCard({
  icon, tint, label, value, delta, deltaLabel, sub, spark, sparkColor, progress, progressTone, progressLabel,
}: {
  icon: React.ReactNode; tint: string; label: string; value: string;
  delta?: number | null; deltaLabel?: string; sub?: string;
  spark?: number[]; sparkColor?: string; progress?: number; progressTone?: string; progressLabel?: string;
}) {
  return (
    <div className="card soft-shadow flex flex-col p-4">
      <div className="flex items-center gap-2">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${TINTS[tint]}`}>{icon}</span>
        <p className="text-[12px] font-medium leading-tight text-slate-500">{label}</p>
      </div>
      <p className="mt-2.5 text-[22px] font-bold tracking-tight text-slate-900">{value}</p>
      {delta != null && (
        <p className="text-[11.5px]"><span className={delta >= 0 ? "font-medium text-emerald-600" : "font-medium text-rose-500"}>{delta >= 0 ? "+" : ""}{(delta * 100).toFixed(0)}%</span> <span className="text-slate-400">{deltaLabel}</span></p>
      )}
      {sub && <p className="text-[11.5px] text-slate-400">{sub}</p>}
      {progress != null && (
        <div className="mt-auto pt-3">
          {progressLabel && <p className="mb-1 text-right text-[11px] font-medium text-slate-500">{progressLabel}</p>}
          <ProgressBar value={progress} tone={progressTone} />
        </div>
      )}
      {spark && sparkColor && <div className="mt-auto pt-2"><Sparkline data={spark} color={sparkColor} height={30} /></div>}
    </div>
  );
}
