import { notFound } from "next/navigation";
import { PhotoSorterPortal, type PortalMatchRow } from "@/components/PhotoSorterPortal";
import { UploadSessions } from "@/components/UploadSessions";
import { prisma } from "@/lib/db";
import { Scissors } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SorterPortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sorter = await prisma.photoSorter.findUnique({
    where: { portalToken: token },
    include: {
      matches: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          name: true,
          team: true,
          competition: true,
          date: true,
          driveLink: true,
          photoSortingStatus: true,
          photoSortingPayment: true,
          photoSortingAmount: true,
          photoSortingNote: true,
          photoSortingUpdatedAt: true,
        },
      },
    },
  });

  if (!sorter || !sorter.active) notFound();

  const rows: PortalMatchRow[] = sorter.matches.map((match) => ({
    id: match.id,
    name: match.name,
    team: match.team,
    competition: match.competition,
    date: match.date ? match.date.toISOString() : null,
    driveLink: match.driveLink,
    photoSortingStatus: match.photoSortingStatus,
    photoSortingPayment: match.photoSortingPayment,
    photoSortingAmount: match.photoSortingAmount,
    photoSortingNote: match.photoSortingNote,
    photoSortingUpdatedAt: match.photoSortingUpdatedAt ? match.photoSortingUpdatedAt.toISOString() : null,
  }));

  return (
    <main className="min-h-screen bg-[var(--bg)]">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                <Scissors size={18} />
              </span>
              <p className="text-sm font-semibold text-slate-500">Portail trieur Anoble</p>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">Bonjour {sorter.name}</h1>
            <p className="mt-1 text-sm text-slate-500">Suivi des matchs assignés et de l'avancement du tri photo.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-right">
            <p className="text-2xl font-bold tracking-tight text-slate-900">{rows.length}</p>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Match{rows.length > 1 ? "s" : ""}</p>
          </div>
        </header>

        {/* Transferts en cours — le trieur voit en direct où en sont les photos */}
        <div className="mb-5">
          <UploadSessions />
        </div>

        <PhotoSorterPortal token={token} matches={rows} />
      </div>
    </main>
  );
}
