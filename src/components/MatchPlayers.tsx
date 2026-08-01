"use client";

import { useState, useMemo, useTransition, useRef, useEffect } from "react";
import confetti from "canvas-confetti";
import { Avatar, Pill } from "./ui";
import { PlayerStatusSelect } from "./selects";
import { Field, inputCls, Btn } from "./Modal";
import { PhotoImport } from "./PhotoImport";
import {
  convertPlayer, updatePlayer, updateOrder, setOrderPaid, deletePlayer, deletePlayers, createPlayer,
  setPlayerStatus, setPlayerInsta, importPlayersToMatch, addUpsell, deleteOrder,
} from "@/lib/actions";
import { parseRoster } from "@/lib/parseRoster";
import { fmtMoney } from "@/lib/pricing";
import { defOf, PLAYER_STATUSES, TONE_PILL } from "@/lib/constants";
import { nextAction, prevPlayerStatus, statusLabel } from "@/lib/nextAction";
import {
  Search, AtSign, Plus, Trash2, ExternalLink, Star, X, Check,
  MessageSquare, DollarSign, Truck, Heart, ClipboardPaste, Undo2, Images, Upload, Mail, Pencil,
  Package, PackageCheck,
} from "lucide-react";

export type OrderLite = {
  id: string; package: string | null; price: number; discount: number; upsells: number;
  paid: boolean; paidAt: string | null; status: string; deliveryStatus: string; packReady: boolean; isUpsell: boolean; finalLink: string | null;
  deadline: string | null; repostCollected: boolean;
};
export type PlayerLite = {
  id: string; name: string; jersey: string | null; team: string | null; insta: string | null;
  igStatus: string; nbPhotos: number | null; status: string; photo: string | null; parentName: string | null;
  parentPhone: string | null; parentEmail: string | null; notes: string | null;
  previewLink: string | null; dmLink: string | null; isInfluencer: boolean; suggested: number; orders: OrderLite[];
};

function netOf(o: OrderLite) { return o.price - o.discount + o.upsells; }

function dateInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function MatchPlayers({ matchId, players, matchName, matchCollected }: { matchId: string; players: PlayerLite[]; matchName: string; matchCollected: number }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [active, setActive] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pending, start] = useTransition();
  const [running, setRunning] = useState(matchCollected);
  const [toast, setToast] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => players.filter((p) => {
    if (filter === "paid" && !p.orders.some((o) => o.paid)) return false;
    if (filter === "open" && (p.orders.some((o) => o.paid) || p.status === "Lost")) return false;
    if (filter === "ig" && p.igStatus !== "NotFound") return false;
    if (q) {
      const hay = `${p.name} ${p.jersey ?? ""} ${p.team ?? ""} ${p.insta ?? ""}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  }), [players, q, filter]);

  // group by team
  const groups = useMemo(() => {
    const map = new Map<string, PlayerLite[]>();
    for (const p of filtered) {
      const t = p.team?.trim() || "Sans équipe";
      (map.get(t) ?? map.set(t, []).get(t)!).push(p);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [filtered]);

  function fireConfetti() {
    confetti({ particleCount: 110, spread: 75, origin: { y: 0.7 }, colors: ["#6c63f4", "#10b981", "#f59e0b", "#ec4899"] });
  }
  function showToast(msg: string) { setToast(msg); setTimeout(() => setToast(null), 3500); }

  function encaisser(p: PlayerLite, price?: number) {
    const amount = price != null && price > 0 ? price : p.suggested;
    const newTotal = running + amount;
    setRunning(newTotal);
    fireConfetti();
    showToast(`💸 +${fmtMoney(amount)} · tu es rendu à ${fmtMoney(newTotal)} pour ${matchName} !`);
    start(() => convertPlayer(p.id, amount) as never);
  }

  function pasteInsta(id: string) {
    const fallback = () => { const v = prompt("Coller le @ Instagram du joueur :"); if (v) start(() => setPlayerInsta(id, v) as never); };
    if (navigator.clipboard?.readText) {
      navigator.clipboard.readText().then((t) => { if (t?.trim()) start(() => setPlayerInsta(id, t) as never); else fallback(); }).catch(fallback);
    } else fallback();
  }

  function quickAction(p: PlayerLite) {
    const order = p.orders[0];
    const na = nextAction(p, order);
    if (!na) return;
    if (na.kind === "collect") encaisser(p);
    else if (na.kind === "deliver" && order) start(() => updateOrder(order.id, { deliveryStatus: "Delivered", status: "Delivered" }) as never);
    else if (na.kind === "repost" && order) start(() => updateOrder(order.id, { repostCollected: true }) as never);
    else setActive(p.id);
  }

  function stepBack(p: PlayerLite) {
    const prev = prevPlayerStatus(p.status);
    if (prev) start(() => setPlayerStatus(p.id, prev) as never);
  }

  // ---- multi-selection ----
  function toggleSel(id: string) {
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleGroup(ids: string[], on: boolean) {
    setSelected((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  }
  const allFilteredIds = filtered.map((p) => p.id);
  const allSelected = allFilteredIds.length > 0 && allFilteredIds.every((id) => selected.has(id));
  function toggleAll() {
    setSelected((s) => {
      if (allSelected) { const n = new Set(s); allFilteredIds.forEach((id) => n.delete(id)); return n; }
      return new Set([...s, ...allFilteredIds]);
    });
  }
  function clearSel() { setSelected(new Set()); }
  function bulkDelete() {
    const ids = [...selected];
    if (!ids.length) return;
    if (!confirm(`Supprimer ${ids.length} joueur${ids.length > 1 ? "s" : ""} ? Cette action est irréversible.`)) return;
    start(() => { deletePlayers(ids); clearSel(); });
  }

  const csvRef = useRef<HTMLInputElement>(null);
  function onCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { players: imported } = parseRoster(reader.result as string);
      if (imported.length && confirm(`Importer ${imported.length} joueurs dans ce match ?`)) {
        start(() => importPlayersToMatch(matchId, imported) as never);
      } else if (!imported.length) alert("Aucun joueur détecté dans ce CSV.");
    };
    reader.readAsText(f);
    e.target.value = "";
  }

  const activePlayer = players.find((p) => p.id === active) ?? null;

  return (
    <div className="card soft-shadow overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] px-4 py-3">
        <h2 className="text-[15px] font-semibold text-slate-800">Joueurs <span className="text-slate-400">({players.length})</span></h2>
        <div className="relative ml-auto min-w-[180px] flex-1 sm:max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un joueur…"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        </div>
        {[["all", "Tous"], ["open", "À convertir"], ["paid", "Payés"], ["ig", "IG manquant"]].map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)}
            className={`hidden rounded-lg px-2.5 py-2 text-xs font-medium transition sm:block ${filter === v ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>{l}</button>
        ))}
        <Btn variant="ghost" onClick={() => csvRef.current?.click()}><Upload size={15} /> Importer CSV</Btn>
        <Btn variant="ghost" onClick={() => setImporting(true)}><Images size={15} /> Importer photos</Btn>
        <Btn variant="ghost" onClick={() => setAdding(true)}><Plus size={15} /> Joueur</Btn>
        <input ref={csvRef} type="file" accept=".csv,text/csv,text/plain" onChange={onCsv} className="hidden" />
      </div>

      {/* Bulk selection bar */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--line)] bg-brand-50/70 px-4 py-2.5">
          <span className="text-sm font-semibold text-brand-700">{selected.size} sélectionné{selected.size > 1 ? "s" : ""}</span>
          <button onClick={clearSel} className="text-xs font-medium text-slate-500 hover:text-slate-700">Tout désélectionner</button>
          <button onClick={bulkDelete} disabled={pending}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50">
            <Trash2 size={15} /> Supprimer ({selected.size})
          </button>
        </div>
      )}

      {/* Grouped tables */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b border-[var(--line)] text-left text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <th className="px-3 py-2.5">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} title="Tout sélectionner"
                  className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[var(--color-brand-600)]" />
              </th>
              <th className="px-4 py-2.5">Joueur</th>
              <th className="px-2 py-2.5">#</th>
              <th className="px-2 py-2.5">Photos</th>
              <th className="px-2 py-2.5">Instagram</th>
              <th className="px-2 py-2.5">Statut</th>
              <th className="px-2 py-2.5">Commande</th>
              <th className="px-2 py-2.5">Paiement</th>
              <th className="px-2 py-2.5">Livraison</th>
              <th className="px-2 py-2.5">Prochaine action</th>
              <th className="px-2 py-2.5"></th>
            </tr>
          </thead>
          <tbody>
            {groups.map(([team, list]) => {
              const teamCollected = list.reduce((s, p) => s + p.orders.filter((o) => o.paid).reduce((a, o) => a + netOf(o), 0), 0);
              const teamPaid = list.filter((p) => p.orders.some((o) => o.paid)).length;
              return (
                <PlayerGroup key={team} team={team} list={list} teamCollected={teamCollected} teamPaid={teamPaid}
                  pending={pending} onOpen={setActive} onQuick={quickAction} onStepBack={stepBack} onPaste={pasteInsta}
                  selected={selected} onToggle={toggleSel} onToggleGroup={toggleGroup} />
              );
            })}
            {filtered.length === 0 && <tr><td colSpan={11} className="py-10 text-center text-sm text-slate-400">Aucun joueur</td></tr>}
          </tbody>
        </table>
      </div>

      {activePlayer && <PlayerDrawer player={activePlayer} matchName={matchName} onClose={() => setActive(null)} onCollect={encaisser} onPaste={pasteInsta} />}
      {adding && <AddPlayer matchId={matchId} onClose={() => setAdding(false)} />}
      {importing && <PhotoImport matchId={matchId} players={players.map((p) => ({ id: p.id, name: p.name, team: p.team, jersey: p.jersey }))} onClose={() => setImporting(false)} />}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white pop-shadow fade-up">{toast}</div>
      )}
    </div>
  );
}

