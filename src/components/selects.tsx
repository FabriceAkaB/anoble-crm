"use client";

import { StatusSelect } from "./StatusSelect";
import { MATCH_STATUSES, PLAYER_STATUSES, ORDER_STATUSES, POST_STATUSES } from "@/lib/constants";
import { setMatchStatus, setPlayerStatus, setOrderStatus, setPostStatus } from "@/lib/actions";

export function MatchStatusSelect({ id, value, size }: { id: string; value: string; size?: "sm" | "md" }) {
  return <StatusSelect list={MATCH_STATUSES} value={value} size={size} onChange={(v) => setMatchStatus(id, v)} />;
}
export function PlayerStatusSelect({ id, value, size }: { id: string; value: string; size?: "sm" | "md" }) {
  return <StatusSelect list={PLAYER_STATUSES} value={value} size={size} onChange={(v) => setPlayerStatus(id, v)} />;
}
export function OrderStatusSelect({ id, value, size }: { id: string; value: string; size?: "sm" | "md" }) {
  return <StatusSelect list={ORDER_STATUSES} value={value} size={size} onChange={(v) => setOrderStatus(id, v)} />;
}
export function PostStatusSelect({ id, value, size }: { id: string; value: string; size?: "sm" | "md" }) {
  return <StatusSelect list={POST_STATUSES} value={value} size={size} onChange={(v) => setPostStatus(id, v)} />;
}
