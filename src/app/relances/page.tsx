import { getDashboard } from "@/lib/queries";
import { PageHeader } from "@/components/ui";
import { RelancesView, RelRow } from "@/components/RelancesView";

export const dynamic = "force-dynamic";

export default async function RelancesPage() {
  const d = await getDashboard();

  const relSub = (status: string, igStatus: string) => {
    if (status === "Interested") return "Intéressé, en attente de paiement";
    if (status === "Preview Sent") return "Preview envoyée, aucune réponse";
    if (igStatus === "Found") return "IG trouvé, aperçu à envoyer";
    return "À contacter";
  };

  const data: Record<string, RelRow[]> = {
    scheduled: d.scheduledRelances.map((p) => ({
      playerId: p.id, name: p.name, jersey: p.jersey, insta: p.insta, photo: p.photo, matchId: p.matchId, matchName: p.match.name,
      status: p.status, igStatus: p.igStatus, sub: relSub(p.status, p.igStatus),
      dmLink: p.dmLink, followUpDate: p.nextFollowUp ? p.nextFollowUp.toISOString() : null,
      order: p.orders?.[0] ? { id: p.orders[0].id, paid: p.orders[0].paid, deliveryStatus: p.orders[0].deliveryStatus, repostCollected: p.orders[0].repostCollected } : null,
    })),
    relances: d.toRelance.map((p) => ({
      playerId: p.id, name: p.name, jersey: p.jersey, insta: p.insta, photo: p.photo, matchId: p.matchId, matchName: p.match.name,
      status: p.status, igStatus: p.igStatus, sub: relSub(p.status, p.igStatus), order: null,
    })),
    ig: d.igMissing.map((p) => ({
      playerId: p.id, name: p.name, jersey: p.jersey, insta: null, photo: p.photo, matchId: p.matchId, matchName: p.match.name,
      status: p.status, igStatus: "NotFound", sub: `#${p.jersey ?? "?"} · ${p.team ?? "—"}`, order: null,
    })),
    previews: d.previewsToSend.map((p) => ({
      playerId: p.id, name: p.name, jersey: p.jersey, insta: p.insta, photo: p.photo, matchId: p.matchId, matchName: p.match.name,
      status: p.status, igStatus: p.igStatus, sub: "IG trouvé, preview non envoyée", order: null,
    })),
    deliveries: d.paidNotDelivered.map((o) => ({
      playerId: o.player.id, name: o.player.name, jersey: o.player.jersey, insta: o.player.insta, photo: o.player.photo,
      matchId: o.matchId, matchName: o.match.name, status: o.player.status, igStatus: o.player.igStatus,
      sub: "Payé, en attente de livraison",
      order: { id: o.id, paid: o.paid, deliveryStatus: o.deliveryStatus, repostCollected: o.repostCollected },
    })),
    reposts: d.askRepost.map((p) => ({
      playerId: p.id, name: p.name, jersey: p.jersey, insta: p.insta, photo: p.photo, matchId: p.matchId, matchName: p.match.name,
      status: p.status, igStatus: p.igStatus, sub: "Livré — demander un repost / témoignage",
      order: p.orders?.[0] ? { id: p.orders[0].id, paid: p.orders[0].paid, deliveryStatus: p.orders[0].deliveryStatus, repostCollected: p.orders[0].repostCollected } : null,
    })),
  };

  const total = data.relances.length + data.ig.length + data.previews.length + data.deliveries.length + data.reposts.length;
  const dueToday = data.scheduled.filter((r) => r.followUpDate && new Date(r.followUpDate).setHours(0, 0, 0, 0) <= new Date().setHours(0, 0, 0, 0)).length;
  const sub = dueToday > 0
    ? `${dueToday} relance${dueToday > 1 ? "s" : ""} à faire aujourd'hui · ${total} autres actions en attente`
    : `${total} actions de suivi en attente — débloque l'argent`;

  return (
    <div>
      <PageHeader title="Relances" subtitle={sub} />
      <div className="p-6"><RelancesView data={data} /></div>
    </div>
  );
}
