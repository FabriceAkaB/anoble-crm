"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Btn, Field, inputCls } from "@/components/Modal";
import { assignMatchToPhotoSorter, createPhotoSorter, updatePhotoSortingAdmin } from "@/lib/actions";
import { PHOTO_SORTING_PAYMENT_STATUSES, PHOTO_SORTING_STATUSES } from "@/lib/constants";
import { Copy, ExternalLink, Plus, Save } from "lucide-react";

export type PhotoSorterRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  portalToken: string;
  active: boolean;
  assignedCount: number;
};

export type PhotoSortingMatchRow = {
  id: string;
  name: string;
  team: string | null;
  competition: string | null;
  date: string | null;
  driveLink: string | null;
  photoSorterId: string | null;
  photoSortingStatus: string;
  photoSortingPayment: string;
  photoSortingAmount: number | null;
  photoSortingNote: string | null;
};

export function PhotoSortersView({
  sorters,
  matches,
}: {
  sorters: PhotoSorterRow[];
  matches: PhotoSortingMatchRow[];
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const origin = typeof window === "undefined" ? "" : window.location.origin;

  function create(fd: FormData) {
    start(async () => {
      await createPhotoSorter(fd);
      router.refresh();
    });
  }

  function assign(fd: FormData) {
    start(async () => {
      await assignMatchToPhotoSorter(fd);
      router.refresh();
    });
  }

  function update(fd: FormData) {
    start(async () => {
      await updatePhotoSortingAdmin(fd);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <section className="card soft-shadow p-5">
          <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-500">Ajouter un trieur</h2>
          <form action={create} className="mt-4 space-y-3">
            <Field label="Nom *">
              <input name="name" required className={inputCls} placeholder="Nom du trieur" />
            </Field>
            <Field label="Email">
              <input name="email" type="email" className={inputCls} placeholder="email@exemple.com" />
            </Field>
            <Field label="Téléphone">
              <input name="phone" className={inputCls} placeholder="(514) ..." />
            </Field>
            <Field label="Notes">
              <textarea name="notes" rows={2} className={inputCls} />
            </Field>
            <Btn type="submit" disabled={pending}>
              <Plus size={15} /> Ajouter
            </Btn>
          </form>
        </section>

        <section className="card soft-shadow overflow-hidden">
          <div className="border-b border-[var(--line)] px-5 py-4">
            <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-500">Accès portail</h2>
          </div>
          <div className="divide-y divide-[var(--line)]">
            {sorters.length === 0 && <p className="px-5 py-8 text-sm text-slate-400">Aucun trieur créé.</p>}
            {sorters.map((sorter) => {
              const url = `${origin}/trieur/${sorter.portalToken}`;
              return (
                <div key={sorter.id} className="grid gap-3 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{sorter.name}</p>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">{sorter.assignedCount} match{sorter.assignedCount > 1 ? "s" : ""}</span>
                    </div>
                    <p className="mt-1 truncate text-sm text-slate-500">{url}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(url)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <Copy size={15} /> Copier
                    </button>
                    <a
                      href={`/trieur/${sorter.portalToken}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
                    >
                      <ExternalLink size={15} /> Ouvrir
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="card soft-shadow p-5">
        <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-500">Assigner un match filmé</h2>
        <form action={assign} className="mt-4 grid gap-3 lg:grid-cols-[1.3fr_1fr_160px_1.2fr_auto] lg:items-end">
          <Field label="Match">
            <select name="matchId" required className={inputCls}>
              <option value="">Choisir un match</option>
              {matches.map((match) => (
                <option key={match.id} value={match.id}>{match.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Trieur">
            <select name="photoSorterId" required className={inputCls}>
              <option value="">Choisir</option>
              {sorters.map((sorter) => (
                <option key={sorter.id} value={sorter.id}>{sorter.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Montant">
            <input name="photoSortingAmount" type="number" min="0" step="0.01" className={inputCls} placeholder="0.00" />
          </Field>
          <Field label="Note">
            <input name="photoSortingNote" className={inputCls} placeholder="Consignes facultatives" />
          </Field>
          <Btn type="submit" disabled={pending || sorters.length === 0}>
            <Save size={15} /> Assigner
          </Btn>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-[var(--line)] bg-white soft-shadow">
        <div className="hidden grid-cols-[1.3fr_1fr_1fr_0.8fr_1.2fr_auto] gap-4 border-b border-[var(--line)] px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400 lg:grid">
          <span>Match</span>
          <span>Trieur</span>
          <span>Statut tri</span>
          <span>Paiement</span>
          <span>Note</span>
          <span />
        </div>
        <div className="divide-y divide-[var(--line)]">
          {matches.map((match) => (
            <form key={match.id} action={update} className="grid gap-3 px-5 py-4 lg:grid-cols-[1.3fr_1fr_1fr_0.8fr_1.2fr_auto] lg:items-center">
              <input type="hidden" name="matchId" value={match.id} />
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">{match.name}</p>
                <p className="truncate text-xs text-slate-400">
                  {match.team ?? "Equipe non précisée"}{match.competition ? ` · ${match.competition}` : ""}{match.date ? ` · ${new Date(match.date).toLocaleDateString("fr-CA", { day: "numeric", month: "short" })}` : ""}
                </p>
              </div>
              <select name="photoSorterIdShadow" value={match.photoSorterId ?? ""} disabled className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`}>
                <option value="">Non assigné</option>
                {sorters.map((sorter) => (
                  <option key={sorter.id} value={sorter.id}>{sorter.name}</option>
                ))}
              </select>
              <select name="photoSortingStatus" defaultValue={match.photoSortingStatus} className={inputCls}>
                {PHOTO_SORTING_STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <select name="photoSortingPayment" defaultValue={match.photoSortingPayment} className={inputCls}>
                {PHOTO_SORTING_PAYMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <div className="grid gap-2 md:grid-cols-[110px_1fr] lg:grid-cols-1 xl:grid-cols-[110px_1fr]">
                <input name="photoSortingAmount" type="number" min="0" step="0.01" defaultValue={match.photoSortingAmount ?? ""} className={inputCls} placeholder="$" />
                <input name="photoSortingNote" defaultValue={match.photoSortingNote ?? ""} className={inputCls} placeholder="Note" />
              </div>
              <Btn type="submit" variant="ghost" disabled={pending}>
                <Save size={15} /> Sauver
              </Btn>
            </form>
          ))}
        </div>
      </section>
    </div>
  );
}
