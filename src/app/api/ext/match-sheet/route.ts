import { prisma } from "@/lib/db";
import { jsonCors, corsOptions } from "@/lib/extCors";

export const dynamic = "force-dynamic";

export function OPTIONS() { return corsOptions(); }

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const matchId = searchParams.get("matchId");
  if (!matchId) return jsonCors({ ok: false, error: "matchId requis" }, { status: 400 });

  const m = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true, name: true, contactSheet: true },
  });
  if (!m) return jsonCors({ ok: false, error: "match introuvable" }, { status: 404 });
  return jsonCors({ ok: true, matchId: m.id, name: m.name, sheet: m.contactSheet });
}
