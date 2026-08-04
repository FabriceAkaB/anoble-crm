// Les appels de l'extension partent de son service worker (host_permissions), donc ils ne
// sont pas soumis au CORS : on peut restreindre l'origine sans rien casser. La vraie
// protection est la clé `x-anoble-key`, vérifiée dans src/middleware.ts.
const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "https://www.instagram.com",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-anoble-key",
};

export function jsonCors(data: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(data), {
    status: init?.status ?? 200,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

export function corsOptions() {
  return new Response(null, { status: 204, headers: CORS });
}
