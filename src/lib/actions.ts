"use server";

import { prisma } from "@/lib/db";
import { suggestedPrice } from "@/lib/pricing";
import type { RosterPlayer } from "@/lib/parseRoster";
import { getDeliveryDelayDays } from "@/lib/settings";
import { localDay, computeDaySnapshot } from "@/lib/queries";
import { PHOTO_SORTING_PAYMENT_STATUSES, PHOTO_SORTING_STATUSES } from "@/lib/constants";
import { revalidatePath } from "next/cache";

function rev() {
  revalidatePath("/", "layout");
}

function stringOrNull(value: FormDataEntryValue | null) {
  const text = typeof value === "string" ? value.trim() : "";
  return text || null;
}

function optionalAmount(value: FormDataEntryValue | null) {
  const raw = typeof value === "string" ? value.trim().replace(",", ".") : "";
  if (!raw) return null;
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount < 0) throw new Error("Montant invalide");
  return amount;
}

function assertPhotoSortingStatus(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !PHOTO_SORTING_STATUSES.includes(value as (typeof PHOTO_SORTING_STATUSES)[number])) {
    throw new Error("Statut de tri invalide");
  }
  return value;
}

function assertPhotoSortingPayment(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !PHOTO_SORTING_PAYMENT_STATUSES.includes(value as (typeof PHOTO_SORTING_PAYMENT_STATUSES)[number])) {
    throw new Error("Statut de paiement invalide");
  }
  return value;
}

// ---------------- Matches ----------------
export async function createMatch(data: FormData, players?: RosterPlayer[]) {
  const dateStr = (data.get("date") as string) || "";
  const totalPhotos = players?.length ? players.reduce((s, p) => s + (p.nbPhotos || 0), 0) || null : null;
  const match = await prisma.match.create({
    data: {
      name: (data.get("name") as string) || "Nouveau match",
      team: (data.get("team") as string) || null,
      opponent: (data.get("opponent") as string) || null,
      competition: (data.get("competition") as string) || null,
      location: (data.get("location") as string) || null,
      date: dateStr ? new Date(dateStr) : null,
      status: (data.get("status") as string) || "Scheduled",
      photographerId: (data.get("photographerId") as string) || null,
      totalPhotos,
      notes: (data.get("notes") as string) || null,
    },
  });
  if (players?.length) await addRoster(match.id, players);
  rev();
  return match.id;
}

// Import a roster (CSV) of players into a match
async function addRoster(matchId: string, players: RosterPlayer[]) {
  await prisma.player.createMany({
    data: players.map((p) => ({
      name: p.name,
      team: p.team,
      jersey: p.jersey,
      nbPhotos: p.nbPhotos,
      igStatus: "NotFound", // pas d'@ encore → apparaît dans « Instagram à trouver »
      status: "Lead",
      matchId,
    })),
  });
}

export async function importPlayersToMatch(matchId: string, players: RosterPlayer[]) {
  if (!players.length) return;
  await addRoster(matchId, players);
  // refresh total photos
  const agg = await prisma.player.aggregate({ where: { matchId }, _sum: { nbPhotos: true } });
  await prisma.match.update({ where: { id: matchId }, data: { totalPhotos: agg._sum.nbPhotos ?? null } });
  rev();
}

export async function setDeliveryDelay(days: number) {
  const v = String(Math.max(0, Math.round(days)));
  await prisma.setting.upsert({ where: { key: "deliveryDelayDays" }, create: { key: "deliveryDelayDays", value: v }, update: { value: v } });
  rev();
}

export async function setMonthlyGoal(value: number) {
  const n = Number.isFinite(value) && value > 0 ? Math.round(value) : 12000;
  const v = String(n);
  await prisma.setting.upsert({ where: { key: "monthlyGoal" }, create: { key: "monthlyGoal", value: v }, update: { value: v } });
  rev();
}

