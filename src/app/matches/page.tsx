import { getMatchesWithStats } from "@/lib/queries";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { MatchesView, MatchRow } from "@/components/MatchesView";
import { NewMatchButton } from "@/components/NewMatchButton";
import { IncomeManager, IncomeLite } from "@/components/IncomeManager";

export const dynamic = "force-dynamic";

export default async function MatchesPage() {
  const [data, photographers, incomes] = await Promise.all([
    getMatchesWithStats(),
    prisma.photographer.findMany({ select: { id: true, name: true } }),
    prisma.income.findMany({ orderBy: { date: "desc" }, take: 50 }),
  ]);
  const incomeRows: IncomeLite[] = incomes.map((i) => ({ id: i.id, amount: i.amount, date: i.date.toISOString(), type: i.type, source: i.source }));

  const rows: MatchRow[] = data.map(({ match, stats }) => ({
    id: match.id,
    name: match.name,
    team: match.team,
    competition: match.competition,
    date: match.date ? match.date.toISOString() : null,
    status: match.status,
    prospects: stats.prospects,
    paid: stats.paid,
    interested: stats.interested,
    collected: stats.collected,
    potential: stats.potential,
    conversion: stats.conversion,
  }));

  const totalCollected = rows.reduce((s, r) => s + r.collected, 0);

  return (
    <div>
      <PageHeader
        title="Matchs"
        subtitle={`${rows.length} matchs · ${totalCollected.toLocaleString("fr-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 })} encaissés`}
        actions={<NewMatchButton photographers={photographers} />}
      />
      <div className="space-y-5 p-6">
        <IncomeManager incomes={incomeRows} />
        <MatchesView rows={rows} />
      </div>
    </div>
  );
}
