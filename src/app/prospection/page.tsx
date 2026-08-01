import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ProspectionView } from "@/components/ProspectionView";

export const dynamic = "force-dynamic";

export default async function ProspectionPage() {
  const since = new Date(); since.setDate(since.getDate() - 400);
  const [activities, leads] = await Promise.all([
    prisma.activityLog.findMany({
      where: { createdAt: { gte: since } },
      select: { id: true, type: true, insta: true, email: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.inboundLead.findMany({
      select: { id: true, insta: true, email: true, source: true, converted: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div>
      <PageHeader title="Prospection" subtitle="Qui tu as contacté, relancé, et qui t'a contacté — suis l'effort et son évolution" />
      <div className="p-6">
        <ProspectionView
          activities={activities.map((a) => ({ id: a.id, type: a.type, insta: a.insta, email: a.email, at: a.createdAt.toISOString() }))}
          leads={leads.map((l) => ({ id: l.id, insta: l.insta, email: l.email, source: l.source, converted: l.converted, at: l.createdAt.toISOString() }))}
        />
      </div>
    </div>
  );
}
