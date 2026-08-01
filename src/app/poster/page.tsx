import { PageHeader } from "@/components/ui";
import { PosterGenerator } from "@/components/PosterGenerator";
import { PlayerTextGenerator } from "@/components/PlayerTextGenerator";

export const dynamic = "force-dynamic";

export default function PosterPage() {
  return (
    <div>
      <PageHeader title="Affiches" subtitle="Génère un prompt d'affiche premium pour ChatGPT (image) — remplis, copie, colle avec les photos du joueur" />
      <div className="space-y-8 p-6">
        <PosterGenerator />

        <div>
          <h2 className="mb-1 text-lg font-bold tracking-tight text-slate-900">Textes par joueur</h2>
          <p className="mb-4 text-sm text-slate-500">Colle une liste, écris un texte type avec des variables, puis clique un joueur pour copier son message personnalisé.</p>
          <PlayerTextGenerator />
        </div>
      </div>
    </div>
  );
}