export async function setDailyGoal(value: number) {
  const n = Number.isFinite(value) && value > 0 ? Math.round(value) : 400;
  const v = String(n);
  await prisma.setting.upsert({ where: { key: "dailyGoal" }, create: { key: "dailyGoal", value: v }, update: { value: v } });
  rev();
}

// ---------------- Revenus hors match (bonus gouvernement, contrat, etc.) ----------------
export async function addIncome(input: { amount: number; date?: string | null; type?: string | null; source?: string | null }) {
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Montant invalide");
  await prisma.income.create({
    data: {
      amount,
      date: input.date ? new Date(input.date + "T12:00:00") : new Date(),
      type: (input.type || "Autre").trim() || "Autre",
      source: (input.source || "").trim() || null,
    },
  });
  rev();
}

export async function deleteIncome(id: string) {
  await prisma.income.delete({ where: { id } }).catch(() => {});
  rev();
}

export async function setMatchRosterLink(matchId: string, url: string | null) {
  await prisma.match.update({ where: { id: matchId }, data: { rosterLink: url } });
  rev();
}

// Add suspected Instagram handles (people you followed but haven't identified yet)
export async function addInstaProspects(matchId: string, handles: string[]) {
  const clean = handles
    .map((h) => h.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, ""))
    .filter(Boolean);
  if (!clean.length) return;
  await prisma.player.createMany({
    data: clean.map((h) => ({
      name: `@${h}`,
      insta: h,
      igStatus: "Found",
      status: "Lead",
      isProspect: true,
      matchId,
    })),
  });
  rev();
}

// Mark a prospect as having accepted the follow → goes into relances
export async function acceptProspect(playerId: string) {
  await prisma.player.update({ where: { id: playerId }, data: { status: "Contacted", lastContact: new Date() } });
  rev();
}

export async function updateMatch(id: string, data: Partial<Record<string, unknown>>) {
  await prisma.match.update({ where: { id }, data });
  rev();
}

export async function setMatchStatus(id: string, status: string) {
  await prisma.match.update({ where: { id }, data: { status } });
  rev();
}

export async function toggleCulling(id: string, field: "clusteringDone" | "firstCullDone" | "finalPackDone" | "reviewNeeded", value: boolean) {
  await prisma.match.update({ where: { id }, data: { [field]: value } });
  rev();
}

export async function deleteMatch(id: string) {
  await prisma.match.delete({ where: { id } });
  rev();
}

export async function setMatchCountRevenue(id: string, value: boolean) {
  await prisma.match.update({ where: { id }, data: { countRevenue: value } });
  rev();
}

// ---------------- Trieurs photo ----------------
export async function createPhotoSorter(data: FormData) {
  const name = stringOrNull(data.get("name"));
  if (!name) throw new Error("Nom du trieur requis");
  const sorter = await prisma.photoSorter.create({
    data: {
      name,
      email: stringOrNull(data.get("email")),
      phone: stringOrNull(data.get("phone")),
      notes: stringOrNull(data.get("notes")),
    },
  });
  revalidatePath("/trieurs");
  return sorter.id;
}

export async function assignMatchToPhotoSorter(data: FormData) {
  const matchId = stringOrNull(data.get("matchId"));
  const photoSorterId = stringOrNull(data.get("photoSorterId"));
  if (!matchId) throw new Error("Match requis");

  await prisma.match.update({
    where: { id: matchId },
    data: {
      photoSorterId,
      photoSortingAmount: optionalAmount(data.get("photoSortingAmount")),
      photoSortingNote: stringOrNull(data.get("photoSortingNote")),
      photoSortingUpdatedAt: new Date(),
    },
  });
  revalidatePath("/trieurs");
  revalidatePath(`/matches/${matchId}`);
  rev();
}

