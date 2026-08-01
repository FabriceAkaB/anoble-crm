import { prisma } from "@/lib/db";
import { jsonCors, corsOptions } from "@/lib/extCors";

export const dynamic = "force-dynamic";

export function OPTIONS() { return corsOptions(); }

export async function GET() {
  const ts = await prisma.messageTemplate.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, title: true, category: true, body: true, usedCount: true },
  });
  return jsonCors({ templates: ts });
}

// POST { id } — compte une utilisation depuis l'extension.
export async function POST(req: Request) {
  const { id } = await req.json().catch(() => ({}));
  if (!id) return jsonCors({ ok: false, error: "id requis" }, { status: 400 });
  const t = await prisma.messageTemplate
    .update({ where: { id }, data: { usedCount: { increment: 1 } } })
    .catch(() => null);
  return jsonCors({ ok: !!t });
}
