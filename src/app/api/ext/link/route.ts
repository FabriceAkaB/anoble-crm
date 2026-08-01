import { setPlayerInsta } from "@/lib/actions";
import { getFullPlayer } from "@/lib/ext";
import { jsonCors, corsOptions } from "@/lib/extCors";

export const dynamic = "force-dynamic";

export function OPTIONS() { return corsOptions(); }

export async function POST(req: Request) {
  const { playerId, insta } = await req.json().catch(() => ({}));
  if (!playerId || !insta) return jsonCors({ ok: false, error: "playerId + insta requis" }, { status: 400 });
  await setPlayerInsta(playerId, insta);
  const player = await getFullPlayer(playerId);
  return jsonCors({ ok: true, player });
}
