import { prisma } from "@/lib/db";
import { suggestedPrice } from "@/lib/pricing";
import { getMonthlyGoal, getDailyGoal } from "@/lib/settings";
import type { Match, Player, Order } from "@prisma/client";

export type MatchWithRels = Match & { players: (Player & { orders: Order[] })[]; orders: Order[] };

export function orderNet(o: Order): number {
  return (o.price ?? 0) - (o.discount ?? 0) + (o.upsells ?? 0);
}

export type MatchStats = {
  prospects: number;
  contacted: number;
  interested: number;
  paid: number;
  delivered: number;
  collected: number;
  potential: number; // collected + estimated remaining
  remaining: number;
  conversion: number; // paid / prospects
  igMissing: number;
};

export function computeMatchStats(m: MatchWithRels): MatchStats {
  // IG prospects (unidentified suspects) don't count in match economics
  const players = m.players.filter((p) => !p.isProspect);
  const prospects = players.length;
  let collected = 0;
  let remaining = 0;
  let paid = 0;
  let delivered = 0;
  let contacted = 0;
  let interested = 0;
  let igMissing = 0;

  for (const p of players) {
    const paidOrder = p.orders.find((o) => o.paid);
    if (paidOrder) {
      paid++;
      collected += p.orders.filter((o) => o.paid).reduce((s, o) => s + orderNet(o), 0);
      if (p.status === "Delivered" || p.orders.some((o) => o.deliveryStatus === "Delivered")) delivered++;
    } else if (p.status !== "Lost" && m.status !== "Completed") {
      // sales closed (Completed) → no more potential revenue
      remaining += suggestedPrice(p.nbPhotos, p.team);
    }
    if (["Contacted", "Preview Sent", "Interested"].includes(p.status)) contacted++;
    if (p.status === "Interested") interested++;
    if (p.igStatus === "NotFound" || p.status === "IG Not Found") igMissing++;
  }

  return {
    prospects,
    contacted,
    interested,
    paid,
    delivered,
    collected,
    remaining,
    potential: collected + remaining,
    conversion: prospects ? paid / prospects : 0,
    igMissing,
  };
}

export async function getMatchesWithStats() {
  const matches = await prisma.match.findMany({
    orderBy: { date: "desc" },
    include: { players: { include: { orders: true } }, orders: true, photographer: true },
  });
  return matches.map((m) => ({ match: m, stats: computeMatchStats(m as MatchWithRels) }));
}

