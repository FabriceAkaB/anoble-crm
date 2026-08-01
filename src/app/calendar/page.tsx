import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ContentTodo, PostLite, PlayerLite } from "@/components/ContentTodo";
import { localDay } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  const todayStr = localDay();
  const [posts, players, videos, videoTypeRows] = await Promise.all([
    prisma.contentPost.findMany({
      include: { player: { select: { id: true, name: true, photo: true } } },
      orderBy: [{ createdAt: "desc" }],
    }),
    prisma.player.findMany({ select: { id: true, name: true, jersey: true }, where: { isProspect: false }, orderBy: { name: "asc" } }),
    prisma.videoPost.findMany({ where: { day: todayStr }, orderBy: { createdAt: "asc" } }),
    prisma.videoPost.findMany({ select: { type: true }, distinct: ["type"] }),
  ]);

  const rows: PostLite[] = posts.map((p) => ({
    id: p.id, title: p.title, type: p.type, date: p.date ? p.date.toISOString() : null, status: p.status,
    notes: p.notes, player: p.player ? { id: p.player.id, name: p.player.name, photo: p.player.photo } : null,
  }));
  const pl: PlayerLite[] = players.map((p) => ({ id: p.id, name: p.name, jersey: p.jersey }));
  const videosToday = videos.map((v) => ({ id: v.id, type: v.type }));
  const usedVideoTypes = Array.from(new Set(videoTypeRows.map((v) => v.type)));

  const todo = rows.filter((r) => r.status !== "Posted").length;

  return (
    <div>
      <PageHeader title="Contenu" subtitle={`To-do de contenu — ${todo} à poster. Ajoute un type, lie un joueur, note le lien musique / le dossier.`} />
      <div className="p-6"><ContentTodo posts={rows} players={pl} videosToday={videosToday} usedVideoTypes={usedVideoTypes} /></div>
    </div>
  );
}