export async function updatePhotoSortingAdmin(data: FormData) {
  const matchId = stringOrNull(data.get("matchId"));
  if (!matchId) throw new Error("Match requis");

  await prisma.match.update({
    where: { id: matchId },
    data: {
      photoSortingStatus: assertPhotoSortingStatus(data.get("photoSortingStatus")),
      photoSortingPayment: assertPhotoSortingPayment(data.get("photoSortingPayment")),
      photoSortingAmount: optionalAmount(data.get("photoSortingAmount")),
      photoSortingNote: stringOrNull(data.get("photoSortingNote")),
      photoSortingUpdatedAt: new Date(),
    },
  });
  revalidatePath("/trieurs");
  revalidatePath(`/matches/${matchId}`);
  rev();
}

export async function updatePhotoSortingFromPortal(token: string, data: FormData) {
  const cleanToken = token.trim();
  const matchId = stringOrNull(data.get("matchId"));
  if (!cleanToken || !matchId) throw new Error("Accès invalide");

  const match = await prisma.match.findFirst({
    where: {
      id: matchId,
      photoSorter: {
        portalToken: cleanToken,
        active: true,
      },
    },
    select: { id: true },
  });
  if (!match) throw new Error("Match non autorisé");

  await prisma.match.update({
    where: { id: match.id },
    data: {
      photoSortingStatus: assertPhotoSortingStatus(data.get("photoSortingStatus")),
      photoSortingNote: stringOrNull(data.get("photoSortingNote")),
      photoSortingUpdatedAt: new Date(),
    },
  });

  revalidatePath(`/trieur/${cleanToken}`);
  revalidatePath("/trieurs");
}

// ---- bulk match actions (multi-select on the matches list) ----
export async function bulkSetMatchStatus(ids: string[], status: string) {
  if (ids.length === 0) return;
  await prisma.match.updateMany({ where: { id: { in: ids } }, data: { status } });
  rev();
}

export async function bulkDeleteMatches(ids: string[]) {
  if (ids.length === 0) return;
  await prisma.match.deleteMany({ where: { id: { in: ids } } });
  rev();
}

// ---------------- Players ----------------
export async function createPlayer(matchId: string, data: FormData) {
  await prisma.player.create({
    data: {
      name: (data.get("name") as string) || "Nouveau joueur",
      team: (data.get("team") as string) || null,
      jersey: (data.get("jersey") as string) || null,
      insta: ((data.get("insta") as string) || "").replace(/^@/, "") || null,
      nbPhotos: data.get("nbPhotos") ? Number(data.get("nbPhotos")) : null,
      igStatus: (data.get("insta") as string) ? "Found" : "Unknown",
      parentName: (data.get("parentName") as string) || null,
      parentPhone: (data.get("parentPhone") as string) || null,
      parentEmail: (data.get("parentEmail") as string) || null,
      notes: (data.get("notes") as string) || null,
      matchId,
    },
  });
  rev();
}

export async function updatePlayer(id: string, data: Partial<Record<string, unknown>>) {
  await prisma.player.update({ where: { id }, data });
  rev();
}

export async function setPlayerStatus(id: string, status: string) {
  const data: Record<string, unknown> = { status };
  if (status === "Contacted" || status === "Preview Sent") data.lastContact = new Date();
  await prisma.player.update({ where: { id }, data });
  rev();
}

// Schedule (or clear) a follow-up date for a player ("réécris-moi le X").
export async function setFollowUp(id: string, date: Date | string | null) {
  let d: Date | null = null;
  if (date) d = typeof date === "string" ? new Date(date.length <= 10 ? date + "T12:00:00" : date) : date;
  await prisma.player.update({ where: { id }, data: { nextFollowUp: d } });
  rev();
}

export async function deletePlayer(id: string) {
  await prisma.player.delete({ where: { id } });
  rev();
}

// Delete several players at once (bulk selection).
export async function deletePlayers(ids: string[]) {
  if (!ids?.length) return;
  await prisma.player.deleteMany({ where: { id: { in: ids } } });
  rev();
}

