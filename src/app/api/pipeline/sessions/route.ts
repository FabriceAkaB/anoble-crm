import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Lecture des transferts récents — alimente l'affichage « Transferts en cours »
// (dashboard admin + portail trieur). Lecture seule, aucune donnée client.
export async function GET() {
  const since = new Date(Date.now() - 24 * 3600_000);
  const rows = await prisma.uploadSession.findMany({
    where: { OR: [{ finishedAt: null }, { updatedAt: { gte: since } }] },
    orderBy: { updatedAt: "desc" },
    take: 20,
    select: {
      id: true, matchId: true, matchName: true, photographer: true,
      stage: true, progress: true, filesDone: true, filesTotal: true,
      message: true, driveLink: true, startedAt: true, updatedAt: true, finishedAt: true,
    },
  });
  return Response.json({ sessions: rows });
}
