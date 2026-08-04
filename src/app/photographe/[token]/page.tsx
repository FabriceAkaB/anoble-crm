import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PhotographerPortal, type PortalMatch } from "@/components/PhotographerPortal";
import { UploadSessions } from "@/components/UploadSessions";
import { Camera } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PhotographerPortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const photographer = await prisma.photographer.findUnique({
    where: { portalToken: token },
    include: {
      matches: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        select: {
          id: true, name: true, team: true, opponent: true, competition: true,
          location: true, date: true, status: true,
          photographerStatus: true, photographerFee: true, photographerPaid: true,
        },
      },
    },
  });

  if (!photographer || !photographer.active) notFound();

  const rows: PortalMatch[] = photographer.matches.map((m) => ({
    id: m.id, name: m.name, team: m.team, opponent: m.opponent,
    competition: m.competition, location: m.location,
    date: m.date ? m.date.toISOString() : null,
    status: m.status,
    photographerStatus: m.photographerStatus,
    fee: m.photographerFee ?? photographer.ratePerMatch,
    paid: m.photographerPaid,
  }));

  return (
    <main className="min-h-screen bg-[var(--bg)]">
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:py-8">
        <header className="mb-5 border-b border-[var(--line)] pb-5">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Camera size={18} />
            </span>
            <p className="text-sm font-semibold text-slate-500">Portail photographe Anoble</p>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">Bonjour {photographer.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Tes matchs, tes demandes en attente et tes gains — {photographer.ratePerMatch} $ par match.
          </p>
        </header>

        {/* Transferts en cours (visible aussi pour le photographe) */}
        <div className="mb-5">
          <UploadSessions compact />
        </div>

        <PhotographerPortal token={token} matches={rows} />
      </div>
    </main>
  );
}