// Save the structured two-team name list (JSON). Reference only — does NOT create players.
export async function setMatchNames(matchId: string, json: string | null) {
  await prisma.match.update({ where: { id: matchId }, data: { nameList: json || null } });
  rev();
}

// Second Spordle roster link (team 2).
export async function setMatchRosterLink2(matchId: string, url: string | null) {
  await prisma.match.update({ where: { id: matchId }, data: { rosterLink2: (url || "").trim() || null } });
  rev();
}

// Link a roster name to an EXISTING player: set that player's Instagram (and optionally
// backfill jersey if missing). Used by the name-list "Lier à un joueur".
export async function linkNameToPlayer(playerId: string, input: { insta?: string | null; jersey?: string | null }) {
  const clean = (input.insta || "").trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "") || null;
  const data: Record<string, unknown> = {};
  if (clean) { data.insta = clean; data.igStatus = "Found"; }
  const jersey = (input.jersey || "").trim();
  if (jersey) {
    const cur = await prisma.player.findUnique({ where: { id: playerId }, select: { jersey: true } });
    if (cur && !cur.jersey) data.jersey = jersey;
  }
  if (Object.keys(data).length) await prisma.player.update({ where: { id: playerId }, data });
  rev();
}

// (Optional) create a brand-new player from a roster name — kept for the rare case the
// person isn't already in the list. Returns the new player id.
export async function createPlayerFromName(matchId: string, input: { name: string; jersey?: string | null; insta?: string | null; team?: string | null }): Promise<string> {
  const insta = (input.insta || "").trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "") || null;
  const p = await prisma.player.create({
    data: {
      name: input.name.trim() || "Nouveau joueur",
      jersey: (input.jersey || "").trim() || null,
      team: (input.team || "").trim() || null,
      insta,
      igStatus: insta ? "Found" : "Unknown",
      status: insta ? "Contacted" : "Lead",
      matchId,
    },
  });
  rev();
  return p.id;
}

// Set Instagram quickly (e.g. pasted from clipboard)
export async function setPlayerInsta(id: string, insta: string) {
  const clean = insta.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "") || null;
  await prisma.player.update({ where: { id }, data: { insta: clean, igStatus: clean ? "Found" : "NotFound" } });
  rev();
}

// Save cropped face photos in bulk (contact-sheet import).
// Optionally store the original grid image on the match so it can be copied later.
export async function savePlayerPhotos(
  items: { id: string; photo: string }[],
  opts?: { matchId?: string; contactSheet?: string }
) {
  const ops: ReturnType<typeof prisma.player.update>[] = items.map((it) =>
    prisma.player.update({ where: { id: it.id }, data: { photo: it.photo } })
  );
  await prisma.$transaction(ops);
  if (opts?.matchId && opts.contactSheet) {
    await prisma.match.update({ where: { id: opts.matchId }, data: { contactSheet: opts.contactSheet } });
  }
  rev();
}

// Save / replace the contact-sheet image on a match (without changing photos)
export async function setContactSheet(matchId: string, dataUrl: string | null) {
  await prisma.match.update({ where: { id: matchId }, data: { contactSheet: dataUrl } });
  rev();
}

// Convert a player into a paid order in one click
export async function convertPlayer(playerId: string, priceOverride?: number) {
  const player = await prisma.player.findUnique({ where: { id: playerId } });
  if (!player) return;
  const price = priceOverride != null && priceOverride > 0 ? priceOverride : suggestedPrice(player.nbPhotos, player.team);
  const delay = await getDeliveryDelayDays();
  await prisma.order.create({
    data: {
      package: "Standard",
      price,
      status: "Paid",
      paid: true,
      paidAt: new Date(),
      paymentMethod: "e-transfer",
      deliveryStatus: "Pending",
      playerId,
      matchId: player.matchId,
      deadline: new Date(Date.now() + delay * 86400000),
    },
  });
  await prisma.player.update({ where: { id: playerId }, data: { status: "Paid" } });
  rev();
}