export function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// Clé de jour locale zéro-paddée "YYYY-MM-DD" — utilisée pour VideoPost.day / DailyLog.day.
export function localDay(d: Date = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
export function dayBounds(d: Date = new Date()) {
  const start = startOfDay(d);
  return { start, end: new Date(start.getTime() + 86400000) };
}

export async function getSidebarStats() {
  const now = new Date();
  const monthStart = startOfMonth(now);
  const todayStart = dayBounds(now).start;
  const [relancesCount, paid, monthlyGoal, dailyGoal, incomes] = await Promise.all([
    prisma.player.count({ where: { status: { in: ["Interested", "Contacted", "Preview Sent"] }, match: { status: { not: "Completed" } } } }),
    prisma.order.findMany({ where: { paid: true, paidAt: { gte: monthStart }, match: { countRevenue: true } } }),
    getMonthlyGoal(),
    getDailyGoal(),
    prisma.income.findMany({ where: { date: { gte: monthStart } }, select: { amount: true, date: true } }),
  ]);
  const monthIncome = incomes.reduce((s, i) => s + i.amount, 0);
  const monthRevenue = paid.reduce((s, o) => s + orderNet(o), 0) + monthIncome;
  const todayRevenue =
    paid.filter((o) => o.paidAt && o.paidAt >= todayStart).reduce((s, o) => s + orderNet(o), 0) +
    incomes.filter((i) => i.date >= todayStart).reduce((s, i) => s + i.amount, 0);
  return { relancesCount, monthRevenue, monthlyGoal, dailyGoal, todayRevenue };
}

export type RevPeriod = { value: number; count: number; delta: number | null };

export async function getDashboard() {
  const all = await getMatchesWithStats();
  const today = new Date(); // vraie date du jour
  const monthStart = startOfMonth(today);
  const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);

  // seules les commandes de matchs comptés dans les revenus
  const allPaid = await prisma.order.findMany({ where: { paid: true, match: { countRevenue: true } } });
  // revenus hors match (comptés dans l'argent généré)
  const incomes = await prisma.income.findMany({ select: { amount: true, date: true } });

  // --- Argent généré par unité de temps (aujourd'hui / semaine / mois / année) ---
  const sumNet = (os: typeof allPaid) => os.reduce((s, o) => s + orderNet(o), 0);
  const incSum = (start: Date, end?: Date) => incomes.filter((i) => i.date >= start && (!end || i.date < end)).reduce((s, i) => s + i.amount, 0);
  function periodRev(start: Date, prevStart: Date, prevEnd: Date): RevPeriod {
    const cur = allPaid.filter((o) => o.paidAt && o.paidAt >= start);
    const prev = allPaid.filter((o) => o.paidAt && o.paidAt >= prevStart && o.paidAt < prevEnd);
    const value = sumNet(cur) + incSum(start), pv = sumNet(prev) + incSum(prevStart, prevEnd);
    return { value, count: cur.length, delta: pv ? (value - pv) / pv : null };
  }
  const dStart = startOfDay(today);
  const revenue = {
    today: periodRev(dStart, startOfDay(new Date(today.getTime() - 86400000)), dStart),
    week: periodRev(new Date(today.getTime() - 7 * 86400000), new Date(today.getTime() - 14 * 86400000), new Date(today.getTime() - 7 * 86400000)),
    month: periodRev(monthStart, lastMonthStart, monthStart),
    year: periodRev(new Date(today.getFullYear(), 0, 1), new Date(today.getFullYear() - 1, 0, 1), new Date(today.getFullYear(), 0, 1)),
  };
  const revenueMonth = revenue.month.value;
  const revenueDelta = revenue.month.delta;
  const ordersThisMonth = revenue.month.count;
  const ordersDelta = (() => {
    const cur = allPaid.filter((o) => o.paidAt && o.paidAt >= monthStart).length;
    const prev = allPaid.filter((o) => o.paidAt && o.paidAt >= lastMonthStart && o.paidAt < monthStart).length;
    return prev ? (cur - prev) / prev : null;
  })();

  // 30-day daily series + 12-month series (for the period sparklines)
  const days: Date[] = [];
  for (let i = 29; i >= 0; i--) days.push(new Date(today.getTime() - i * 86400000));
  const revByDayMap: Record<string, number> = {};
  const ordByDayMap: Record<string, number> = {};
  const yearArr = new Array(12).fill(0);
  for (const o of allPaid) {
    if (!o.paidAt) continue;
    const k = dayKey(o.paidAt);
    revByDayMap[k] = (revByDayMap[k] ?? 0) + orderNet(o);
    ordByDayMap[k] = (ordByDayMap[k] ?? 0) + 1;
    if (o.paidAt.getFullYear() === today.getFullYear()) yearArr[o.paidAt.getMonth()] += orderNet(o);
  }
  for (const i of incomes) {
    const k = dayKey(i.date);
    revByDayMap[k] = (revByDayMap[k] ?? 0) + i.amount;
    if (i.date.getFullYear() === today.getFullYear()) yearArr[i.date.getMonth()] += i.amount;
  }
  const revenueSeries = days.map((d) => revByDayMap[dayKey(d)] ?? 0);
  const ordersSeries = days.map((d) => ordByDayMap[dayKey(d)] ?? 0);
  const revenueYearSeries = yearArr;
  const revenueWeekSeries = revenueSeries.slice(-7);

  // per-match series (date asc)
  const asc = [...all].sort((a, b) => (a.match.date?.getTime() ?? 0) - (b.match.date?.getTime() ?? 0));
  const remainingSeries = asc.map((a) => a.stats.remaining);
  const conversionSeries = asc.map((a) => a.stats.conversion * 100);

  const activeMatches = all.filter((a) =>
    ["Sales Active", "Previews Ready", "Delivery", "Culling"].includes(a.match.status)
  );

  const counted = all.filter((a) => a.match.countRevenue !== false);
  const collectedAll = counted.reduce((s, a) => s + a.stats.collected, 0);
  const potentialAll = counted.reduce((s, a) => s + a.stats.potential, 0);

  // Conversion this month vs all
  const conversionRate = (() => {
    const prospects = all.reduce((s, a) => s + a.stats.prospects, 0);
    const paid = all.reduce((s, a) => s + a.stats.paid, 0);
    return prospects ? paid / prospects : 0;
  })();

  // potential count = players without paid order, not lost
  const potentialCount = all.reduce(
    (s, a) => s + a.match.players.filter((p) => p.status !== "Lost" && !p.orders.some((o) => o.paid)).length,
    0
  );

  // Action lists (always derived → never stale)
  // sales relances exclude matches whose sales are closed (status Completed)
  const openMatch = { match: { status: { not: "Completed" } } };
  const toRelance = await prisma.player.findMany({
    where: { status: { in: ["Interested", "Contacted", "Preview Sent"] }, ...openMatch },
    include: { match: true },
    orderBy: { lastContact: "asc" },
  });
  const igMissing = await prisma.player.findMany({
    where: { OR: [{ igStatus: "NotFound" }, { status: "IG Not Found" }], ...openMatch },
    include: { match: true },
    take: 50,
  });
  const paidNotDelivered = await prisma.order.findMany({
    where: { paid: true, deliveryStatus: { not: "Delivered" } },
    include: { player: true, match: true },
    orderBy: { deadline: "asc" },
  });
  const todayDay = startOfDay(today);
  // en retard = échéance AVANT aujourd'hui (une livraison prévue pour aujourd'hui n'est pas en retard)
  const overdueDeliveries = paidNotDelivered.filter((o) => o.deadline && startOfDay(o.deadline) < todayDay);
  const dueTodayDeliveries = paidNotDelivered.filter((o) => o.deadline && startOfDay(o.deadline).getTime() === todayDay.getTime());
  const soonDeadline = paidNotDelivered.filter(
    (o) => o.deadline && o.deadline.getTime() - today.getTime() < 2 * 86400000
  );
  const askRepost = await prisma.player.findMany({
    where: { status: "Delivered", orders: { some: { repostCollected: false } } },
    include: { match: true, orders: true },
    take: 30,
  });
  // Relances planifiées ("réécris-moi le X") — non encore payées
  const scheduledRelances = await prisma.player.findMany({
    where: { nextFollowUp: { not: null }, NOT: { status: { in: ["Paid", "Delivered", "Repost Collected", "Lost"] } } },
    include: { match: true, orders: true },
    orderBy: { nextFollowUp: "asc" },
  });
  // Previews à envoyer: IG trouvé, contacté/prospect, mais pas encore d'aperçu
  const previewsToSend = await prisma.player.findMany({
    where: { igStatus: "Found", status: { in: ["Lead", "Contacted"] }, isProspect: false, ...openMatch },
    include: { match: true },
    take: 50,
  });

  // Livraisons par match (matchs ayant des commandes payées non livrées)
  const livraisonsParMatch = (() => {
    const map = new Map<string, { match: { id: string; name: string; competition: string | null; date: Date | null }; count: number; soonest: Date | null }>();
    for (const o of paidNotDelivered) {
      const cur = map.get(o.matchId) ?? { match: { id: o.match.id, name: o.match.name, competition: o.match.competition, date: o.match.date }, count: 0, soonest: null };
      cur.count++;
      if (o.deadline && (!cur.soonest || o.deadline < cur.soonest)) cur.soonest = o.deadline;
      map.set(o.matchId, cur);
    }
    return [...map.values()].sort((a, b) => (a.soonest?.getTime() ?? Infinity) - (b.soonest?.getTime() ?? Infinity));
  })();

  // Prochains matchs (à venir)
  const upcomingMatches = await prisma.match.findMany({
    where: { date: { gte: new Date(today.getTime() - 12 * 3600000) }, status: "Scheduled" },
    orderBy: { date: "asc" },
    take: 5,
  });

  // Pipeline overview "matchs en cours"
  const pipelineGroups = [
    { key: "Culling", label: "Culling", statuses: ["Shot", "Imported", "Culling"] },
    { key: "Previews", label: "Previews", statuses: ["Previews Ready"] },
    { key: "Sales", label: "Sales actives", statuses: ["Sales Active"] },
    { key: "Delivery", label: "Livraison", statuses: ["Delivery"] },
    { key: "Done", label: "Terminé", statuses: ["Completed"] },
  ].map((g) => {
    const ms = all.filter((a) => g.statuses.includes(a.match.status));
    const photos = ms.reduce((s, a) => s + (a.match.totalPhotos ?? 0), 0);
    const players = ms.reduce((s, a) => s + a.stats.prospects, 0);
    const orders = ms.reduce((s, a) => s + a.stats.paid, 0);
    let progress = 0;
    if (g.key === "Culling") progress = avg(ms.map((a) => ([a.match.clusteringDone, a.match.firstCullDone, a.match.finalPackDone].filter(Boolean).length / 3)));
    else if (g.key === "Previews") progress = ms.length ? 0.75 : 0;
    else if (g.key === "Sales") progress = avg(ms.map((a) => a.stats.conversion));
    else if (g.key === "Delivery") progress = avg(ms.map((a) => (a.stats.paid ? a.stats.delivered / a.stats.paid : 0)));
    else progress = ms.length ? 1 : 0;
    return { key: g.key, label: g.label, count: ms.length, photos, players, orders, progress };
  });

  const manualTasks = await prisma.task.findMany({
    where: { done: false },
    include: { match: true },
    orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
  });

  // --- Snapshot du jour (faits manuels + stats dérivées) ---
  const todaySnapshot = await computeDaySnapshot(localDay(today));
  const dailyGoal = await getDailyGoal();

  return {
    today,
    todaySnapshot,
    dailyGoal,
    revenue,
    revenueYearSeries,
    revenueWeekSeries,
    revenueMonth,
    revenueDelta,
    revenueSeries,
    ordersThisMonth,
    ordersDelta,
    ordersSeries,
    conversionRate,
    conversionSeries,
    remainingSeries,
    potentialAll,
    potentialCount,
    activeMatches: activeMatches.length,
    collectedAll,
    leftOnTable: potentialAll - collectedAll,
    toRelance,
    scheduledRelances,
    igMissing,
    previewsToSend,
    paidNotDelivered,
    livraisonsParMatch,
    soonDeadline,
    overdueDeliveries,
    dueTodayDeliveries,
    askRepost,
    upcomingMatches,
    pipelineGroups,
    manualTasks,
    matchesNeedingCulling: all.filter((a) => ["Culling", "Imported", "Shot"].includes(a.match.status)),
    all,
  };
}

