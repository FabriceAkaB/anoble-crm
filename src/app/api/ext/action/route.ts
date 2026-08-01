import { setPlayerStatus, convertPlayer, updateOrder, setPlayerInsta, updatePlayer, setFollowUp, addUpsell } from "@/lib/actions";
import { getFullPlayer } from "@/lib/ext";
import { jsonCors, corsOptions } from "@/lib/extCors";

export const dynamic = "force-dynamic";

export function OPTIONS() { return corsOptions(); }

// Unified action endpoint so the extension can advance an order from Instagram.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { playerId, action, value } = body as { playerId?: string; action?: string; value?: string };
  if (!playerId || !action) return jsonCors({ ok: false, error: "playerId + action requis" }, { status: 400 });

  const player = await getFullPlayer(playerId);
  if (!player) return jsonCors({ ok: false, error: "joueur introuvable" }, { status: 404 });
  const orderId = player.order?.id;

  switch (action) {
    case "status": if (value) await setPlayerStatus(playerId, value); break;
    case "insta": if (value) await setPlayerInsta(playerId, value); break;
    case "email": await updatePlayer(playerId, { parentEmail: (value || "").trim() || null }); break;
    case "note": await updatePlayer(playerId, { notes: (value || "").trim() || null }); break;
    case "dmlink": await updatePlayer(playerId, { dmLink: (value || "").trim() || null }); break;
    case "followupdate": await setFollowUp(playerId, (value || "").trim() || null); break;
    case "collect": { const n = value != null && value !== "" ? Number(value) : NaN; await convertPlayer(playerId, Number.isFinite(n) && n > 0 ? n : undefined); break; }
    case "deliver": if (orderId) await updateOrder(orderId, { deliveryStatus: "Delivered", status: "Delivered" }); break;
    case "upsell": { let amount = NaN, label = ""; try { const j = JSON.parse(value || "{}"); amount = Number(j.amount); label = (j.label || "").toString(); } catch { /* ignore */ } if (Number.isFinite(amount) && amount > 0) await addUpsell(playerId, { amount, description: label }); break; }
    default: return jsonCors({ ok: false, error: "action inconnue" }, { status: 400 });
  }
  return jsonCors({ ok: true, player: await getFullPlayer(playerId) });
}