// Ajoute un UPSELL : une commande payée séparée sur le même joueur, avec SA PROPRE date de
// paiement (donc l'argent est compté au bon jour, distinct du pack).
export async function addUpsell(playerId: string, input: { amount: number; description?: string | null; paidAt?: string | null; deliveryDate?: string | null }) {
  const player = await prisma.player.findUnique({ where: { id: playerId } });
  if (!player) return;
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) return;
  const delay = await getDeliveryDelayDays();
  const desc = (input.description || "").trim() || null;
  await prisma.order.create({
    data: {
      package: desc ? `Upsell — ${desc}` : "Upsell",
      price: amount,
      status: "Paid",
      paid: true,
      paidAt: input.paidAt ? new Date(input.paidAt + "T12:00:00") : new Date(),
      paymentMethod: "e-transfer",
      deliveryStatus: "Pending",
      isUpsell: true,
      notes: desc,
      playerId,
      matchId: player.matchId,
      deadline: input.deliveryDate ? new Date(input.deliveryDate + "T12:00:00") : new Date(Date.now() + delay * 86400000),
    },
  });
  rev();
}

// ---------------- Orders ----------------
export async function createOrder(playerId: string, matchId: string, data: FormData) {
  await prisma.order.create({
    data: {
      package: (data.get("package") as string) || "Standard",
      price: Number(data.get("price") || 0),
      discount: Number(data.get("discount") || 0),
      upsells: Number(data.get("upsells") || 0),
      upsellNotes: (data.get("upsellNotes") as string) || null,
      express: data.get("express") === "on",
      paid: data.get("paid") === "on",
      paymentMethod: (data.get("paymentMethod") as string) || null,
      status: (data.get("status") as string) || "Not Paid",
      deadline: data.get("deadline") ? new Date(data.get("deadline") as string) : null,
      playerId,
      matchId,
    },
  });
  rev();
}

export async function updateOrder(id: string, data: Partial<Record<string, unknown>>) {
  // Horodatage de livraison : posé au passage à "Delivered", effacé si on revient en arrière.
  if (typeof data.deliveryStatus === "string" && data.deliveredAt === undefined) {
    if (data.deliveryStatus === "Delivered") {
      const cur = await prisma.order.findUnique({ where: { id }, select: { deliveredAt: true } });
      if (!cur?.deliveredAt) data = { ...data, deliveredAt: new Date() };
    } else {
      data = { ...data, deliveredAt: null };
    }
  }
  await prisma.order.update({ where: { id }, data });
  rev();
}

export async function setOrderPaid(id: string, paid: boolean) {
  await prisma.order.update({
    where: { id },
    data: { paid, paidAt: paid ? new Date() : null, status: paid ? "Paid" : "Not Paid" },
  });
  rev();
}

export async function setOrderStatus(id: string, status: string) {
  const data: Record<string, unknown> = { status };
  if (status === "Paid") { data.paid = true; data.paidAt = new Date(); }
  if (status === "Delivered") { data.deliveryStatus = "Delivered"; data.deliveredAt = new Date(); }
  await prisma.order.update({ where: { id }, data });
  rev();
}

export async function deleteOrder(id: string) {
  // .catch → pas d'erreur si la commande est déjà supprimée (double-clic / UI périmée)
  await prisma.order.delete({ where: { id } }).catch(() => {});
  rev();
}

// ---------------- Tasks ----------------
export async function createTask(data: FormData) {
  await prisma.task.create({
    data: {
      title: (data.get("title") as string) || "Tâche",
      type: (data.get("type") as string) || "other",
      priority: (data.get("priority") as string) || "medium",
      dueDate: data.get("dueDate") ? new Date(data.get("dueDate") as string) : null,
      matchId: (data.get("matchId") as string) || null,
    },
  });
  rev();
}

