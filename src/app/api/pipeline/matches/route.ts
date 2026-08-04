import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Liste des matchs proposés dans PhotoDump Pro (menu déroulant avant le transfert).
// Protégé par PIPELINE_API_KEY (voir src/middleware.ts).
export async function GET() {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const matches = await prisma.match.findMany({
    where: { OR: [{ date: { gte: since } }, { date: null }, { status: { notIn: ["Completed"] } }] },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 60,
    select: {
      id: true, name: true, team: true, opponent: true,
      competition: true, date: true, status: true, driveLink: true,
    },
  });
  return Response.json({
    matches: matches.map((m) => ({
      ...m,
      date: m.date ? m.date.toISOString() : null,
      // nom de dossier suggéré : « 2026-08-04_Revo-U15 »
      suggestedFolder: `${m.date ? m.date.toISOString().slice(0, 10) : "sans-date"}_${m.name.replace(/[^\w\-]+/g, "-")}`,
    })),
  });
}
