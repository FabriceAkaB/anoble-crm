import { prisma } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/ui";
import { OrdersView, OrderRow } from "@/components/OrdersView";
import { orderNet } from "@/lib/queries";
import { fmtMoney } from "@/lib/pricing";
import { DollarSign, Truck, CircleAlert } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const orders = await prisma.order.findMany({
    include: { player: { select: { name: true, insta: true, photo: true, team: true } }, match: { select: { name: true } } },
    orderBy: [{ deadline: "asc" }],
  });

  const rows: OrderRow[] = orders.map((o) => ({
    id: o.id, matchId: o.matchId, matchName: o.match.name, playerId: o.playerId, playerName: o.player.name, playerInsta: o.player.insta,
    team: o.player.team, priority: o.priority,
    playerPhoto: o.player.photo, package: o.package, net: orderNet(o), paid: o.paid, status: o.status, deliveryStatus: o.deliveryStatus, packReady: o.packReady, isUpsell: o.isUpsell,
    paidAt: o.paidAt ? o.paidAt.toISOString() : null, deadline: o.deadline ? o.deadline.toISOString() : null, express: o.express, finalLink: o.finalLink,
  }));

  const collected = rows.filter((r) => r.paid).reduce((s, r) => s + r.net, 0);
  const unpaid = rows.filter((r) => !r.paid);
  const toDeliver = rows.filter((r) => r.paid && r.deliveryStatus !== "Delivered");

  return (
    <div>
      <PageHeader title="Commandes" subtitle={`${rows.length} commandes`} />
      <div className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="À livrer" value={toDeliver.length} sub="Payées, non livrées — priorité" icon={<Truck size={18} />} accent="text-teal-500" />
          <StatCard label="Encaissé" value={fmtMoney(collected)} sub={`${rows.filter((r) => r.paid).length} commandes payées`} icon={<DollarSign size={18} />} />
          <StatCard label="Non payées" value={unpaid.length} sub="Paiement en attente" icon={<CircleAlert size={18} />} accent="text-rose-500" />
        </div>
        <OrdersView rows={rows} />
      </div>
    </div>
  );
}
