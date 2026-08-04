import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Créer / mettre à jour une session de transfert (appelé par PhotoDump Pro).
// Protégé par PIPELINE_API_KEY (voir src/middleware.ts).
//
// POST { id?, matchId?, matchName, photographer?, stage, progress?, filesDone?,
//        filesTotal?, message?, driveLink?, totalPhotos? }
// → { ok: true, id }   ← renvoyer `id` aux appels suivants pour mettre à jour la même session.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const {
    id, matchId, matchName, photographer, stage, progress,
    filesDone, filesTotal, message, driveLink, totalPhotos,
  } = b as Record<string, unknown>;

  const num = (v: unknown, def = 0) => (typeof v === "number" && Number.isFinite(v) ? v : def);
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const stageStr = str(stage) ?? "copy";
  const finished = stageStr === "done" || stageStr === "error";

  const data = {
    matchId: str(matchId),
    matchName: str(matchName) ?? "Sans nom",
    photographer: str(photographer),
    stage: stageStr,
    progress: Math.max(0, Math.min(1, num(progress))),
    filesDone: Math.round(num(filesDone)),
    filesTotal: Math.round(num(filesTotal)),
    message: str(message),
    driveLink: str(driveLink),
    finishedAt: finished ? new Date() : null,
  };

  let sessionId = str(id);
  if (sessionId) {
    // updateMany : ne lève pas d'erreur si l'id n'existe plus (session purgée côté CRM)
    const res = await prisma.uploadSession.updateMany({ where: { id: sessionId }, data });
    if (res.count === 0) sessionId = null;
  }
  if (!sessionId) {
    sessionId = (await prisma.uploadSession.create({ data })).id;
  }

  // Transfert terminé → on reporte l'info utile sur le match
  if (stageStr === "done" && data.matchId) {
    const patch: Record<string, unknown> = {};
    if (data.driveLink) patch.driveLink = data.driveLink;
    const photos = Math.round(num(totalPhotos, data.filesTotal));
    if (photos > 0) patch.totalPhotos = photos;
    if (Object.keys(patch).length) {
      await prisma.match.update({ where: { id: data.matchId }, data: patch }).catch(() => {});
    }
  }

  return Response.json({ ok: true, id: sessionId });
}
