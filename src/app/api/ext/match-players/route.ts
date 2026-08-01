import { prisma } from "@/lib/db";
import { jsonCors, corsOptions } from "@/lib/extCors";

export const dynamic = "force-dynamic";

export function OPTIONS() { return corsOptions(); }

export async function GET(req: Request) {
  const matchId = new URL(req.url).searchParams.get("matchId");
  if (!matchId) return jsonCors({ players: [] });
  const ps = await prisma.player.findMany({
    where: { matchId, isProspect: false },
    orderBy: [{ team: "asc" }, { name: "asc" }],
    select: { id: true, name: true, jersey: true, team: true, nbPhotos: true, insta: true, photo: true },
  });
  return jsonCors({ players: ps });
}
