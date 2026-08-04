import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_MAX_AGE_DAYS, createSessionValue } from "@/lib/auth";
import { Lock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const nextPath = typeof sp.next === "string" ? sp.next : "/";
  const failed = sp.e === "1";

  async function login(fd: FormData) {
    "use server";
    const password = String(fd.get("password") ?? "");
    const dest = String(fd.get("next") ?? "/");
    const expected = process.env.ADMIN_PASSWORD ?? "";

    if (!expected || password !== expected) {
      const q = dest && dest !== "/" ? `&next=${encodeURIComponent(dest)}` : "";
      redirect(`/login?e=1${q}`);
    }

    (await cookies()).set(SESSION_COOKIE, await createSessionValue(), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: SESSION_MAX_AGE_DAYS * 86_400,
    });

    redirect(dest.startsWith("/") && !dest.startsWith("//") ? dest : "/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <p className="text-2xl font-bold tracking-tight text-slate-900">anoble</p>
          <p className="mt-1 text-sm text-slate-500">Accès au CRM</p>
        </div>

        <form action={login} className="card soft-shadow space-y-3 p-5">
          <input type="hidden" name="next" value={nextPath} />
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-slate-600">
              <Lock size={14} className="text-slate-400" /> Mot de passe
            </span>
            <input
              type="password"
              name="password"
              autoFocus
              autoComplete="current-password"
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
            />
          </label>

          {failed && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 ring-1 ring-inset ring-rose-200">
              Mot de passe incorrect.
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-brand-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
          >
            Se connecter
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] text-slate-400">
          Les portails trieur et photographe ont leur propre lien — pas besoin de ce mot de passe.
        </p>
      </div>
    </div>
  );
}
