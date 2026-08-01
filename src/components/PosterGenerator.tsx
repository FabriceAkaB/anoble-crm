"use client";

import { useState, useMemo } from "react";
import { Field, inputCls, Btn } from "./Modal";
import { Copy, Check, Sparkles, Trophy } from "lucide-react";

function buildPrompt({ name, number, club, achievement }: { name: string; number: string; club: string; achievement: string }) {
  const NAME = (name.trim() || "NOM DU JOUEUR").toUpperCase();
  const NUM = number.trim() || "00";
  const CLUB = club.trim() || "NOM DU CLUB";
  const ach = achievement.trim();
  const achLine = ach ? `\n* Mettre en avant la mention « ${ach} » avec un style badge / trophée premium` : "";

  return `Crée une affiche graphique de football premium en utilisant directement les photos du joueur que je t'ai fournies. Le rendu doit ressembler à un vrai photomontage Photoshop professionnel construit à partir des images originales du joueur, et non à une recréation complète du personnage.

IMPORTANT :

* Utilise les vraies photos uploadées comme base principale
* Découpe le joueur directement depuis les images fournies
* Garde le visage, la posture, les vêtements et les proportions fidèles aux photos originales
* Ne réinvente pas le joueur
* Ne change pas fortement les poses ou les expressions
* L'objectif est un rendu "Photoshop sports edit" réaliste et premium
* Le joueur doit rester reconnaissable immédiatement

STYLE :

* Affiche football moderne ultra premium
* Composition dynamique avec plusieurs découpes du joueur provenant des images fournies
* Effet collage sportif professionnel
* Superposition de différentes images du joueur
* Effets lumineux subtils
* Particules, fumée, textures sportives, glow léger
* Ambiance Champions League / Nike / Adidas football campaign
* Background stylisé avec textures, formes graphiques et ambiance stade

COMPOSITION :

* Mélanger plusieurs découpes du joueur à différentes tailles
* Utiliser une grande image principale comme focus
* Ajouter d'autres découpes autour pour créer de la profondeur
* Intégration fluide entre les images
* Effet de profondeur cinématique
* Composition propre et équilibrée
* Design énergique mais réaliste

COULEURS :

* Palette cohérente avec le maillot et l'ambiance football premium
* Contraste fort
* Lumières modernes
* Effets adaptés aux couleurs du joueur et de son maillot

QUALITÉ :

* Ultra détaillé
* Très propre
* Style graphiste football professionnel
* Effet Instagram elite football edit
* 4K
* Sharp
* High-end sports poster

À NE PAS METTRE :

* Le poste du joueur
* La date ou l'année
* Les autres joueurs présents sur les photos (garde uniquement le joueur ciblé)
* Ne jamais réutiliser deux fois la même photo

TEXTE :

* Ajouter le nom du joueur : ${NAME}, avec une typographie sportive moderne
* Ajouter son numéro de maillot : ${NUM}
* Nom du club : ${CLUB} — style affiche officielle de club professionnel${achLine}
* Intégration naturelle dans le design`;
}

export function PosterGenerator() {
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [club, setClub] = useState("");
  const [achievement, setAchievement] = useState("");
  const [copied, setCopied] = useState(false);

  const prompt = useMemo(() => buildPrompt({ name, number, club, achievement }), [name, number, club, achievement]);

  async function copy() {
    try { await navigator.clipboard.writeText(prompt); } catch { /* ignore */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      {/* Form */}
      <div className="card soft-shadow h-fit p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-800">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Sparkles size={16} /></span>
          Infos de l'affiche
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">Remplis les champs, copie le prompt, puis colle-le dans ChatGPT (image) avec les photos du joueur.</p>

        <div className="mt-4 space-y-3">
          <Field label="Nom du joueur *"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Eloise Cousineau" className={inputCls} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Numéro de maillot"><input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="12" className={inputCls} /></Field>
            <Field label="Club"><input value={club} onChange={(e) => setClub(e.target.value)} placeholder="Revolution FC" className={inputCls} /></Field>
          </div>
          <Field label="Victoire / trophée (optionnel)">
            <div className="relative">
              <Trophy size={14} className="absolute left-2.5 top-2.5 text-amber-400" />
              <input value={achievement} onChange={(e) => setAchievement(e.target.value)} placeholder="ex. MVP du match, Championne 2024…" className={`${inputCls} pl-8`} />
            </div>
            <p className="mt-1 text-[11px] text-slate-400">Laisse vide pour un match normal — rien ne sera ajouté.</p>
          </Field>
        </div>

        <Btn onClick={copy} className="mt-4 w-full justify-center">
          {copied ? <><Check size={16} /> Copié !</> : <><Copy size={16} /> Copier le prompt</>}
        </Btn>
      </div>

      {/* Preview */}
      <div className="card soft-shadow flex flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5">
          <h3 className="text-[13px] font-bold uppercase tracking-wider text-slate-500">Prompt généré</h3>
          <button onClick={copy} className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50">
            {copied ? <><Check size={13} className="text-emerald-600" /> Copié</> : <><Copy size={13} /> Copier</>}
          </button>
        </div>
        <textarea readOnly value={prompt} onFocus={(e) => e.currentTarget.select()}
          className="min-h-[60vh] flex-1 resize-none bg-slate-50/40 p-4 font-mono text-[12.5px] leading-relaxed text-slate-700 outline-none" />
      </div>
    </div>
  );
}
