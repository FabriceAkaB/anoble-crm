import { prisma } from "@/lib/db";
import { jsonCors, corsOptions } from "@/lib/extCors";

export const dynamic = "force-dynamic";

export function OPTIONS() { return corsOptions(); }

function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }

async function todayCounts() {
  const since = startOfToday();
  const [outreach, followup, leads] = await Promise.all([
    prisma.activityLog.count({ where: { type: "outreach", createdAt: { gte: since } } }),
    prisma.activityLog.count({ where: { type: "followup", createdAt: { gte: since } } }),
    prisma.inboundLead.count({ where: { createdAt: { gte: since } } }),
  ]);
  return { outreach, followup, leads };
}

// GET → compteurs du jour
export async function GET() {
  return jsonCors({ ok: true, today: await todayCounts() });
}

// POST → enregistrer une action (outreach / followup) et renvoyer les compteurs à jour
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { type, insta, email, playerId } = body as { type?: string; insta?: string; email?: string; playerId?: string };
  if (type !== "outreach" && type !== "followup") {
    return jsonCors({ ok: false, error: "type invalide (outreach | followup)" }, { status: 400 });
  }
  const cleanInsta = (insta || "").trim().replace(/^@/, "") || null;
  const cleanEmail = (email || "").trim().toLowerCase() || null;
  // Jamais anonyme : il faut savoir c'est qui (insta OU email).
  if (!cleanInsta && !cleanEmail) {
    return jsonCors({ ok: false, error: "identité requise (insta ou email)" }, { status: 400 });
  }
  await prisma.activityLog.create({
    data: { type, insta: cleanInsta, email: cleanEmail, playerId: playerId || null },
  });
  return jsonCors({ ok: true, today: await todayCounts() });
}

// DELETE ?type=outreach → annule la dernière action du jour de ce type (corrige un missclick)
export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  if (type !== "outreach" && type !== "followup") {
    return jsonCors({ ok: false, error: "type invalide" }, { status: 400 });
  }
  const last = await prisma.activityLog.findFirst({
    where: { type, createdAt: { gte: startOfToday() } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (last) await prisma.activityLog.delete({ where: { id: last.id } });
  return jsonCors({ ok: true, removed: !!last, today: await todayCounts() });
}
