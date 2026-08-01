import { getFullPlayer, findAllPlayerIdsByInsta } from "@/lib/ext";
import { jsonCors, corsOptions } from "@/lib/extCors";

export const dynamic = "force-dynamic";

export function OPTIONS() { return corsOptions(); }

export async function GET(req: Request) {
  const insta = (new URL(req.url).searchParams.get("insta") || "").trim().replace(/^@/, "");
  if (!insta) return jsonCors({ found: false });
  const ids = await findAllPlayerIdsByInsta(insta);
  if (!ids.length) return jsonCors({ found: false, insta });
  const players = (await Promise.all(ids.map(getFullPlayer))).filter(Boolean);
  // `player` kept for backward-compat; `players` is the full list (multi-match)
  return jsonCors({ found: players.length > 0, insta, players, player: players[0] || null });
}
