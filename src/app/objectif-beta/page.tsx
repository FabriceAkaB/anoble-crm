import { PageHeader } from "@/components/ui";
import { GoalPlannerBeta } from "@/components/GoalPlannerBeta";
import { getSidebarStats, orderNet, startOfMonth } from "@/lib/queries";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ObjectifBetaPage() {
  const { monthRevenue, monthlyGoal, dailyGoal, todayRevenue } = await getSidebarStats();
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  const firstWeekday = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7; // Lun=0
  const monthLabel = now.toLocaleDateString("fr-CA", { month: "long", year: "numeric" });

  const monthStart = startOfMonth(now);
  const paid = await prisma.order.findMany({
    where: { paid: true, paidAt: { gte: monthStart }, match: { countRevenue: true } },
    select: { paidAt: true, price: true, discount: true, upsells: true },
  });
  const incomes = await prisma.income.findMany({ where: { date: { gte: monthStart } }, select: { amount: true, date: true } });
  const dailyRevenue = new Array(daysInMonth).fill(0);
  for (const o of paid) if (o.paidAt) dailyRevenue[o.paidAt.getDate() - 1] += orderNet(o as never);
  for (const i of incomes) dailyRevenue[i.date.getDate() - 1] += i.amount;

  return (
    <div>
      <PageHeader title="Objectif β" subtitle="Version bêta — planifie tes matchs et distribue leur potentiel pour des prédictions plus fiables" />
      <div className="p-6">
        <GoalPlannerBeta
          initialGoal={monthlyGoal}
          initialDailyGoal={dailyGoal}
          todayRevenue={todayRevenue}
          monthRevenue={monthRevenue}
          daysInMonth={daysInMonth}
          dayOfMonth={dayOfMonth}
          firstWeekday={firstWeekday}
          monthLabel={monthLabel}
          dailyRevenue={dailyRevenue}
        />
      </div>
    </div>
  );
}
