import { prisma } from "@/lib/db";
import { suggestedPrice } from "@/lib/pricing";

export type ExtPlayer = {
  id: string; name: string; jersey: string | null; team: string | null; nbPhotos: number | null;
  status: string; photo: string | null; isProspect: boolean; insta: string | null;
  email: string | null; notes: string | null; dmLink: string | null; nextFollowUp: string | null;
  matchId: string; matchName: string; suggested: number;
  order: { id: string; paid: boolean; price: number; deliveryStatus: string; paidAt: string | null; deadline: string | null } | null;
};

type FullPlayer = NonNullable<Awaited<ReturnType<typeof fetchFull>>>;

function fetchFull(id: string) {
  return prisma.player.findUnique({
    where: { id },
    include: { match: { select: { id: true, name: true } }, orders: { orderBy: { createdAt: "asc" } } },
  });
}

export function serializePlayer(p: FullPlayer): ExtPlayer {
  const o = p.orders[0];
  return {
    id: p.id, name: p.name, jersey: p.jersey, team: p.team, nbPhotos: p.nbPhotos, status: p.status,
    photo: p.photo, isProspect: p.isProspect, insta: p.insta, email: p.parentEmail, notes: p.notes,
    dmLink: p.dmLink, nextFollowUp: p.nextFollowUp ? p.nextFollowUp.toISOString() : null,
    matchId: p.matchId, matchName: p.match.name, suggested: suggestedPrice(p.nbPhotos, p.team),
    order: o ? {
      id: o.id, paid: o.paid, price: o.price - o.discount + o.upsells, deliveryStatus: o.deliveryStatus,
      paidAt: o.paidAt ? o.paidAt.toISOString() : null, deadline: o.deadline ? o.deadline.toISOString() : null,
    } : null,
  };
}

export async function getFullPlayer(id: string): Promise<ExtPlayer | null> {
  const p = await fetchFull(id);
  return p ? serializePlayer(p) : null;
}

// SQLite has no case-insensitive filter → compare in JS.
// A real person can have several player records (one per match) → return all.
export async function findAllPlayerIdsByInsta(insta: string): Promise<string[]> {
  const handle = insta.trim().replace(/^@/, "").toLowerCase();
  if (!handle) return [];
  const cands = await prisma.player.findMany({
    where: { insta: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { id: true, insta: true },
  });
  return cands.filter((c) => (c.insta || "").toLowerCase() === handle).map((c) => c.id);
}
