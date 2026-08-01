import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { PlayersView, PlayerRow } from "@/components/PlayersView";
import { orderNet } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  const players = await prisma.player.findMany({
    include: { match: { select: { name: true } }, orders: true },
    orderBy: [{ updatedAt: "desc" }],
  });

  const rows: PlayerRow[] = players.map((p) => {
    const paidOrders = p.orders.filter((o) => o.paid);
    return {
      id: p.id, matchId: p.matchId, matchName: p.match.name, name: p.name, jersey: p.jersey,
      team: p.team, insta: p.insta, igStatus: p.igStatus, nbPhotos: p.nbPhotos, status: p.status,
      paid: paidOrders.length > 0, amount: paidOrders.reduce((s, o) => s + orderNet(o), 0), photo: p.photo,
    };
  });

  return (
    <div>
      <PageHeader title="Joueurs" subtitle={`${rows.length} joueurs sur tous les matchs`} />
      <div className="p-6"><PlayersView rows={rows} /></div>
    </div>
  );
}
