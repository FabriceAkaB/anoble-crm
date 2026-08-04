import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isPublicPath, isValidSession } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-anoble-pathname", pathname);

  // API de l'extension Instagram : protégée par clé partagée.
  // Le preflight OPTIONS doit passer (le navigateur ne joint pas les en-têtes custom).
  if (pathname.startsWith("/api/ext/") && request.method !== "OPTIONS") {
    const expected = process.env.EXT_API_KEY;
    if (!expected || request.headers.get("x-anoble-key") !== expected) {
      return new NextResponse(JSON.stringify({ ok: false, error: "clé invalide" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  // API PhotoDump Pro : clé requise pour tout SAUF la lecture des sessions
  // (GET /api/pipeline/sessions alimente l'affichage des portails — données non sensibles).
  if (pathname.startsWith("/api/pipeline/") && request.method !== "OPTIONS") {
    const isPublicRead = request.method === "GET" && pathname === "/api/pipeline/sessions";
    if (!isPublicRead) {
      const expected = process.env.PIPELINE_API_KEY;
      if (!expected || request.headers.get("x-anoble-key") !== expected) {
        return new NextResponse(JSON.stringify({ ok: false, error: "clé invalide" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
    }
  }

  // Tout le CRM admin exige la session ; les portails et APIs à clé restent ouverts.
  if (!isPublicPath(pathname)) {
    const ok = await isValidSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (!ok) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  // Exclut TOUT /_next (statiques, images, mais aussi le HMR du mode dev) et les
  // routes internes __nextjs_* : les rediriger vers /login casse le CSS et le hot reload.
  matcher: ["/((?!_next|__nextjs|favicon.ico|icon.svg|manifest.webmanifest).*)"],
};
