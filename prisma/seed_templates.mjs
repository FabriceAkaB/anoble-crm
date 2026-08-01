// Seed des raccourcis de messages — dérivés de l'analyse des vrais DMs Instagram
// (export du 2026-07-09, 542 conversations). Ne fait rien si la table n'est pas vide.
// Run: node prisma/seed_templates.mjs
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const T = [
  // ---------- accroche ----------
  {
    title: "Avant-match — liste prioritaire", category: "accroche",
    body: `salut frérot
Je shoot votre match ce soir
Je prends déjà les joueurs intéressés avant le game pour prioriser les meilleurs shots.
Si t'es chaud je te mets sur ma liste?`,
  },
  {
    title: "Après-match — tu veux tes photos ?", category: "accroche",
    body: `tu veux tes photos du match de samedi?`,
  },
  {
    title: "Teaser — tu te vois ?", category: "accroche",
    body: `Tu te vois?`,
  },
  // ---------- offre ----------
  {
    title: "Intro avant l'offre", category: "offre",
    body: `voici l'offre que j'ai pour toi`,
  },
  {
    title: "Offre pack complet", category: "offre",
    body: `J'ai analysé tes photos du match:
AU MOINS {nb_photos} photos avec ton visage détecté
Y'en a sûrement +
Toutes retouchées haute qualité
j'ai aussi ajouté un bonus également qui est une vidéo avec toutes tes photos

Pack complet: {prix_barre}$
{prix}$ si tu tags @anoble quand tu les utilises

Paiement Interac: anobleagency@gmail.com
Livraison finale: maximum après-demain avant 23h

tu peux aussi prendre l'option express pour 10$ de plus et tu reçois tout demain avant 23h

c'est bon pour toi?`,
  },
  {
    title: "Photos pas encore prêtes", category: "offre",
    body: `ouais bien sûr les photos vont être prêtes lundi normalement, je vais te dire l'offre que j'ai pour toi quand ça va être prêt`,
  },
  {
    title: "Aperçu non retouché", category: "offre",
    body: `Elles sont pas retouchées encore mais tu vois le principe`,
  },
  // ---------- paiement ----------
  {
    title: "Envoi Interac", category: "paiement",
    body: `tu peux envoyer l'argent sur ce mail:
anobleagency@gmail.com`,
  },
  {
    title: "Demande de mail", category: "paiement",
    body: `et donne moi ton mail pour que je puisse t'envoyer le pack`,
  },
  {
    title: "Paiement reçu ✓", category: "paiement",
    body: `Parfait j'ai reçu 🙏 je t'envoie ça demain avant 23h`,
  },
  // ---------- livraison ----------
  {
    title: "Livraison + tag @anoble.pro", category: "livraison",
    body: `je t'ai envoyé le tout
N'oublie pas de me taguer @anoble.pro si tu utilises les photos 🙏
Et si tu veux les poster, pense bien à télécharger les images – ne fais pas juste une capture d'écran, sinon la qualité sera vraiment moins bonne 📸💡`,
  },
  {
    title: "Autorisation de poster", category: "livraison",
    body: `tu m'autorises à poster ta vidéo?`,
  },
  // ---------- relance ----------
  {
    title: "Relance courte", category: "relance",
    body: `finalement?`,
  },
  {
    title: "Relance — t'en penses quoi ?", category: "relance",
    body: `T'en penses quoi?`,
  },
  {
    title: "Relance — c'est bon pour toi ?", category: "relance",
    body: `c'est bon pour toi?`,
  },
  // ---------- objection ----------
  {
    title: "Prix — paiement en 2 fois", category: "objection",
    body: `je peux pas baisser le prix, mais si c'est vraiment chaud tu peux payer en 2 fois: tu payes une partie maintenant et le reste dans 1-2 semaines`,
  },
  {
    title: "Prix — rabais contre contreparties", category: "objection",
    body: `je peux te faire un petit prix mais à 3 conditions:
tu payes maintenant + tu me donnes le insta de 3-4 de tes coéquipiers + tu me tag quand tu postes`,
  },
  {
    title: "Prix — valeur du bonus", category: "objection",
    body: `je peux pas baisser le prix frérot, en plus t'as le bonus complètement gratuit qui vaut plus que 15$ à lui seul`,
  },
  {
    title: "Deal d'équipe", category: "objection",
    body: `si vous êtes plusieurs dans l'équipe à vouloir vos photos je peux faire un prix de groupe — genre 25$ chacun au lieu de {prix}$ si vous êtes 10+`,
  },
  // ---------- english ----------
  {
    title: "Offer (EN)", category: "english",
    body: `I analyzed the photos from the match and found at least {nb_photos} photos of you (possibly more).
• All photos are professionally edited in high quality.
• A video compilation featuring all of your photos is included for free.

Full package: \${prix_barre}
\${prix} if you tag @anoble.pro whenever you post or use the photos.

Interac payment: anobleagency@gmail.com
Standard delivery: the day after tomorrow before 11:00 PM.
Express delivery (+$10): tomorrow before 11:00 PM.

Does that work for you?`,
  },
  {
    title: "Delivery (EN)", category: "english",
    body: `I sent you everything.
Don't forget to tag @anoble.pro if you use the photos 🙏
And if you want to post them, make sure to download the images instead of taking screenshots — otherwise the quality will be much lower 📸💡`,
  },
];

const existing = await prisma.messageTemplate.count();
if (existing > 0) {
  console.log(`table non vide (${existing} raccourcis) — seed ignoré`);
} else {
  let order = 0;
  for (const t of T) {
    await prisma.messageTemplate.create({ data: { ...t, sortOrder: order++ } });
  }
  console.log(`${T.length} raccourcis créés ✓`);
}
await prisma.$disconnect();
