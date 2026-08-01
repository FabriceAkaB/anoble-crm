import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { suggestedPrice } from "@/lib/pricing";
import { PlayerProfile, ProfilePlayer, PlayerPost } from "@/components/PlayerProfile";

export const dynamic = "force-dynamic";

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p, rawPosts] = await Promise.all([
    prisma.player.findUnique({
      where: { id },
      include: { orders: { orderBy: { createdAt: "asc" } }, match: { select: { id: true, name: true } } },
    }),
    prisma.contentPost.findMany({
      where: { playerId: id },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, type: true, date: true, status: true },
    }),
  ]);
  if (!p) notFound();

  const player: ProfilePlayer = {
    id: p.id, name: p.name, jersey: p.jersey, team: p.team, insta: p.insta, igStatus: p.igStatus,
    nbPhotos: p.nbPhotos, status: p.status, photo: p.photo, parentName: p.parentName,
    parentPhone: p.parentPhone, parentEmail: p.parentEmail, notes: p.notes, dmLink: p.dmLink, isInfluencer: p.isInfluencer,
    suggested: suggestedPrice(p.nbPhotos, p.team), matchId: p.matchId, matchName: p.match.name,
    orders: p.orders.map((o) => ({
      id: o.id, package: o.package, price: o.price, discount: o.discount, upsells: o.upsells,
      paid: o.paid, paidAt: o.paidAt ? o.paidAt.toISOString() : null, deliveryStatus: o.deliveryStatus,
      deadline: o.deadline ? o.deadline.toISOString() : null, finalLink: o.finalLink, repostCollected: o.repostCollected,
    })),
  };

  const posts: PlayerPost[] = rawPosts.map((pp) => ({
    id: pp.id, title: pp.title, type: pp.type,
    date: pp.date ? pp.date.toISOString() : null,
    status: pp.status,
  }));

  return <PlayerProfile player={player} posts={posts} />;
}