function PlayerGroup({
  team, list, teamCollected, teamPaid, pending, onOpen, onQuick, onStepBack, onPaste, selected, onToggle, onToggleGroup,
}: {
  team: string; list: PlayerLite[]; teamCollected: number; teamPaid: number; pending: boolean;
  onOpen: (id: string) => void; onQuick: (p: PlayerLite) => void; onStepBack: (p: PlayerLite) => void; onPaste: (id: string) => void;
  selected: Set<string>; onToggle: (id: string) => void; onToggleGroup: (ids: string[], on: boolean) => void;
}) {
  const groupIds = list.map((p) => p.id);
  const allChecked = groupIds.every((id) => selected.has(id));
  return (
    <>
      <tr className="bg-slate-50/80">
        <td className="px-3 py-2">
          <input type="checkbox" checked={allChecked} onChange={() => onToggleGroup(groupIds, !allChecked)} title={`Sélectionner ${team}`}
            className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[var(--color-brand-600)]" />
        </td>
        <td colSpan={10} className="px-4 py-2">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-bold uppercase tracking-wide text-slate-700">{team}</span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200">{list.length} joueurs</span>
            <span className="ml-auto text-xs text-slate-400">{teamPaid} payés · <span className="font-semibold text-emerald-600">{fmtMoney(teamCollected)}</span></span>
          </div>
        </td>
      </tr>
      {list.map((p) => {
        const order = p.orders[0];
        const na = nextAction(p, order);
        const prev = prevPlayerStatus(p.status);
        const checked = selected.has(p.id);
        return (
          <tr key={p.id} className={`border-b border-[var(--line)] last:border-0 hover:bg-slate-50/60 ${checked ? "bg-brand-50/40" : ""}`}>
            <td className="px-3 py-2.5">
              <input type="checkbox" checked={checked} onChange={() => onToggle(p.id)}
                className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[var(--color-brand-600)]" />
            </td>
            <td className="px-4 py-2.5">
              <button onClick={() => onOpen(p.id)} className="flex items-center gap-2.5 text-left">
                <Avatar name={p.name} photo={p.photo} />
                <span className="flex items-center gap-1 font-medium text-slate-800">{p.name}{p.isInfluencer && <Star size={12} className="text-amber-400" fill="currentColor" />}</span>
              </button>
            </td>
            <td className="px-2 py-2.5 text-slate-500">{p.jersey ? `#${p.jersey}` : "—"}</td>
            <td className="px-2 py-2.5 text-slate-500">{p.nbPhotos ?? "—"}</td>
            <td className="px-2 py-2.5">
              {p.insta ? (
                <a href={`https://instagram.com/${p.insta}`} target="_blank" className="flex items-center gap-0.5 text-brand-600 hover:underline"><AtSign size={12} />{p.insta}</a>
              ) : (
                <button onClick={() => onPaste(p.id)} disabled={pending} title="Coller depuis le presse-papier"
                  className="flex items-center gap-1 rounded-md border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-400 hover:border-brand-400 hover:text-brand-600">
                  <ClipboardPaste size={12} /> Coller
                </button>
              )}
            </td>
            <td className="px-2 py-2.5"><PlayerStatusSelect id={p.id} value={p.status} /></td>
            <td className="px-2 py-2.5">{order ? <span className="text-slate-700">{order.package ?? "Pack"}<span className="block text-[11px] text-slate-400">{fmtMoney(netOf(order))}</span></span> : <span className="text-slate-300">—</span>}</td>
            <td className="px-2 py-2.5">{order?.paid ? <span className="text-emerald-600">Payé<span className="block text-[11px] text-slate-400">{order.paidAt ? new Date(order.paidAt).toLocaleDateString("fr-CA", { day: "numeric", month: "short" }) : ""}</span></span> : <span className="text-slate-300">—</span>}</td>
            <td className="px-2 py-2.5">{order?.paid ? (order.deliveryStatus === "Delivered" ? <span className="text-teal-600">Livré</span> : <span className="text-amber-600">En prépa.</span>) : <span className="text-slate-300">—</span>}</td>
            <td className="px-2 py-2.5">
              <div className="flex items-center gap-1">
                {prev && (
                  <button onClick={() => onStepBack(p)} disabled={pending} title={`Reculer vers « ${statusLabel(prev)} »`}
                    className="rounded-md border border-slate-200 p-1 text-slate-400 hover:bg-slate-50 hover:text-slate-700"><Undo2 size={13} /></button>
                )}
                {na ? (
                  <button onClick={() => onQuick(p)} disabled={pending}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition hover:opacity-80 ${TONE_PILL[na.tone]}`}>{na.label}</button>
                ) : <span className="text-xs text-slate-300">—</span>}
              </div>
            </td>
            <td className="px-2 py-2.5 text-right"><button onClick={() => onOpen(p.id)} className="rounded-md px-1.5 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">⋯</button></td>
          </tr>
        );
      })}
    </>
  );
}

// ---------------- Slide-over drawer ----------------
function PlayerDrawer({ player, matchName, onClose, onCollect, onPaste }: { player: PlayerLite; matchName: string; onClose: () => void; onCollect: (p: PlayerLite, price?: number) => void; onPaste: (id: string) => void }) {
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"resume" | "activity">("resume");
  const [editing, setEditing] = useState(false);
  const [collectPrice, setCollectPrice] = useState(player.suggested);
  const [editPrice, setEditPrice] = useState(false);
  const upsells = player.orders.filter((o) => o.isUpsell);
  const order = player.orders.find((o) => !o.isUpsell) ?? player.orders[0];
  const def = defOf(PLAYER_STATUSES, player.status);

  // formulaire upsell (argent ajouté après le pack, à sa propre date)
  const [addingUpsell, setAddingUpsell] = useState(false);
  const [upAmount, setUpAmount] = useState("");
  const [upDesc, setUpDesc] = useState("");
  const [upPaidAt, setUpPaidAt] = useState(dateInput(new Date().toISOString()));
  const [upDeliver, setUpDeliver] = useState("");
  function submitUpsell() {
    const amt = Number(upAmount);
    if (!(amt > 0)) return;
    start(async () => {
      await addUpsell(player.id, { amount: amt, description: upDesc, paidAt: upPaidAt || null, deliveryDate: upDeliver || null });
      setUpAmount(""); setUpDesc(""); setUpDeliver(""); setAddingUpsell(false);
    });
  }

  function save(fd: FormData) {
    start(async () => {
      await updatePlayer(player.id, {
        name: fd.get("name"), jersey: (fd.get("jersey") as string) || null, team: (fd.get("team") as string) || null,
        insta: ((fd.get("insta") as string) || "").replace(/^@/, "") || null,
        igStatus: (fd.get("insta") as string) ? "Found" : "NotFound",
        nbPhotos: fd.get("nbPhotos") ? Number(fd.get("nbPhotos")) : null,
        parentName: (fd.get("parentName") as string) || null, parentPhone: (fd.get("parentPhone") as string) || null,
        parentEmail: (fd.get("parentEmail") as string) || null, previewLink: (fd.get("previewLink") as string) || null,
        isInfluencer: fd.get("isInfluencer") === "on", notes: (fd.get("notes") as string) || null,
      });
      setEditing(false);
    });
  }

  const activity: { color: string; label: string; sub?: string }[] = [];
  activity.push({ color: "bg-slate-300", label: "Joueur importé", sub: matchName });
  if (["Preview Sent", "Interested", "Paid", "Delivered", "Repost Collected"].includes(player.status)) activity.push({ color: "bg-sky-400", label: "Aperçu envoyé par Instagram" });
  if (["Interested", "Paid", "Delivered", "Repost Collected"].includes(player.status)) activity.push({ color: "bg-amber-400", label: "Joueur intéressé" });
  if (order?.paid) activity.push({ color: "bg-emerald-500", label: `Paiement reçu (${fmtMoney(netOf(order))})`, sub: order.paidAt ? new Date(order.paidAt).toLocaleDateString("fr-CA", { day: "numeric", month: "long" }) : undefined });
  if (order?.deliveryStatus === "Delivered") activity.push({ color: "bg-teal-500", label: "Photos livrées" });
  if (player.status === "Repost Collected") activity.push({ color: "bg-pink-500", label: "Témoignage / repost obtenu" });

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-900/30" onClick={onClose} />
      <div className="absolute right-0 top-0 flex h-full w-full max-w-[420px] flex-col bg-white pop-shadow fade-up">
        <div className="flex items-start gap-3 border-b border-[var(--line)] px-5 py-4">
          <Avatar name={player.name} photo={player.photo} size={64} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate text-[16px] font-semibold text-slate-900">{player.name}{player.isInfluencer && <Star size={13} className="text-amber-400" fill="currentColor" />}</p>
            <p className="text-xs text-slate-400">{player.jersey ? `#${player.jersey} · ` : ""}{player.team ?? matchName}</p>
            <div className="mt-1.5"><Pill tone={def.tone}>{def.label}</Pill></div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="flex gap-1 border-b border-[var(--line)] px-4">
          {[["resume", "Résumé"], ["activity", "Activité"]].map(([v, l]) => (
            <button key={v} onClick={() => setTab(v as "resume" | "activity")}
              className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition ${tab === v ? "border-brand-500 text-brand-700" : "border-transparent text-slate-400 hover:text-slate-600"}`}>{l}</button>
          ))}
          {player.insta && <a href={`https://instagram.com/${player.insta}`} target="_blank" className="ml-auto flex items-center gap-1 self-center text-xs font-medium text-brand-600 hover:underline">Profil <ExternalLink size={11} /></a>}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {tab === "resume" ? (
            editing ? (
              <form id="edit-player" action={save} className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <Field label="Nom"><input name="name" defaultValue={player.name} className={inputCls} /></Field>
                  <Field label="Numéro"><input name="jersey" defaultValue={player.jersey ?? ""} className={inputCls} /></Field>
                  <Field label="Équipe"><input name="team" defaultValue={player.team ?? ""} className={inputCls} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Instagram"><input name="insta" defaultValue={player.insta ?? ""} className={inputCls} /></Field>
                  <Field label="Nb photos"><input name="nbPhotos" type="number" defaultValue={player.nbPhotos ?? ""} className={inputCls} /></Field>
                </div>
                <Field label="Lien preview"><input name="previewLink" defaultValue={player.previewLink ?? ""} className={inputCls} /></Field>
                <Field label="Parent"><input name="parentName" defaultValue={player.parentName ?? ""} className={inputCls} /></Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Téléphone"><input name="parentPhone" defaultValue={player.parentPhone ?? ""} className={inputCls} /></Field>
                  <Field label="Email"><input name="parentEmail" defaultValue={player.parentEmail ?? ""} className={inputCls} /></Field>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="isInfluencer" defaultChecked={player.isInfluencer} className="h-4 w-4 rounded border-slate-300" /> Influenceur</label>
                <Field label="Notes"><textarea name="notes" rows={2} defaultValue={player.notes ?? ""} className={inputCls} /></Field>
                <div className="flex justify-end gap-2 pt-1"><Btn variant="ghost" onClick={() => setEditing(false)}>Annuler</Btn><Btn type="submit" form="edit-player" disabled={pending}>Enregistrer</Btn></div>
              </form>
            ) : (
              <>
                <ProfilePhotoEditor player={player} />
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-[13px] font-bold uppercase tracking-wider text-slate-500">Informations</h3>
                  <button onClick={() => setEditing(true)} className="text-xs font-medium text-brand-600 hover:text-brand-700">Modifier</button>
                </div>
                <div className="mb-2 grid grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <p className="mb-0.5 text-[11px] font-medium text-slate-400">Instagram</p>
                    {player.insta
                      ? <a href={`https://instagram.com/${player.insta}`} target="_blank" className="flex items-center gap-1 truncate text-sm text-brand-600 hover:underline"><AtSign size={12} className="shrink-0" />{player.insta}</a>
                      : <button onClick={() => onPaste(player.id)} className="flex items-center gap-1 text-sm text-brand-600 hover:underline"><ClipboardPaste size={13} /> Coller</button>}
                  </div>
                  <div className="min-w-0">
                    <p className="mb-0.5 text-[11px] font-medium text-slate-400">Email</p>
                    <EmailField value={player.parentEmail} onSave={(v) => start(() => updatePlayer(player.id, { parentEmail: v }) as never)} />
                  </div>
                  <div className="min-w-0">
                    <p className="mb-0.5 text-[11px] font-medium text-slate-400">Conversation IG</p>
                    <DmLinkField value={player.dmLink} onSave={(v) => start(() => updatePlayer(player.id, { dmLink: v }) as never)} />
                  </div>
                </div>
                <dl className="space-y-2 text-sm">
                  <Info label="Parent" value={player.parentName ?? "—"} />
                  <Info label="Téléphone" value={player.parentPhone ?? "—"} />
                  <Info label="Équipe" value={player.team ?? "—"} />
                  <Info label="Numéro" value={player.jersey ?? "—"} />
                  <Info label="Photos" value={player.nbPhotos != null ? String(player.nbPhotos) : "—"} />
                  <Info label="Notes" value={player.notes ?? "—"} />
                </dl>

                <div className="mt-5 rounded-xl border border-[var(--line)] bg-slate-50/60 p-3.5">
                  <h3 className="mb-2 text-[13px] font-bold uppercase tracking-wider text-slate-500">Commande actuelle</h3>
                  {order ? (
                    <dl className="space-y-2 text-sm">
                      <Info label="Pack" value={order.package ?? "—"} />
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-400">Prix négocié</dt>
                        <dd className="flex items-center gap-1">
                          <input type="number" defaultValue={order.price} onBlur={(e) => { const v = Number(e.target.value); if (v !== order.price) start(() => updateOrder(order.id, { price: v }) as never); }}
                            className="w-20 rounded-md border border-slate-200 px-2 py-1 text-right text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
                          <span className="text-slate-400">$</span>
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-400">Date de paiement</dt>
                        <dd>
                          <input type="date" defaultValue={dateInput(order.paidAt)}
                            onChange={(e) => start(() => updateOrder(order.id, { paidAt: e.target.value ? new Date(e.target.value + "T12:00:00") : null }) as never)}
                            className="rounded-md border border-slate-200 px-2 py-1 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-400">Date de livraison</dt>
                        <dd>
                          <input type="date" defaultValue={dateInput(order.deadline)}
                            onChange={(e) => start(() => updateOrder(order.id, { deadline: e.target.value ? new Date(e.target.value + "T12:00:00") : null }) as never)}
                            className="rounded-md border border-slate-200 px-2 py-1 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
                        </dd>
                      </div>
                      <Info label="Livraison" value={order.deliveryStatus === "Delivered" ? "✅ Livré" : "En préparation"} />
                      {order.finalLink && <div className="flex justify-between"><dt className="text-slate-400">Lien</dt><dd><a href={order.finalLink} target="_blank" className="text-brand-600 hover:underline">Voir les photos</a></dd></div>}
                    </dl>
                  ) : (
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <dt className="text-slate-400">Prix à encaisser</dt>
                      <dd className="flex items-center gap-2">
                        {editPrice ? (
                          <input type="number" autoFocus value={collectPrice}
                            onChange={(e) => setCollectPrice(Number(e.target.value))}
                            onBlur={() => setEditPrice(false)}
                            onKeyDown={(e) => { if (e.key === "Enter") setEditPrice(false); }}
                            className="w-20 rounded-md border border-slate-200 px-2 py-1 text-right text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
                        ) : (
                          <span className="font-semibold text-slate-700">{fmtMoney(collectPrice)}</span>
                        )}
                        <button onClick={() => setEditPrice((v) => !v)} className="text-xs font-medium text-brand-600 hover:underline">
                          {editPrice ? "OK" : "Modifier"}
                        </button>
                      </dd>
                    </div>
                  )}
                </div>

                {/* Upsells — argent ajouté après le pack, compté à sa propre date */}
                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500">
                      Upsells{upsells.length > 0 && <span className="rounded-full bg-fuchsia-50 px-1.5 py-0.5 text-[11px] font-semibold text-fuchsia-600 ring-1 ring-inset ring-fuchsia-200">{fmtMoney(upsells.reduce((s, o) => s + o.price, 0))}</span>}
                    </h3>
                    {!addingUpsell && <button onClick={() => setAddingUpsell(true)} className="text-xs font-semibold text-fuchsia-600 hover:underline">+ Ajouter</button>}
                  </div>

                  {upsells.length > 0 && (
                    <div className="mb-2 space-y-1.5">
                      {upsells.map((u) => (
                        <div key={u.id} className="flex items-center gap-2 rounded-lg border border-fuchsia-100 bg-fuchsia-50/40 px-2.5 py-1.5 text-sm">
                          <span className="shrink-0 font-semibold text-slate-800">{fmtMoney(u.price)}</span>
                          <span className="min-w-0 flex-1 truncate text-slate-500">{(u.package || "").replace(/^Upsell\s*—?\s*/, "") || "Upsell"}</span>
                          <span className="shrink-0 text-[11px] text-slate-400">{u.paidAt ? `payé ${new Date(u.paidAt).toLocaleDateString("fr-CA", { day: "numeric", month: "short" })}` : ""}{u.deadline ? ` · remise ${new Date(u.deadline).toLocaleDateString("fr-CA", { day: "numeric", month: "short" })}` : ""}</span>
                          <button onClick={() => start(() => deleteOrder(u.id) as never)} disabled={pending} className="shrink-0 rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 size={13} /></button>
                        </div>
                      ))}
                    </div>
                  )}

                  {addingUpsell && (
                    <div className="rounded-xl border border-fuchsia-200 bg-fuchsia-50/40 p-3">
                      <label className="block"><span className="mb-1 block text-[11px] font-medium text-slate-500">C&apos;est quoi ? (ex. photos famille, retouche…)</span>
                        <input value={upDesc} onChange={(e) => setUpDesc(e.target.value)} placeholder="Description de l'upsell" className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-400" /></label>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <label><span className="mb-1 block text-[11px] font-medium text-slate-500">Montant $</span>
                          <input type="number" min={0} value={upAmount} onChange={(e) => setUpAmount(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submitUpsell(); }} placeholder="20" className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-400" /></label>
                        <label><span className="mb-1 block text-[11px] font-medium text-slate-500">Date payé</span>
                          <input type="date" value={upPaidAt} onChange={(e) => setUpPaidAt(e.target.value)} className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-400" /></label>
                        <label className="col-span-2"><span className="mb-1 block text-[11px] font-medium text-slate-500">Date de remise (optionnel)</span>
                          <input type="date" value={upDeliver} onChange={(e) => setUpDeliver(e.target.value)} className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-400" /></label>
                      </div>
                      <div className="mt-2 flex gap-2">
                        <Btn onClick={submitUpsell} disabled={pending || !(Number(upAmount) > 0)}>Ajouter l&apos;upsell</Btn>
                        <Btn variant="ghost" onClick={() => { setAddingUpsell(false); setUpAmount(""); setUpDesc(""); setUpDeliver(""); }}>Annuler</Btn>
                      </div>
                    </div>
                  )}
                </div>

                <h3 className="mb-2 mt-5 text-[13px] font-bold uppercase tracking-wider text-slate-500">Actions rapides</h3>
                <div className="grid grid-cols-2 gap-2">
                  {!order?.paid && <Btn onClick={() => onCollect(player, order ? undefined : collectPrice)} disabled={pending}><DollarSign size={15} /> Encaisser {fmtMoney(order ? player.suggested : collectPrice)}</Btn>}
                  {order && !order.paid && <Btn variant="ghost" onClick={() => start(() => setOrderPaid(order.id, true) as never)}><Check size={15} /> Marquer payé</Btn>}
                  {order?.paid && order.deliveryStatus !== "Delivered" && <Btn variant="ghost" onClick={() => start(() => updateOrder(order.id, { packReady: !order.packReady }) as never)} disabled={pending} className={order.packReady ? "text-amber-600" : ""}>{order.packReady ? <PackageCheck size={15} /> : <Package size={15} />} {order.packReady ? "Pack prêt ✓" : "Pack prêt"}</Btn>}
                  {order?.paid && order.deliveryStatus !== "Delivered" && <Btn onClick={() => start(() => updateOrder(order.id, { deliveryStatus: "Delivered", status: "Delivered" }) as never)} disabled={pending}><Truck size={15} /> Marquer livré</Btn>}
                  {order?.paid && order.deliveryStatus === "Delivered" && <Btn variant="ghost" onClick={() => start(() => updateOrder(order.id, { deliveryStatus: "Pending", status: "Paid" }) as never)} disabled={pending}><Undo2 size={15} /> Annuler livraison</Btn>}
                  {order?.paid && order.deliveryStatus === "Delivered" && !order.repostCollected && <Btn variant="ghost" onClick={() => start(() => updateOrder(order.id, { repostCollected: true }) as never)}><Heart size={15} /> Repost obtenu</Btn>}
                  {(player.dmLink || player.insta) && <a href={player.dmLink || `https://instagram.com/${player.insta}`} target="_blank"><Btn variant="ghost" className="w-full"><MessageSquare size={15} /> Message IG</Btn></a>}
                </div>
              </>
            )
          ) : (
            <div className="relative pl-5">
              <span className="absolute bottom-1.5 left-[5px] top-1.5 w-px bg-slate-200" />
              {activity.map((a, i) => (
                <div key={i} className="relative mb-4 last:mb-0">
                  <span className={`absolute -left-5 top-1 h-2.5 w-2.5 rounded-full ring-2 ring-white ${a.color}`} />
                  <p className="text-sm font-medium text-slate-700">{a.label}</p>
                  {a.sub && <p className="text-xs text-slate-400">{a.sub}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-[var(--line)] px-5 py-3">
          <button onClick={() => { if (confirm("Supprimer ce joueur ?")) start(() => { deletePlayer(player.id); onClose(); }); }}
            className="flex items-center gap-1.5 text-xs font-medium text-rose-500 hover:text-rose-600"><Trash2 size={14} /> Supprimer le joueur</button>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3"><dt className="shrink-0 text-slate-400">{label}</dt><dd className="truncate text-right text-slate-700">{value}</dd></div>
  );
}

// Downscale an image blob to a data URL suitable for a profile avatar.
function blobToDataUrl(blob: Blob, maxW = 400, q = 0.82): Promise<string | null> {
  return new Promise((resolve) => {
    const im = new Image();
    const url = URL.createObjectURL(blob);
    im.onload = () => {
      const scale = Math.min(1, maxW / im.width);
      const w = Math.round(im.width * scale), h = Math.round(im.height * scale);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d")!.drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", q));
    };
    im.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    im.src = url;
  });
}

// Change / replace / remove a player's profile photo directly — works anytime,
// even after the contact-sheet import was already confirmed.
function ProfilePhotoEditor({ player }: { player: PlayerLite }) {
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function fromBlob(blob: Blob) {
    setBusy(true);
    const url = await blobToDataUrl(blob);
    setBusy(false);
    if (url) start(() => updatePlayer(player.id, { photo: url }) as never);
  }
  function onFile(e: React.ChangeEvent<HTMLInputElement>) { const f = e.target.files?.[0]; if (f) fromBlob(f); e.target.value = ""; }
  async function paste() {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) { const type = it.types.find((t) => t.startsWith("image/")); if (type) { fromBlob(await it.getType(type)); return; } }
      alert("Aucune image dans le presse-papier. Copie une image (ex. depuis l'extension) puis réessaie.");
    } catch { alert("Le navigateur bloque le presse-papier. Utilise « Téléverser »."); }
  }
  function remove() { start(() => updatePlayer(player.id, { photo: null }) as never); }

  return (
    <div className="mb-4 flex items-center gap-3 rounded-xl border border-[var(--line)] bg-slate-50/60 p-3">
      <Avatar name={player.name} photo={player.photo} size={52} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold uppercase tracking-wider text-slate-500">Photo de profil</p>
        <p className="text-[11px] text-slate-400">{busy ? "Traitement…" : player.photo ? "Change-la ou retire-la quand tu veux" : "Aucune — colle ou téléverse un crop"}</p>
      </div>
      <div className="flex gap-1">
        <button onClick={paste} disabled={busy || pending} title="Coller une image du presse-papier" className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-brand-600 disabled:opacity-50"><ClipboardPaste size={14} /></button>
        <button onClick={() => fileRef.current?.click()} disabled={busy || pending} title="Téléverser une image" className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-brand-600 disabled:opacity-50"><Upload size={14} /></button>
        {player.photo && <button onClick={remove} disabled={busy || pending} title="Retirer la photo" className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 disabled:opacity-50"><Trash2 size={14} /></button>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
    </div>
  );
}

function EmailField({ value, onSave }: { value: string | null; onSave: (v: string | null) => void }) {
  const [editing, setEditing] = useState(!value);
  const [v, setV] = useState(value ?? "");
  useEffect(() => { setV(value ?? ""); setEditing(!value); }, [value]);

  function commit() {
    const nv = v.trim() || null;
    if (nv !== (value ?? null)) onSave(nv);
    setEditing(!nv);
  }

  if (!editing && value) {
    return (
      <div className="flex items-center gap-1">
        <a href={`mailto:${value}`} className="flex min-w-0 items-center gap-1 truncate text-sm text-brand-600 hover:underline" title="Envoyer un email">
          <Mail size={12} className="shrink-0" /><span className="truncate">{value}</span>
        </a>
        <button onClick={() => setEditing(true)} className="shrink-0 text-slate-300 hover:text-slate-600" title="Modifier"><Pencil size={11} /></button>
      </div>
    );
  }
  return (
    <input
      type="email"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
      placeholder="ajouter un email…"
      className="w-full rounded-md border border-slate-200 px-2 py-1 text-sm outline-none placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
    />
  );
}

function DmLinkField({ value, onSave }: { value: string | null; onSave: (v: string | null) => void }) {
  const [editing, setEditing] = useState(!value);
  const [v, setV] = useState(value ?? "");
  useEffect(() => { setV(value ?? ""); setEditing(!value); }, [value]);

  function commit() {
    const nv = v.trim() || null;
    if (nv !== (value ?? null)) onSave(nv);
    setEditing(!nv);
  }

  if (!editing && value) {
    return (
      <div className="flex items-center gap-1">
        <a href={value} target="_blank" className="flex min-w-0 items-center gap-1 truncate text-sm text-brand-600 hover:underline" title="Ouvrir la conversation Instagram">
          <MessageSquare size={12} className="shrink-0" /><span className="truncate">Conversation</span>
        </a>
        <button onClick={() => setEditing(true)} className="shrink-0 text-slate-300 hover:text-slate-600" title="Modifier"><Pencil size={11} /></button>
      </div>
    );
  }
  return (
    <input
      type="url"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
      placeholder="coller le lien de la conversation…"
      className="w-full rounded-md border border-slate-200 px-2 py-1 text-sm outline-none placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
    />
  );
}

function AddPlayer({ matchId, onClose }: { matchId: string; onClose: () => void }) {
  const [pending, start] = useTransition();
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-8">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white pop-shadow fade-up">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3.5">
          <h3 className="text-[15px] font-semibold text-slate-900">Ajouter un joueur</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <form id="add-player" action={(fd) => start(async () => { await createPlayer(matchId, fd); onClose(); })} className="space-y-3 px-5 py-4">
          <div className="grid grid-cols-3 gap-3">
            <Field label="Nom *"><input name="name" required className={inputCls} /></Field>
            <Field label="Numéro"><input name="jersey" className={inputCls} /></Field>
            <Field label="Équipe"><input name="team" className={inputCls} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Instagram"><input name="insta" className={inputCls} /></Field>
            <Field label="Nb photos"><input name="nbPhotos" type="number" className={inputCls} /></Field>
          </div>
          <Field label="Notes"><textarea name="notes" rows={2} className={inputCls} /></Field>
          <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={onClose}>Annuler</Btn><Btn type="submit" form="add-player" disabled={pending}>Ajouter</Btn></div>
        </form>
      </div>
    </div>
  );
}