export async function addTask(input: { title: string; priority?: string; dueDate?: string | null }) {
  const title = (input.title || "").trim();
  if (!title) return;
  await prisma.task.create({
    data: {
      title,
      type: "other",
      priority: input.priority || "medium",
      dueDate: input.dueDate ? new Date(input.dueDate + "T12:00:00") : null,
    },
  });
  rev();
}

export async function toggleTask(id: string, done: boolean) {
  await prisma.task.update({ where: { id }, data: { done } });
  rev();
}

export async function deleteTask(id: string) {
  await prisma.task.delete({ where: { id } });
  rev();
}

// ---------------- Content posts ----------------
export async function createPost(input: {
  title: string; type: string; date?: string | null; status?: string;
  notes?: string | null; matchId?: string | null; playerId?: string | null;
}) {
  await prisma.contentPost.create({
    data: {
      title: input.title || "Contenu",
      type: input.type || "story",
      date: input.date ? new Date(input.date + (input.date.length <= 10 ? "T12:00:00" : "")) : null,
      status: input.status || "Planned",
      notes: input.notes || null,
      matchId: input.matchId || null,
      playerId: input.playerId || null,
    },
  });
  rev();
}

export async function updatePost(id: string, data: Partial<Record<string, unknown>>) {
  await prisma.contentPost.update({ where: { id }, data });
  rev();
}

export async function setPostStatus(id: string, status: string) {
  await prisma.contentPost.update({ where: { id }, data: { status } });
  rev();
}

export async function deletePost(id: string) {
  await prisma.contentPost.delete({ where: { id } });
  rev();
}

// ---------------- Vidéos postées (compteur manuel) + journal du jour ----------------
export async function addVideoPost(type: string, day?: string) {
  const t = (type || "").trim() || "Autre";
  await prisma.videoPost.create({ data: { type: t, day: day || localDay() } });
  rev();
}

export async function deleteVideoPost(id: string) {
  await prisma.videoPost.delete({ where: { id } }).catch(() => {});
  rev();
}

export async function getVideosForDay(day: string) {
  const rows = await prisma.videoPost.findMany({ where: { day }, orderBy: { createdAt: "asc" } });
  return rows.map((v) => ({ id: v.id, type: v.type }));
}

export async function getSnapshot(day: string) {
  return computeDaySnapshot(day);
}

export async function setDailyFilming(day: string, data: { filmedByMe?: boolean; filmedByPhotographer?: boolean }) {
  await prisma.dailyLog.upsert({
    where: { day },
    create: { day, ...data },
    update: data,
  });
  rev();
}

// ---------------- Prospection (activités + leads entrants) ----------------
function cleanInsta(v?: string | null) {
  return (v || "").trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "") || null;
}
function cleanEmail(v?: string | null) {
  return (v || "").trim().toLowerCase() || null;
}

export async function addActivity(input: { type: string; insta?: string | null; email?: string | null }) {
  const type = input.type === "followup" ? "followup" : "outreach";
  const insta = cleanInsta(input.insta);
  const email = cleanEmail(input.email);
  if (!insta && !email) throw new Error("Identité requise (insta ou email)");
  await prisma.activityLog.create({ data: { type, insta, email } });
  rev();
}

export async function deleteActivity(id: string) {
  await prisma.activityLog.delete({ where: { id } }).catch(() => {});
  rev();
}

export async function addLead(input: { insta?: string | null; email?: string | null; source?: string | null; note?: string | null }) {
  const insta = cleanInsta(input.insta);
  const email = cleanEmail(input.email);
  if (!insta && !email) throw new Error("Identité requise (insta ou email)");
  await prisma.inboundLead.create({
    data: { insta, email, source: (input.source || "").trim() || null, note: (input.note || "").trim() || null },
  });
  rev();
}

export async function deleteLead(id: string) {
  await prisma.inboundLead.delete({ where: { id } }).catch(() => {});
  rev();
}

export async function toggleLeadConverted(id: string, converted: boolean) {
  await prisma.inboundLead.update({ where: { id }, data: { converted } }).catch(() => {});
  rev();
}

