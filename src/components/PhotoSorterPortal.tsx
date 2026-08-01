"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Btn, Field, inputCls } from "@/components/Modal";
import { PHOTO_SORTING_STATUSES } from "@/lib/constants";
import { updatePhotoSortingFromPortal } from "@/lib/actions";
import { Save } from "lucide-react";

export type PortalMatchRow = {
  id: string;
  name: string;
  team: string | null;
  competition: string | null;
  date: string | null;
  driveLink: string | null;
  photoSortingStatus: string;
  photoSortingPayment: string;
  photoSortingAmount: number | null;
  photoSortingNote: string | null;
  photoSortingUpdatedAt: string | null;
};

export function PhotoSorterPortal({
  token,
  matches,
}: {
  token: string;
  matches: PortalMatchRow[];
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  function update(fd: FormData) {
    start(async () => {
      await updatePhotoSortingFromPortal(token, fd);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {matches.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          Aucun match assigné pour le moment.
        </div>
      )}

      {matches.map((match) => (
        <form key={match.id} action={update} className="card soft-shadow p-5">
          <input type="hidden" name="matchId" value={match.id} />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">{match.name}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {match.team ?? "Equipe non précisée"}{match.competition ? ` · ${match.competition}` : ""}{match.date ? ` · ${new Date(match.date).toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric" })}` : ""}
              </p>
            </div>
            <div className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-600">
              {match.photoSortingPayment}
            </div>
          </div>

          <div className="mt-5 grid gap-3 lg:grid-cols-[220px_1fr_auto] lg:items-end">
            <Field label="Statut du tri">
              <select name="photoSortingStatus" defaultValue={match.photoSortingStatus} className={inputCls}>
                {PHOTO_SORTING_STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </Field>
            <Field label="Note">
              <input name="photoSortingNote" defaultValue={match.photoSortingNote ?? ""} className={inputCls} placeholder="Note facultative pour le propriétaire" />
            </Field>
            <Btn type="submit" disabled={pending}>
              <Save size={15} /> Mettre à jour
            </Btn>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            {match.driveLink && (
              <a href={match.driveLink} target="_blank" className="font-medium text-brand-600 hover:text-brand-700">
                Ouvrir le dossier photos
              </a>
            )}
            {match.photoSortingAmount != null && (
              <span>Montant: {match.photoSortingAmount.toLocaleString("fr-CA", { style: "currency", currency: "CAD" })}</span>
            )}
            {match.photoSortingUpdatedAt && (
              <span>Dernière mise à jour: {new Date(match.photoSortingUpdatedAt).toLocaleString("fr-CA", { dateStyle: "medium", timeStyle: "short" })}</span>
            )}
          </div>
        </form>
      ))}
    </div>
  );
}