function avg(xs: number[]) {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;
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
  videos: { id: string; type: string }[];
  filmedByMe: boolean;
  filmedByPhotographer: boolean;
};

// Snapshot d'un jour donné ("YYYY-MM-DD") : stats dérivées + faits manuels (vidéos, filmé).
export async function computeDaySnapshot(dayStr: string): Promise<SnapshotData> {
  const { start, end } = dayBounds(new Date(dayStr + "T12:00:00"));
  const [paidOrders, deliveries, acts, leads, videos, log, dayIncome] = await Promise.all([
    prisma.order.findMany({ where: { paid: true, paidAt: { gte: start, lt: end }, match: { countRevenue: true } } }),
    prisma.order.count({ where: { deliveredAt: { gte: start, lt: end } } }),
    prisma.activityLog.findMany({ where: { createdAt: { gte: start, lt: end } }, select: { type: true } }),
    prisma.inboundLead.count({ where: { createdAt: { gte: start, lt: end } } }),
    prisma.videoPost.findMany({ where: { day: dayStr }, orderBy: { createdAt: "asc" } }),
    prisma.dailyLog.findUnique({ where: { day: dayStr } }),
    prisma.income.aggregate({ where: { date: { gte: start, lt: end } }, _sum: { amount: true } }),
  ]);
  const videosByType: Record<string, number> = {};
  for (const v of videos) videosByType[v.type] = (videosByType[v.type] ?? 0) + 1;
  return {
    day: dayStr,
    revenue: paidOrders.reduce((s, o) => s + orderNet(o), 0) + (dayIncome._sum.amount ?? 0),
    orders: paidOrders.length,
    deliveries,
    outreach: acts.filter((a) => a.type !== "followup").length,
    followups: acts.filter((a) => a.type === "followup").length,
    leads,
    videosTotal: videos.length,
    videosByType,
    videos: videos.map((v) => ({ id: v.id, type: v.type })),
    filmedByMe: log?.filmedByMe ?? false,
    filmedByPhotographer: log?.filmedByPhotographer ?? false,
  };
}