// ---------------- Raccourcis de messages ----------------
export async function createMessageTemplate(input: { title: string; category: string; body: string }) {
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title || !body) throw new Error("Titre et message requis");
  const max = await prisma.messageTemplate.aggregate({ _max: { sortOrder: true }, where: { category: input.category } });
  const t = await prisma.messageTemplate.create({
    data: { title, body, category: input.category || "autre", sortOrder: (max._max.sortOrder ?? 0) + 1 },
  });
  rev();
  return t.id;
}

export async function updateMessageTemplate(id: string, input: { title?: string; category?: string; body?: string }) {
  const data: { title?: string; category?: string; body?: string } = {};
  if (input.title !== undefined) data.title = input.title.trim();
  if (input.category !== undefined) data.category = input.category;
  if (input.body !== undefined) data.body = input.body.trim();
  await prisma.messageTemplate.update({ where: { id }, data }).catch(() => {});
  rev();
}

export async function deleteMessageTemplate(id: string) {
  await prisma.messageTemplate.delete({ where: { id } }).catch(() => {});
  rev();
}

// ---------------- Photographes : portail + assignations ----------------

/** Le photographe accepte ou refuse un match depuis son portail (lien secret). */
export async function respondToMatchInvite(token: string, matchId: string, accept: boolean) {
  const cleanToken = (token || "").trim();
  if (!cleanToken || !matchId) throw new Error("Accès invalide");

  // le match doit bien appartenir au photographe qui détient ce token
  const match = await prisma.match.findFirst({
    where: { id: matchId, photographer: { portalToken: cleanToken, active: true } },
    select: { id: true },
  });
  if (!match) throw new Error("Match non autorisé");

  await prisma.match.update({
    where: { id: match.id },
    data: {
      photographerStatus: accept ? "Accepté" : "Refusé",
      photographerRespondedAt: new Date(),
    },
  });
  rev();
}

export async function createPhotographer(input: { name: string; email?: string | null; phone?: string | null; insta?: string | null; ratePerMatch?: number }) {
  const name = (input.name || "").trim();
  if (!name) return;
  await prisma.photographer.create({
    data: {
      name,
      email: (input.email || "").trim() || null,
      phone: (input.phone || "").trim() || null,
      insta: (input.insta || "").trim().replace(/^@/, "") || null,
      ratePerMatch: Number.isFinite(input.ratePerMatch) && (input.ratePerMatch as number) > 0 ? (input.ratePerMatch as number) : 100,
    },
  });
  rev();
}

export async function updatePhotographer(id: string, data: Partial<Record<string, unknown>>) {
  await prisma.photographer.update({ where: { id }, data }).catch(() => {});
  rev();
}

export async function deletePhotographer(id: string) {
  await prisma.photographer.delete({ where: { id } }).catch(() => {});
  rev();
}

/** Assigner un match à un photographe (= lui envoyer une demande). */
export async function invitePhotographerToMatch(matchId: string, photographerId: string | null, fee?: number | null) {
  if (!photographerId) {
    await prisma.match.update({
      where: { id: matchId },
      data: { photographerId: null, photographerStatus: "Invité", photographerRespondedAt: null },
    }).catch(() => {});
  } else {
    const ph = await prisma.photographer.findUnique({ where: { id: photographerId }, select: { ratePerMatch: true } });
    await prisma.match.update({
      where: { id: matchId },
      data: {
        photographerId,
        photographerStatus: "Invité",
        photographerRespondedAt: null,
        photographerFee: fee ?? ph?.ratePerMatch ?? 100,
      },
    }).catch(() => {});
  }
  rev();
}

/** Marquer le cachet d'un match comme payé (ou non). */
export async function setPhotographerPaid(matchId: string, paid: boolean) {
  await prisma.match.update({ where: { id: matchId }, data: { photographerPaid: paid } }).catch(() => {});
  rev();
}
