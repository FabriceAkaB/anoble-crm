import { PageHeader } from "@/components/ui";
import { PhotoSortersView, type PhotoSorterRow, type PhotoSortingMatchRow } from "@/components/PhotoSortersView";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PhotoSortersPage() {
  const [sorters, matches] = await Promise.all([
    prisma.photoSorter.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { matches: true } } },
    }),
    prisma.match.findMany({
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        team: true,
        competition: true,
        date: true,
        driveLink: true,
        photoSorterId: true,
        photoSortingStatus: true,
        photoSortingPayment: true,
        photoSortingAmount: true,
        photoSortingNote: true,
      },
    }),
  ]);

  const sorterRows: PhotoSorterRow[] = sorters.map((sorter) => ({
    id: sorter.id,
    name: sorter.name,
    email: sorter.email,
    phone: sorter.phone,
    portalToken: sorter.portalToken,
    active: sorter.active,
    assignedCount: sorter._count.matches,
  }));

  const matchRows: PhotoSortingMatchRow[] = matches.map((match) => ({
    id: match.id,
    name: match.name,
    team: match.team,
    competition: match.competition,
    date: match.date ? match.date.toISOString() : null,
    driveLink: match.driveLink,
    photoSorterId: match.photoSorterId,
    photoSortingStatus: match.photoSortingStatus,
    photoSortingPayment: match.photoSortingPayment,
    photoSortingAmount: match.photoSortingAmount,
    photoSortingNote: match.photoSortingNote,
  }));

  const assigned = matchRows.filter((match) => match.photoSorterId).length;

  return (
    <div>
      <PageHeader
        title="Trieurs photo"
        subtitle={`${sorterRows.length} trieur${sorterRows.length > 1 ? "s" : ""} · ${assigned} match${assigned > 1 ? "s" : ""} assigné${assigned > 1 ? "s" : ""}`}
      />
      <div className="p-6">
        <PhotoSortersView sorters={sorterRows} matches={matchRows} />
      </div>
    </div>
  );
}
