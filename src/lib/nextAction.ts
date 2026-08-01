import { Tone, PLAYER_STATUSES } from "@/lib/constants";

// Linear sales progression used for the "step back" arrow (excludes Lost).
const FLOW = ["Lead", "IG Not Found", "Contacted", "Preview Sent", "Interested", "Paid", "Delivered", "Repost Collected"];

export function prevPlayerStatus(status: string): string | null {
  const i = FLOW.indexOf(status);
  if (i <= 0) return null;
  return FLOW[i - 1];
}

export function statusLabel(value: string): string {
  return PLAYER_STATUSES.find((s) => s.value === value)?.label ?? value;
}

export type NextAction = { label: string; tone: Tone; kind: string } | null;

export function nextAction(
  p: { status: string; igStatus: string; insta: string | null },
  order?: { paid: boolean; deliveryStatus: string; repostCollected: boolean } | null
): NextAction {
  if (p.status === "Lost") return null;

  // Has a paid order → delivery / testimonial flow
  if (order?.paid) {
    if (order.deliveryStatus !== "Delivered") return { label: "Livrer", tone: "teal", kind: "deliver" };
    if (!order.repostCollected) return { label: "Demander témoignage", tone: "violet", kind: "repost" };
    return null;
  }

  // No paid order yet → sales flow
  if (p.igStatus === "NotFound" || (!p.insta && p.status !== "Interested")) {
    return { label: "Trouver Instagram", tone: "red", kind: "ig" };
  }
  switch (p.status) {
    case "Lead":
      return { label: "Envoyer aperçu", tone: "violet", kind: "preview" };
    case "Contacted":
      return { label: "Envoyer aperçu", tone: "violet", kind: "preview" };
    case "Preview Sent":
      return { label: "Relancer", tone: "amber", kind: "followup" };
    case "Interested":
      return { label: "Encaisser", tone: "green", kind: "collect" };
    default:
      return { label: "Relancer", tone: "amber", kind: "followup" };
  }
}
