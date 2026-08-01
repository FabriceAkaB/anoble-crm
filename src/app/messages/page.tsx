import { PageHeader } from "@/components/ui";
import { MessageTemplatesView } from "@/components/MessageTemplatesView";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const templates = await prisma.messageTemplate.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return (
    <div>
      <PageHeader
        title="Messages"
        subtitle="Tes raccourcis de messages — dispo en 1 clic dans l'extension Instagram"
      />
      <div className="p-6">
        <MessageTemplatesView
          templates={templates.map((t) => ({
            id: t.id, title: t.title, category: t.category, body: t.body, usedCount: t.usedCount,
          }))}
        />
      </div>
    </div>
  );
}
