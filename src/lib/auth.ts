// Auth admin minimaliste : un mot de passe (ADMIN_PASSWORD) → cookie signé HMAC.
// Volontairement sans dépendance : Web Crypto marche à la fois dans le middleware
// (Edge runtime) et dans les server actions (Node), contrairement à `node:crypto`.

export const SESSION_COOKIE = "anoble_session";
export const SESSION_MAX_AGE_DAYS = 30;

const DAY_MS = 86_400_000;

function secret(): string {
  return process.env.AUTH_SECRET || "";
}

async function hmacHex(data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Valeur de cookie `<expiration>.<signature>` */
export async function createSessionValue(): Promise<string> {
  const exp = String(Date.now() + SESSION_MAX_AGE_DAYS * DAY_MS);
  return `${exp}.${await hmacHex(exp)}`;
}

export async function isValidSession(value: string | undefined): Promise<boolean> {
  if (!value || !secret()) return false;
  const i = value.lastIndexOf(".");
  if (i <= 0) return false;
  const exp = value.slice(0, i);
  const sig = value.slice(i + 1);
  const expMs = Number(exp);
  if (!Number.isFinite(expMs) || expMs < Date.now()) return false;

  const expected = await hmacHex(exp);
  if (expected.length !== sig.length) return false;
  // comparaison à temps constant
  let diff = 0;
  for (let k = 0; k < expected.length; k++) diff |= expected.charCodeAt(k) ^ sig.charCodeAt(k);
  return diff === 0;
}

// Chemins joignables sans être connecté :
// - /login          : la page de connexion elle-même
// - /trieur/…       : portail trieur (protégé par son token secret dans l'URL)
// - /photographe/…  : portail photographe (idem)
// - /api/ext/…      : extension Instagram (protégée par EXT_API_KEY)
// - /api/pipeline/… : PhotoDump Pro (protégé par sa propre clé)
const PUBLIC_PREFIXES = ["/login", "/trieur/", "/photographe/", "/api/ext/", "/api/pipeline/"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname === p.replace(/\/$/, "") || pathname.startsWith(p));
}

/** Vrai pour les pages qui s'affichent sans la sidebar admin. */
export function isBareLayout(pathname: string): boolean {
  return pathname === "/login" || pathname.startsWith("/trieur/") || pathname.startsWith("/photographe/");
}
