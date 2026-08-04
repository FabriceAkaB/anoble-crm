import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { SettingsForm } from "@/components/SettingsForm";
import { getDeliveryDelayDays } from "@/lib/settings";
import { Sparkles, Send, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

// Outils encore disponibles mais retirés de la barre latérale pour l'alléger.
const TOOLS = [
  { href: "/poster", label: "Affiches", desc: "Prompt d'affiche premium + textes personnalisés par joueur", icon: Sparkles },
  { href: "/prospection", label: "Prospection", desc: "Suivi des contacts, relances et leads entrants", icon: Send },
];

export default async function SettingsPage() {
  const delay = await getDeliveryDelayDays();
  return (
    <div>
      <PageHeader title="Paramètres" subtitle="Réglages de ton système Anoble" />
      <div className="space-y-6 p-6">
        <SettingsForm initialDelay={delay} />

        <div className="card soft-shadow p-5">
          <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-500">Autres outils</h2>
          <p className="mb-3 mt-1 text-xs text-slate-400">
            Retirés de la barre latérale pour l&apos;alléger — toujours accessibles ici.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {TOOLS.map(({ href, label, desc, icon: Icon }) => (
              <Link key={href} href={href}
                className="group flex items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-brand-300 hover:bg-brand-50/30">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 group-hover:bg-brand-100 group-hover:text-brand-600">
                  <Icon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-sm font-semibold text-slate-800">
                    {label} <ArrowRight size={13} className="text-slate-300 group-hover:text-brand-500" />
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-400">{desc}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
