"use client";

import { useState, useTransition, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar, Pill } from "./ui";
import { PlayerStatusSelect } from "./selects";
import { fmtMoney } from "@/lib/pricing";
import {
  updatePlayer, updateOrder, setOrderPaid, convertPlayer, deletePlayer, setPlayerInsta,
  createPost, setPostStatus, deletePost,
} from "@/lib/actions";
import { POST_TYPES, TONE_PILL, type Tone } from "@/lib/constants";

// (anciennement dans ContentTodo, supprimé avec la page Contenu)
function toneForType(type: string): Tone {
  const t = type.toLowerCase();
  const m = POST_TYPES.find((s) => s.value === type || s.label.toLowerCase() === t);
  return m ? m.tone : "gray";
}
function typeLabel(type: string): string {
  return POST_TYPES.find((s) => s.value === type)?.label ?? type;
}
import {
  ArrowLeft, AtSign, Mail, Pencil, ClipboardPaste, Star, Trophy, DollarSign, Truck, Check,
  Heart, MessageSquare, Trash2, Camera, ExternalLink, StickyNote, Film, Plus,
} from "lucide-react";

export type PlayerPost = { id: string; title: string; type: string; date: string | null; status: string };

export type ProfileOrder = {
  id: string; package: string | null; price: number; discount: number; upsells: number;
  paid: boolean; paidAt: string | null; deliveryStatus: string; deadline: string | null;
  finalLink: string | null; repostCollected: boolean;
};
export type ProfilePlayer = {
  id: string; name: string; jersey: string | null; team: string | null; insta: string | null;
  igStatus: string; nbPhotos: number | null; status: string; photo: string | null;
  parentName: string | null; parentPhone: string | null; parentEmail: string | null;
  notes: string | null; dmLink: string | null; isInfluencer: boolean; suggested: number;
  matchId: string; matchName: string; orders: ProfileOrder[];
};

function dateInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function PlayerProfile({ player, posts }: { player: ProfilePlayer; posts: PlayerPost[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const order = player.orders[0];
  const net = order ? order.price - order.discount + order.upsells : 0;

  const save = (data: Record<string, unknown>) => start(() => updatePlayer(player.id, data) as never);

  function pasteInsta() {
    const fb = () => { const v = prompt("Coller le @ Instagram :"); if (v) start(() => setPlayerInsta(player.id, v) as never); };
    if (navigator.clipboard?.readText) navigator.clipboard.readText().then((t) => t?.trim() ? start(() => setPlayerInsta(player.id, t) as never) : fb()).catch(fb);
    else fb();
  }

  // activity
  const activity: { color: string; label: string; sub?: string }[] = [{ color: "bg-slate-300", label: "Joueur importé", sub: player.matchName }];
  if (["Preview Sent", "Interested", "Paid", "Delivered", "Repost Collected"].includes(player.status)) activity.push({ color: "bg-sky-400", label: "Aperçu envoyé" });
  if (["Interested", "Paid", "Delivered", "Repost Collected"].includes(player.status)) activity.push({ color: "bg-amber-400", label: "Joueur intéressé" });
  if (order?.paid) activity.push({ color: "bg-emerald-500", label: `Paiement reçu (${fmtMoney(net)})`, sub: order.paidAt ? new Date(order.paidAt).toLocaleDateString("fr-CA", { day: "numeric", month: "long" }) : undefined });
  if (order?.deliveryStatus === "Delivered") activity.push({ color: "bg-teal-500", label: "Photos livrées" });
  if (player.status === "Repost Collected") activity.push({ color: "bg-pink-500", label: "Témoignage / repost obtenu" });

  return (
    <div>
      <div className="border-b border-[var(--line)] px-6 py-4">
        <button onClick={() => router.back()} className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-slate-600"><ArrowLeft size={15} /> Retour</button>
      </div>

      <div className="mx-auto max-w-[1100px] p-6">
        {/* Header with big pfp */}
        <div className="card soft-shadow flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <Avatar name={player.name} photo={player.photo} size={104} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
              {player.name}{player.jersey && <span className="text-slate-400">#{player.jersey}</span>}
              {player.isInfluencer && <Star size={18} className="text-amber-400" fill="currentColor" />}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
              {player.team && <span>{player.team}</span>}
              {player.nbPhotos != null && <span className="flex items-center gap-1"><Camera size={13} />{player.nbPhotos} photos</span>}
              <Link href={`/matches/${player.matchId}`} className="flex items-center gap-1 text-brand-600 hover:underline"><Trophy size={13} />{player.matchName}</Link>
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Pill tone="gray">{player.status}</Pill>
              <PlayerStatusSelect id={player.id} value={player.status} />
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            {/* Notes — easy add */}
            <div className="card soft-shadow p-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-500"><StickyNote size={14} className="text-amber-500" /> Note</h3>
              <NotesField value={player.notes} onSave={(v) => save({ notes: v })} />
            </div>

            {/* Informations */}
            <div className="card soft-shadow p-4">
              <h3 className="mb-3 text-[13px] font-bold uppercase tracking-wider text-slate-500">Informations</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-0.5 text-[11px] font-medium text-slate-400">Instagram</p>
                  {player.insta
                    ? <a href={`https://instagram.com/${player.insta}`} target="_blank" className="flex items-center gap-1 truncate text-sm text-brand-600 hover:underline"><AtSign size={12} className="shrink-0" />{player.insta}</a>
                    : <button onClick={pasteInsta} className="flex items-center gap-1 text-sm text-brand-600 hover:underline"><ClipboardPaste size={13} /> Coller</button>}
                </div>
                <div>
                  <p className="mb-0.5 text-[11px] font-medium text-slate-400">Email</p>
                  <EmailField value={player.parentEmail} onSave={(v) => save({ parentEmail: v })} />
                </div>
                <div>
                  <p className="mb-0.5 text-[11px] font-medium text-slate-400">Conversation IG</p>
                  <DmLinkField value={player.dmLink} onSave={(v) => save({ dmLink: v })} />
                </div>
                <InlineText label="Parent" value={player.parentName} placeholder="nom du parent…" onSave={(v) => save({ parentName: v })} />
                <InlineText label="Téléphone" value={player.parentPhone} placeholder="téléphone…" onSave={(v) => save({ parentPhone: v })} href={(v) => `tel:${v}`} />
                <InlineText label="Équipe" value={player.team} placeholder="équipe…" onSave={(v) => save({ team: v })} />
                <InlineText label="Numéro" value={player.jersey} placeholder="#…" onSave={(v) => save({ jersey: v })} />
              </div>
            </div>

            {/* Activité */}
            <div className="card soft-shadow p-4">
              <h3 className="mb-3 text-[13px] font-bold uppercase tracking-wider text-slate-500">Activité</h3>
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
            </div>

            {/* Contenu lié */}
            <PlayerContentWidget playerId={player.id} playerName={player.name} initialPosts={posts} />
          </div>

          {/* Side: order + actions */}
          <div className="space-y-4">
            <div className="card soft-shadow p-4">
              <h3 className="mb-2 text-[13px] font-bold uppercase tracking-wider text-slate-500">Commande</h3>
              {order ? (
                <dl className="space-y-2 text-sm">
                  <Row label="Pack" value={order.package ?? "—"} />
                  <div className="flex items-center justify-between"><dt className="text-slate-400">Prix</dt>
                    <dd className="flex items-center gap-1"><input type="number" defaultValue={order.price} onBlur={(e) => { const v = Number(e.target.value); if (v !== order.price) start(() => updateOrder(order.id, { price: v }) as never); }} className="w-20 rounded-md border border-slate-200 px-2 py-1 text-right text-sm outline-none focus:border-brand-400" /><span className="text-slate-400">$</span></dd>
                  </div>
                  <div className="flex items-center justify-between"><dt className="text-slate-400">Payé le</dt>
                    <dd><input type="date" defaultValue={dateInput(order.paidAt)} onChange={(e) => start(() => updateOrder(order.id, { paidAt: e.target.value ? new Date(e.target.value + "T12:00:00") : null }) as never)} className="rounded-md border border-slate-200 px-2 py-1 text-sm outline-none focus:border-brand-400" /></dd>
                  </div>
                  <div className="flex items-center justify-between"><dt className="text-slate-400">À livrer le</dt>
                    <dd><input type="date" defaultValue={dateInput(order.deadline)} onChange={(e) => start(() => updateOrder(order.id, { deadline: e.target.value ? new Date(e.target.value + "T12:00:00") : null }) as never)} className="rounded-md border border-slate-200 px-2 py-1 text-sm outline-none focus:border-brand-400" /></dd>
                  </div>
                  <Row label="Livraison" value={order.deliveryStatus === "Delivered" ? "✅ Livré" : "En préparation"} />
                  {order.finalLink && <div className="flex justify-between"><dt className="text-slate-400">Lien</dt><dd><a href={order.finalLink} target="_blank" className="text-brand-600 hover:underline">Voir les photos</a></dd></div>}
                </dl>
              ) : <p className="text-xs text-slate-400">Aucune commande. « Encaisser » applique {fmtMoney(player.suggested)}.</p>}

              <div className="mt-3 grid grid-cols-1 gap-2">
                {!order?.paid && <Btn onClick={() => start(() => convertPlayer(player.id) as never)} disabled={pending}><DollarSign size={15} /> Encaisser {fmtMoney(player.suggested)}</Btn>}
                {order && !order.paid && <Btn ghost onClick={() => start(() => setOrderPaid(order.id, true) as never)}><Check size={15} /> Marquer payé</Btn>}
                {order?.paid && order.deliveryStatus !== "Delivered" && <Btn onClick={() => start(() => updateOrder(order.id, { deliveryStatus: "Delivered", status: "Delivered" }) as never)} disabled={pending}><Truck size={15} /> Marquer livré</Btn>}
                {(player.dmLink || player.insta) && <a href={player.dmLink || `https://instagram.com/${player.insta}`} target="_blank"><Btn ghost full><MessageSquare size={15} /> Message IG</Btn></a>}
              </div>
            </div>

            <Link href={`/matches/${player.matchId}`} className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"><Trophy size={15} /> Voir le match <ExternalLink size={13} /></Link>

            <button onClick={() => { if (confirm("Supprimer ce joueur ?")) start(() => { deletePlayer(player.id); router.push(`/matches/${player.matchId}`); }); }}
              className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-rose-500 hover:text-rose-600"><Trash2 size={14} /> Supprimer le joueur</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><dt className="shrink-0 text-slate-400">{label}</dt><dd className="truncate text-right text-slate-700">{value}</dd></div>;
}

function Btn({ children, onClick, disabled, ghost, full }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; ghost?: boolean; full?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:opacity-50 ${full ? "w-full" : ""} ${ghost ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50" : "bg-brand-600 text-white hover:bg-brand-700"}`}>
      {children}
    </button>
  );
}

function NotesField({ value, onSave }: { value: string | null; onSave: (v: string | null) => void }) {
  const [v, setV] = useState(value ?? "");
  useEffect(() => setV(value ?? ""), [value]);
  return (
    <textarea value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v !== (value ?? "")) onSave(v.trim() || null); }} rows={3}
      placeholder="Ajoute une note… (lien musique 🎵, où est le dossier 📁, rappel…)"
      className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
  );
}

function EmailField({ value, onSave }: { value: string | null; onSave: (v: string | null) => void }) {
  const [editing, setEditing] = useState(!value);
  const [v, setV] = useState(value ?? "");
  useEffect(() => { setV(value ?? ""); setEditing(!value); }, [value]);
  if (!editing && value) {
    return (
      <div className="flex items-center gap-1">
        <a href={`mailto:${value}`} className="flex min-w-0 items-center gap-1 truncate text-sm text-brand-600 hover:underline"><Mail size={12} className="shrink-0" /><span className="truncate">{value}</span></a>
        <button onClick={() => setEditing(true)} className="shrink-0 text-slate-300 hover:text-slate-600"><Pencil size={11} /></button>
      </div>
    );
  }
  return <input type="email" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { const nv = v.trim() || null; if (nv !== (value ?? null)) onSave(nv); setEditing(!nv); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} placeholder="ajouter un email…" className="w-full rounded-md border border-slate-200 px-2 py-1 text-sm outline-none placeholder:text-slate-400 focus:border-brand-400" />;
}

function DmLinkField({ value, onSave }: { value: string | null; onSave: (v: string | null) => void }) {
  const [editing, setEditing] = useState(!value);
  const [v, setV] = useState(value ?? "");
  useEffect(() => { setV(value ?? ""); setEditing(!value); }, [value]);
  if (!editing && value) {
    return (
      <div className="flex items-center gap-1">
        <a href={value} target="_blank" className="flex min-w-0 items-center gap-1 truncate text-sm text-brand-600 hover:underline"><MessageSquare size={12} className="shrink-0" /><span className="truncate">Conversation</span></a>
        <button onClick={() => setEditing(true)} className="shrink-0 text-slate-300 hover:text-slate-600"><Pencil size={11} /></button>
      </div>
    );
  }
  return <input type="url" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { const nv = v.trim() || null; if (nv !== (value ?? null)) onSave(nv); setEditing(!nv); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} placeholder="coller le lien de la conversation…" className="w-full rounded-md border border-slate-200 px-2 py-1 text-sm outline-none placeholder:text-slate-400 focus:border-brand-400" />;
}

function PlayerContentWidget({ playerId, playerName, initialPosts }: { playerId: string; playerName: string; initialPosts: PlayerPost[] }) {
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [type, setType] = useState("Story");
  const [date, setDate] = useState("");

  function add() {
    if (!title.trim()) return;
    start(async () => {
      await createPost({ title: title.trim(), type: type.trim() || "Story", date: date || null, notes: null, playerId });
      setTitle(""); setDate("");
    });
  }

  return (
    <div className="card soft-shadow p-4">
      <h3 className="mb-3 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-500">
        <Film size={14} className="text-brand-400" /> Contenu lié
      </h3>

      {/* Quick-add */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          placeholder={`Story de ${playerName.split(" ")[0]}…`}
          className="min-w-[120px] flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100" />
        <input value={type} onChange={(e) => setType(e.target.value)} list="pc-types"
          className="w-24 rounded-lg border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-400" />
        <datalist id="pc-types">{POST_TYPES.map((t) => <option key={t.value} value={t.label} />)}</datalist>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="w-36 rounded-lg border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-400" />
        <button onClick={add} disabled={pending || !title.trim()}
          className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-40">
          <Plus size={14} /> Ajouter
        </button>
      </div>

      {/* List */}
      {initialPosts.length === 0
        ? <p className="text-xs text-slate-400">Aucun contenu lié — ajoute-en un ci-dessus.</p>
        : (
          <div className="divide-y divide-[var(--line)]">
            {initialPosts.map((p) => {
              const posted = p.status === "Posted";
              const tone = toneForType(p.type);
              return (
                <div key={p.id} className="flex items-center gap-2 py-1.5">
                  <button onClick={() => start(() => setPostStatus(p.id, posted ? "Planned" : "Posted") as never)} disabled={pending}
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${posted ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 hover:border-brand-400"}`}>
                    {posted && <Check size={10} />}
                  </button>
                  <span className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium ring-1 ring-inset ${TONE_PILL[tone]}`}>{typeLabel(p.type)}</span>
                  <span className={`min-w-0 flex-1 truncate text-sm ${posted ? "text-slate-400 line-through" : "text-slate-700"}`}>{p.title}</span>
                  {p.date && (
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {new Date(p.date).toLocaleDateString("fr-CA", { day: "numeric", month: "short" })}
                    </span>
                  )}
                  <button onClick={() => start(() => deletePost(p.id) as never)} disabled={pending}
                    className="shrink-0 text-slate-300 hover:text-rose-500 transition"><Trash2 size={13} /></button>
                </div>
              );
            })}
          </div>
        )
      }

      <Link href="/calendar" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
        Voir tout le contenu <ExternalLink size={11} />
      </Link>
    </div>
  );
}

function InlineText({ label, value, placeholder, onSave, href }: { label: string; value: string | null; placeholder: string; onSave: (v: string | null) => void; href?: (v: string) => string }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(value ?? "");
  useEffect(() => setV(value ?? ""), [value]);
  return (
    <div>
      <p className="mb-0.5 text-[11px] font-medium text-slate-400">{label}</p>
      {editing ? (
        <input autoFocus value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { const nv = v.trim() || null; if (nv !== (value ?? null)) onSave(nv); setEditing(false); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} placeholder={placeholder} className="w-full rounded-md border border-slate-200 px-2 py-1 text-sm outline-none focus:border-brand-400" />
      ) : value ? (
        <span className="group flex items-center gap-1 text-sm text-slate-700">
          {href ? <a href={href(value)} className="text-brand-600 hover:underline">{value}</a> : value}
          <button onClick={() => setEditing(true)} className="text-slate-300 opacity-0 transition hover:text-slate-600 group-hover:opacity-100"><Pencil size={11} /></button>
        </span>
      ) : (
        <button onClick={() => setEditing(true)} className="text-sm text-slate-400 hover:text-brand-600">+ {placeholder}</button>
      )}
    </div>
  );
}
