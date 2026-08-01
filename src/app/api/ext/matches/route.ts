import { prisma } from "@/lib/db";
import { jsonCors, corsOptions } from "@/lib/extCors";

export const dynamic = "force-dynamic";

export function OPTIONS() { return corsOptions(); }

export async function GET() {
  const ms = await prisma.match.findMany({
    orderBy: { date: "desc" },
    select: { id: true, name: true, date: true, competition: true, _count: { select: { players: true } } },
  });
  return jsonCors({
    matches: ms.map((m) => ({
      id: m.id, name: m.name, competition: m.competition,
      date: m.date ? m.date.toISOString() : null, players: m._count.players,
    })),
  });
}
