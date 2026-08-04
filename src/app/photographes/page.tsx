import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { PhotographersView, type PhotographerRow, type MatchOption } from "@/components/PhotographersView";

export const dynamic = "force-dynamic";

export default async function PhotographesPage() {
  const [photographers, matches] = await Promise.all([
    prisma.photographer.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        matches: {
          orderBy: [{ date: "desc" }],
          select: {
            id: true, name: true, date: true, status: true,
            photographerStatus: true, photographerFee: true, photographerPaid: true,
          },
        },
      },
    }),
    prisma.match.findMany({
      orderBy: [{ date: "desc" }],
      take: 60,
      select: { id: true, name: true, date: true, photographerId: true },
    }),
  ]);

  const rows: PhotographerRow[] = photographers.map((p) => ({
    id: p.id, name: p.name, email: p.email, phone: p.phone, insta: p.insta,
    portalToken: p.portalToken, ratePerMatch: p.ratePerMatch, active: p.active,
    matches: p.matches.map((m) => ({
      id: m.id, name: m.name,
      date: m.date ? m.date.toISOString() : null,
      status: m.status,
      photographerStatus: m.photographerStatus,
      fee: m.photographerFee ?? p.ratePerMatch,
      paid: m.photographerPaid,
    })),
  }));

  const options: MatchOption[] = matches.map((m) => ({
    id: m.id, name: m.name, date: m.date ? m.date.toISOString() : null, photographerId: m.photographerId,
  }));

  const totalDue = rows.reduce(
    (s, p) => s + p.matches.filter((m) => m.photographerStatus === "Accepté" && !m.paid).reduce((a, m) => a + m.fee, 0), 0);

  return (
    <div>
      <PageHeader
        title="Photographes"
        subtitle={`${rows.length} photographe${rows.length > 1 ? "s" : ""}${totalDue > 0 ? ` · ${Math.round(totalDue)} $ à payer` : ""} — chacun a son lien de portail`}
      />
      <div className="p-6"><PhotographersView photographers={rows} matches={options} /></div>
    </div>
  );
}
