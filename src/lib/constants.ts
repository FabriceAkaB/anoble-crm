// ---- Pipeline definitions (order matters, drives boards & progress) ----

export type StatusDef = { value: string; label: string; tone: Tone };
export type Tone =
  | "gray" | "blue" | "indigo" | "violet" | "amber"
  | "green" | "red" | "teal" | "pink" | "orange";

export const MATCH_STATUSES: StatusDef[] = [
  { value: "Scheduled", label: "Planifié", tone: "gray" },
  { value: "Shot", label: "Photographié", tone: "blue" },
  { value: "Imported", label: "Importé", tone: "blue" },
  { value: "Culling", label: "Culling", tone: "amber" },
  { value: "Previews Ready", label: "Previews prêtes", tone: "violet" },
  { value: "Sales Active", label: "Ventes actives", tone: "indigo" },
  { value: "Delivery", label: "Livraison", tone: "teal" },
  { value: "Completed", label: "Terminé", tone: "green" },
];

export const PLAYER_STATUSES: StatusDef[] = [
  { value: "Lead", label: "Prospect", tone: "gray" },
  { value: "IG Not Found", label: "IG introuvable", tone: "red" },
  { value: "Contacted", label: "Contacté", tone: "blue" },
  { value: "Preview Sent", label: "Preview envoyée", tone: "violet" },
  { value: "Interested", label: "Intéressé", tone: "amber" },
  { value: "Paid", label: "Payé", tone: "green" },
  { value: "Delivered", label: "Livré", tone: "teal" },
  { value: "Repost Collected", label: "Repost obtenu", tone: "pink" },
  { value: "Lost", label: "Perdu", tone: "gray" },
];

export const ORDER_STATUSES: StatusDef[] = [
  { value: "Not Paid", label: "Non payé", tone: "red" },
  { value: "Paid", label: "Payé", tone: "green" },
  { value: "Pack Selection", label: "Choix du pack", tone: "amber" },
  { value: "Retouching", label: "Retouche", tone: "violet" },
  { value: "Exporting", label: "Export", tone: "blue" },
  { value: "Uploaded", label: "Uploadé", tone: "teal" },
  { value: "Delivered", label: "Livré", tone: "indigo" },
];

export const POST_TYPES: StatusDef[] = [
  { value: "teaser", label: "Teaser", tone: "violet" },
  { value: "story", label: "Story", tone: "pink" },
  { value: "reel", label: "Reel", tone: "indigo" },
  { value: "post", label: "Post", tone: "blue" },
  { value: "testimonial", label: "Témoignage", tone: "green" },
  { value: "reminder", label: "Rappel", tone: "amber" },
];

export const POST_STATUSES: StatusDef[] = [
  { value: "Planned", label: "Planifié", tone: "gray" },
  { value: "Ready", label: "Prêt", tone: "amber" },
  { value: "Posted", label: "Posté", tone: "green" },
];

// Types de vidéos postées (compteur du jour) — types custom autorisés en saisie libre.
export const VIDEO_TYPES: StatusDef[] = [
  { value: "Reel", label: "Reel", tone: "indigo" },
  { value: "Story", label: "Story", tone: "pink" },
  { value: "Post", label: "Post", tone: "blue" },
  { value: "Teaser", label: "Teaser", tone: "violet" },
  { value: "Autre", label: "Autre", tone: "gray" },
];

export const TASK_TYPES: StatusDef[] = [
  { value: "followup", label: "Relance", tone: "blue" },
  { value: "ig", label: "Trouver IG", tone: "pink" },
  { value: "deliver", label: "Livraison", tone: "teal" },
  { value: "post", label: "Contenu", tone: "violet" },
  { value: "culling", label: "Culling", tone: "amber" },
  { value: "upsell", label: "Upsell", tone: "green" },
  { value: "other", label: "Autre", tone: "gray" },
];

export const PHOTOGRAPHER_STATUSES = ["Invité", "Accepté", "Refusé", "Terminé"] as const;
export type PhotographerStatus = (typeof PHOTOGRAPHER_STATUSES)[number];

export const PHOTO_SORTING_STATUSES = ["Photos reçues", "En cours", "Terminé"] as const;
export type PhotoSortingStatus = (typeof PHOTO_SORTING_STATUSES)[number];

export const PHOTO_SORTING_PAYMENT_STATUSES = ["Payé / argent reçu", "Paiement à envoyer"] as const;
export type PhotoSortingPaymentStatus = (typeof PHOTO_SORTING_PAYMENT_STATUSES)[number];

export function defOf(list: StatusDef[], value: string): StatusDef {
  return list.find((s) => s.value === value) ?? { value, label: value, tone: "gray" };
}

// Tailwind class map for tones (pills)
export const TONE_PILL: Record<Tone, string> = {
  gray: "bg-slate-100 text-slate-600 ring-slate-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  teal: "bg-teal-50 text-teal-700 ring-teal-200",
  pink: "bg-pink-50 text-pink-700 ring-pink-200",
  orange: "bg-orange-50 text-orange-700 ring-orange-200",
};

export const TONE_DOT: Record<Tone, string> = {
  gray: "bg-slate-400",
  blue: "bg-sky-500",
  indigo: "bg-indigo-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  green: "bg-emerald-500",
  red: "bg-rose-500",
  teal: "bg-teal-500",
  pink: "bg-pink-500",
  orange: "bg-orange-500",
};
