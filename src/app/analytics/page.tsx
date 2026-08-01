import { getMatchesWithStats, orderNet, localDay } from "@/lib/queries";
import { prisma } from "@/lib/db";
import { PageHeader, Card, StatCard } from "@/components/ui";
import { Sparkline } from "@/components/Sparkline";
import { fmtMoney, fmtPct } from "@/lib/pricing";
import { DollarSign, TrendingUp, Target, Users, Truck, Send, Video, Camera, ShoppingCart } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const data = await getMatchesWithStats();
  const orders = await prisma.order.findMany({ where: { paid: true }, include: { player: true } });

  const totalCollected = data.reduce((s, a) => s + a.stats.collected, 0);
  const totalProspects = data.reduce((s, a) => s + a.stats.prospects, 0);
  const totalPaid = data.reduce((s, a) => s + a.stats.paid, 0);
  const avgConversion = totalProspects ? totalPaid / totalProspects : 0;
  const avgPerMatch = data.length ? totalCollected / data.length : 0;
  const avgPrice = totalPaid ? totalCollected / totalPaid : 0;

  // Revenue by match (top 12)
  const byRevenue = [...data].sort((a, b) => b.stats.collected - a.stats.collected).slice(0, 12);
  const maxRev = Math.max(1, ...byRevenue.map((a) => a.stats.collected));

  // Conversion leaders (min 10 prospects)
  const byConv = [...data].filter((a) => a.stats.prospects >= 10).sort((a, b) => b.stats.conversion - a.stats.conversion).slice(0, 8);

  // Price buckets
  const buckets = [
    { label: "$0–25", min: 0, max: 25, n: 0, sum: 0 },
    { label: "$26–35", min: 26, max: 35, n: 0, sum: 0 },
    { label: "$36–40", min: 36, max: 40, n: 0, sum: 0 },
    { label: "$41–45", min: 41, max: 45, n: 0, sum: 0 },
    { label: "$46–50", min: 46, max: 50, n: 0, sum: 0 },
    { label: "$51+", min: 51, max: 9999, n: 0, sum: 0 },
  ];
  for (const o of orders) {
    const v = orderNet(o);
    const b = buckets.find((b) => v >= b.min && v <= b.max);
    if (b) { b.n++; b.sum += v; }
  }
  const maxBucket = Math.max(1, ...buckets.map((b) => b.n));

  // Teams
  const teamMap: Record<string, { n: number; sum: number }> = {};
  for (const o of orders) {
    const t = (o.player.team ?? "—").toLowerCase();
    (teamMap[t] ??= { n: 0, sum: 0 });
    teamMap[t].n++; teamMap[t].sum += orderNet(o);
  }
  const teams = Object.entries(teamMap).map(([t, v]) => ({ team: t, ...v, avg: v.sum / v.n }))
    .sort((a, b) => b.sum - a.sum).slice(0, 8);

  // --- Comparaison jour-par-jour (30 derniers jours) ---
  const N = 30;
  const start30 = new Date(); start30.setHours(0, 0, 0, 0); start30.setDate(start30.getDate() - (N - 1));
  const dayList: string[] = [];
  for (let i = 0; i < N; i++) dayList.push(localDay(new Date(start30.getTime() + i * 86400000)));
  const idx = new Map(dayList.map((k, i) => [k, i]));
  const z = () => new Array(N).fill(0) as number[];

  const revArr = z(), ordArr = z();
  for (const o of orders) {
    if (!o.paidAt) continue;
    const i = idx.get(localDay(o.paidAt));
    if (i != null) { revArr[i] += orderNet(o); ordArr[i]++; }
  }
  const [delivered30, acts30, vids30, logs30] = await Promise.all([
    prisma.order.findMany({ where: { deliveredAt: { gte: start30 } }, select: { deliveredAt: true } }),
    prisma.activityLog.findMany({ where: { createdAt: { gte: start30 } }, select: { createdAt: true } }),
    prisma.videoPost.findMany({ where: { day: { gte: dayList[0] } }, select: { day: true } }),
    prisma.dailyLog.findMany({ where: { day: { gte: dayList[0] } }, select: { day: true, filmedByMe: true, filmedByPhotographer: true } }),
  ]);
  const delArr = z(), prospArr = z(), vidArr = z(), filmArr = z();
  for (const o of delivered30) { const i = o.deliveredAt ? idx.get(localDay(o.deliveredAt)) : undefined; if (i != null) delArr[i]++; }
  for (const a of acts30) { const i = idx.get(localDay(a.createdAt)); if (i != null) prospArr[i]++; }
  for (const v of vids30) { const i = idx.get(v.day); if (i != null) vidArr[i]++; }
  for (const l of logs30) { const i = idx.get(l.day); if (i != null) filmArr[i] = (l.filmedByMe || l.filmedByPhotographer) ? 1 : 0; }

  const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
  const dailyMetrics = [
    { label: "Argent généré", total: fmtMoney(sum(revArr)), series: revArr, color: "#10b981", icon: <DollarSign size={15} /> },
    { label: "Commandes", total: String(sum(ordArr)), series: ordArr, color: "#6c63f4", icon: <ShoppingCart size={15} /> },
    { label: "Livraisons envoyées", total: String(sum(delArr)), series: delArr, color: "#14b8a6", icon: <Truck size={15} /> },
    { label: "Prospection", total: String(sum(prospArr)), series: prospArr, color: "#0ea5e9", icon: <Send size={15} /> },
    { label: "Vidéos postées", total: String(sum(vidArr)), series: vidArr, color: "#ec4899", icon: <Video size={15} /> },
    { label: "Jours filmés", total: `${sum(filmArr)} / ${N}`, series: filmArr, color: "#f59e0b", icon: <Camera size={15} /> },
  ];

  return (
    <div>
      <PageHeader title="Analytics" subtitle="Performance & là où se trouve l'argent" />
      <div className="space-y-6 p-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Revenu total" value={fmtMoney(totalCollected)} sub={`${data.length} matchs`} icon={<DollarSign size={18} />} />
          <StatCard label="Revenu / match" value={fmtMoney(avgPerMatch)} sub="Moyenne" icon={<Target size={18} />} />
          <StatCard label="Conversion moy." value={fmtPct(avgConversion)} sub={`${totalPaid}/${totalProspects} prospects`} icon={<TrendingUp size={18} />} />
          <StatCard label="Prix moyen" value={fmtMoney(avgPrice)} sub="Sweet spot: $45" icon={<Users size={18} />} />
        </div>

        <Card className="p-5">
          <h3 className="mb-1 text-sm font-semibold text-slate-700">Jour par jour</h3>
          <p className="mb-4 text-xs text-slate-400">Évolution sur les 30 derniers jours — comparaison des stats du snapshot quotidien</p>
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {dailyMetrics.map((m) => (
              <div key={m.label} className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500">{m.icon}</span>
                  <span className="text-xs font-medium text-slate-500">{m.label}</span>
                  <span className="ml-auto text-sm font-bold text-slate-800">{m.total}</span>
                </div>
                <div className="mt-2"><Sparkline data={m.series} color={m.color} /></div>
              </div>
            ))}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-700">Revenu par match</h3>
            <div className="space-y-2.5">
              {byRevenue.map((a) => (
                <div key={a.match.id} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 truncate text-xs text-slate-500">{a.match.name}</span>
                  <div className="h-5 flex-1 overflow-hidden rounded bg-slate-100">
                    <div className="flex h-full items-center justify-end rounded bg-gradient-to-r from-brand-400 to-indigo-500 pr-2 text-[10px] font-semibold text-white" style={{ width: `${Math.max(8, (a.stats.collected / maxRev) * 100)}%` }}>
                      {fmtMoney(a.stats.collected)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-700">Meilleurs taux de conversion</h3>
            <div className="space-y-2.5">
              {byConv.map((a) => (
                <div key={a.match.id} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 truncate text-xs text-slate-500">{a.match.name}</span>
                  <div className="h-5 flex-1 overflow-hidden rounded bg-slate-100">
                    <div className="flex h-full items-center justify-end rounded bg-gradient-to-r from-emerald-400 to-teal-500 pr-2 text-[10px] font-semibold text-white" style={{ width: `${Math.max(10, a.stats.conversion * 100)}%` }}>
                      {fmtPct(a.stats.conversion)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-1 text-sm font-semibold text-slate-700">Distribution des prix</h3>
            <p className="mb-4 text-xs text-slate-400">Concentre-toi sur le $41–50 (sweet spot)</p>
            <div className="flex items-end justify-between gap-2" style={{ height: 160 }}>
              {buckets.map((b) => (
                <div key={b.label} className="flex flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">{b.n}</span>
                  <div className={`w-full rounded-t ${b.min >= 41 && b.max <= 50 ? "bg-emerald-500" : "bg-slate-300"}`} style={{ height: `${(b.n / maxBucket) * 120}px` }} />
                  <span className="text-[10px] text-slate-400">{b.label}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-700">Performance par équipe</h3>
            <div className="overflow-hidden rounded-lg border border-[var(--line)]">
              <div className="grid grid-cols-[1.5fr_0.7fr_1fr_0.9fr] bg-slate-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                <span>Équipe</span><span className="text-right">Ventes</span><span className="text-right">Total</span><span className="text-right">Moy.</span>
              </div>
              {teams.map((t) => (
                <div key={t.team} className="grid grid-cols-[1.5fr_0.7fr_1fr_0.9fr] border-t border-[var(--line)] px-3 py-2 text-sm">
                  <span className="truncate capitalize text-slate-700">{t.team}</span>
                  <span className="text-right text-slate-500">{t.n}</span>
                  <span className="text-right font-medium text-emerald-600">{fmtMoney(t.sum)}</span>
                  <span className="text-right text-slate-500">{fmtMoney(t.avg)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
