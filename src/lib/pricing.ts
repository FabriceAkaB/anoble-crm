// Charte de prix ANOBLE 2025 — prix suggéré selon nb de photos + équipe.
// Source: strategy/charte-prix.md (basée sur 255 ventes été 2024).

export const PREMIUM_TEAMS = ["revo", "titans", "csr", "fclaval", "titan"];

export function suggestedPrice(nbPhotos: number | null | undefined, team?: string | null): number {
  const n = nbPhotos ?? 0;
  let base: number;
  // 45 $ = pack par défaut. Sessions courtes moins chères.
  if (n <= 50 && n > 0) base = 30;
  else if (n <= 100 && n > 0) base = 40;
  else base = 45;

  if (team) {
    const t = team.toLowerCase();
    if (PREMIUM_TEAMS.some((p) => t.includes(p))) base += 5;
  }
  return base;
}

export const MIN_PRICE = 30;

export const PACKAGES = [
  { value: "Standard", label: "Standard" },
  { value: "Gardien", label: "Gardien ($55)" },
  { value: "Famille", label: "Pack famille ($70)" },
  { value: "Influenceur", label: "Influenceur ($30)" },
  { value: "Teaser", label: "Teaser gratuit ($0)" },
];

export function fmtMoney(n: number | null | undefined): string {
  const v = n ?? 0;
  return new Intl.NumberFormat("fr-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: v % 1 === 0 ? 0 : 2,
  }).format(v);
}

export function fmtPct(n: number | null | undefined): string {
  return `${((n ?? 0) * 100).toFixed(1)}%`;
}
