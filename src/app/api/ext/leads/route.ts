import { prisma } from "@/lib/db";
import { jsonCors, corsOptions } from "@/lib/extCors";

export const dynamic = "force-dynamic";

export function OPTIONS() { return corsOptions(); }

function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }

// GET → liste des leads entrants récents + compteur du jour
export async function GET() {
  const since = startOfToday();
  const [leads, todayCount] = await Promise.all([
    prisma.inboundLead.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    prisma.inboundLead.count({ where: { createdAt: { gte: since } } }),
  ]);
  return jsonCors({
    ok: true,
    todayCount,
    leads: leads.map((l) => ({
      id: l.id, insta: l.insta, email: l.email, source: l.source, note: l.note,
      converted: l.converted, createdAt: l.createdAt.toISOString(),
    })),
  });
}

// POST → ajouter un lead entrant (insta OU email requis)
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { insta, email, source, note } = body as { insta?: string; email?: string; source?: string; note?: string };
  const handle = (insta || "").trim().replace(/^@/, "") || null;
  const mail = (email || "").trim().toLowerCase() || null;
  if (!handle && !mail) return jsonCors({ ok: false, error: "identité requise (insta ou email)" }, { status: 400 });
  const lead = await prisma.inboundLead.create({
    data: { insta: handle, email: mail, source: (source || "").trim() || null, note: (note || "").trim() || null },
  });
  const since = startOfToday();
  const todayCount = await prisma.inboundLead.count({ where: { createdAt: { gte: since } } });
  return jsonCors({
    ok: true,
    todayCount,
    lead: { id: lead.id, insta: lead.insta, email: lead.email, source: lead.source, note: lead.note, converted: lead.converted, createdAt: lead.createdAt.toISOString() },
  });
}

// DELETE ?id=... → retirer un lead
export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return jsonCors({ ok: false, error: "id requis" }, { status: 400 });
  await prisma.inboundLead.delete({ where: { id } }).catch(() => {});
  const since = startOfToday();
  const todayCount = await prisma.inboundLead.count({ where: { createdAt: { gte: since } } });
  return jsonCors({ ok: true, todayCount });
}
