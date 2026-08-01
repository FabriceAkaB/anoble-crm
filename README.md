# Anoble CRM

CRM opérationnel pour la photographie sportive **Anoble**. Remplace le fichier Excel par un
tableau de bord dynamique : matchs, joueurs, commandes, culling, relances, livraisons,
upsells et calendrier de contenu.

> Objectif : ouvrir le CRM et savoir en 10 secondes **où l'argent est bloqué aujourd'hui**.

Inspiré de la vitesse de **Linear**, du modèle relationnel de **Notion** (Match → Joueur → Commande)
et du pipeline de vente de **HubSpot**.

---

## 🚀 Démarrer

```bash
cd "Anoble CRM"
npm install          # déjà fait
npm run setup        # génère le client Prisma + crée la DB + importe tes vrais matchs (1re fois)
npm run dev          # lance l'app
```

Puis ouvre **http://localhost:3000**.

Au quotidien, juste :

```bash
npm run dev
```

### Scripts utiles
| Commande | Effet |
|----------|-------|
| `npm run dev` | Lance le CRM (port 3000) |
| `npm run db:seed` | Recharge les données de démo (depuis l'Excel) |
| `npm run db:reset` | ⚠️ Vide la base et recharge la démo |
| `npm run build && npm start` | Version production |

Les données vivent dans `prisma/dev.db` (SQLite, fichier local). Sauvegarde-le pour garder tes données.

---

## 🧭 Modules

- **Vue d'ensemble (dashboard)** — KPIs avec mini-graphiques (revenus, commandes, potentiel,
  conversion, livraisons), panneau « À faire aujourd'hui » (relances / commandes à traiter /
  livraisons), prochains matchs, résumé du jour, et aperçu du pipeline des matchs en cours.
- **Matchs** — Liste filtrable + **fiche match** : en-tête avec Modifier/Partager/Actions,
  6 cartes KPI (revenus + sparkline, potentiel, contactés, payés, livrés, panier moyen),
  **pipeline cliquable** (8 étapes), et tableau de joueurs riche (#, photos, Instagram, statut,
  commande, paiement, livraison, **prochaine action**) avec pagination.
- **Fiche joueur (panneau latéral)** — onglets Résumé / Activité, infos parent éditables,
  commande actuelle, timeline d'activité, et actions rapides (encaisser, livrer, repost, message IG).
- **Joueurs** — Recherche globale par nom, numéro, équipe, Instagram ; statut de vente par joueur.
- **Commandes** — Ouvre par défaut sur **À livrer** (l'onglet principal). Colonnes **Payé le** et
  **À livrer le** (date en rouge si en retard), badge PAYÉ / NON PAYÉ, bouton livrer rapide, photos des clients.
- **Relances** — Centre de suivi : à relancer, IG à trouver, previews à envoyer, payés à livrer,
  témoignages à demander — chaque ligne propose l'action suivante en 1 clic.
- **Culling** — Avancement du tri par match (clustering → cull → packs → révision).
- **Contenu** — To-do de contenu : ajoute quoi poster, un **type** (libre / personnalisé), **lie un
  joueur**, une date optionnelle, et une **note** (lien musique 🎵, où est le dossier 📁). Sections
  À faire / Posté, coche pour marquer posté.
- **Fiche joueur (`/players/[id]`)** — Cliquer un joueur **partout** (Joueurs, Commandes, Relances,
  Dashboard) ouvre sa fiche : **grande photo**, ajout de **note** facile, infos éditables (IG, email,
  parent, tél…), sa commande (prix + dates), activité, lien vers le match.
- **Affiches** — Générateur de prompt d'affiche premium pour ChatGPT (image). Tu remplis nom, numéro,
  club et (optionnel) une victoire/trophée → le prompt complet se génère, prêt à copier-coller avec les
  photos du joueur. Rien ajouté si match normal.
- **Paramètres** — Délai de livraison par défaut.
- **Analytics** — Revenu par match, meilleurs taux de conversion, distribution des prix, perf par équipe.

> **Volontairement laissé de côté** (pas utile pour l'instant) : page « Clients » (redondante avec
> Joueurs), page « Paramètres » (rien à configurer encore), galerie photos / profil public,
> et messagerie DM intégrée. Le design suit les maquettes (Linear + Notion + HubSpot + Stripe),
> en thème clair.

## 📸 Photos de joueurs (planche-contact → pfp)

Sur une fiche match : **Importer photos**. Donne l'image de deux façons :
- **Choisir un fichier** (l'export de ton outil de culling), ou
- **Coller une image** du presse-papier (bouton, ou directement **Cmd+V** dans la fenêtre).

Puis l'app **découpe automatiquement chaque carré** (pas de reconnaissance faciale) :
1. **détecte les cases** (les gouttières entre vignettes) — gère les rangées multiples et la dernière
   rangée incomplète ; curseur « Sensibilité » pour ajuster, mode Manuel (cols/rangées) en repli ;
2. **détecte et retire la bande d'étiquette** (le bandeau sombre « nom + nb photos » en bas de chaque
   vignette) pour que le carré tombe pile sur le visage ; curseurs « Recadrer l'étiquette » et
   « Zoom du visage » pour peaufiner en direct ;
3. tu assignes les têtes : **l'étiquette imprimée** (« rou 1 ») s'affiche sous chaque visage — tu
   tapes le nom/numéro dans le champ de recherche (Entrée pour valider, le **focus avance tout seul**
   à la tête suivante). « **Remplir dans l'ordre** » pré-remplit dans l'ordre naturel (équipe + numéro).
   Puis **Appliquer** → chaque tête devient la photo de profil du joueur.

Les têtes vides (cases en fin de grille) sont ignorées automatiquement. **La planche-contact d'origine
est stockée sur le match** : une carte « Planche-contact » apparaît sur la fiche avec **Copier l'image**
(presse-papier), Télécharger et Retirer.

## 📱 Accès sur téléphone (sans déploiement)

L'app tourne en local sur ton Mac. Pour l'utiliser sur ton téléphone **sans la déployer** :
1. Lance `npm run dev` — la console affiche une URL **Network** (ex. `http://192.168.2.11:3000`).
2. Sur ton téléphone (même Wi-Fi), ouvre cette URL.
3. **Ajouter à l'écran d'accueil** → l'app s'installe en PWA (plein écran, icône Anoble).

Le Mac doit être allumé et sur le même Wi-Fi. Pour y accéder **de partout** sans déployer : un tunnel
temporaire (`cloudflared tunnel --url http://localhost:3000`). Déploiement cloud réel = plus tard
(nécessite de migrer la base SQLite vers une base hébergée type Turso/Postgres).

## ⚙️ Paramètres & dates de commande

- **Paramètres → Délai de livraison par défaut** : quand tu encaisses, la date de livraison est fixée à
  *aujourd'hui + ce délai* (défaut : 2 jours = après-demain). Réglable (presets Demain / Après-demain /
  Dans 3 jours / 1 semaine, ou un nombre de jours custom) avec aperçu de la date.
- Dans le panneau joueur → **Commande actuelle**, tu peux modifier librement la **date de paiement**
  et la **date de livraison** de chaque commande (en plus du prix négocié).

## 📥 Importer les joueurs depuis un CSV

À la **création d'un match** (bouton « Importer les joueurs (CSV) »), ou sur un match existant
(**Importer CSV** dans la barre des joueurs). Format attendu (séparateur `;` ou `,`) :

```
Equipe;joueur;Nb photos
rou;rou 1;159
trid;tridu19 1;328
```

- La ligne de total « MATCH … » est **ignorée** automatiquement (et sert à pré-remplir le total photos).
- Les **deux équipes** du CSV sont détectées → les joueurs sont **groupés par équipe** dans le match.
- Le **numéro** est déduit du nom (ex. « rou 1 » → #1) et le **nb de photos** importé (→ prix suggéré).
- Les joueurs arrivent en « Prospect » avec **Instagram à trouver** (ils apparaissent dans les relances).

## 🧩 Roster & prospects Instagram (bas de chaque match)

Tout en bas de la fiche match :

- **Prospects Instagram** — colle des @ de gens que tu suis et penses être dans l'équipe (séparés par
  virgule / espace / retour de ligne). Ils sont gardés à part (n'affectent pas le revenu potentiel).
  Quand la personne **accepte ta demande**, clique « A accepté » → elle bascule en *Contacté* et entre
  dans tes **relances**.
- **Roster (Spordle)** — un champ pour le **lien Spordle** des deux équipes, et un bouton
  « Coller une liste de noms » : colle le roster Spordle (n'importe quel format — initiale / nom / numéro,
  ou nom + numéro sur la même ligne). Les noms sont mis en forme (Title Case), le numéro extrait, et les
  joueurs créés sous l'équipe choisie (avec *Instagram à trouver*).

## 🟢 Clôturer la vente d'un match

Fiche match → **Actions → Clôturer la vente**. Le match passe en « Terminé » :
- ses joueurs non payés **sortent des relances** (dashboard + page Relances + badge) ;
- son **potentiel passe à 0** (plus d'argent « sur la table » comptabilisé) ;
- l'argent déjà encaissé reste compté.
**Actions → Rouvrir la vente** annule l'opération.

Supprimer un match : **Actions → Supprimer le match** (fiche), ou le bouton 🗑 au survol d'une ligne
dans la liste des matchs.

**Sélection multiple & actions groupées** : sur la liste des matchs, coche plusieurs matchs (ou la
case d'en-tête pour tout sélectionner). Une barre apparaît : **Changer le statut**, **Clôturer la
vente**, **Supprimer** — appliqués à tous les matchs cochés d'un coup.

La liste des matchs s'ouvre par défaut sur le filtre **Ventes actives**.

## ⚡ Raccourcis sur la fiche match

- **Joueurs groupés par équipe** (ex. ndg / pi) avec sous-total payé par équipe.
- **Instagram en 1 clic** : si vide, bouton « Coller » → colle le @ depuis ton presse-papier.
- **Prix négocié éditable** dans le panneau joueur (Commande actuelle → champ Prix).
- **Flèche retour ↩** à côté de « Prochaine action » : recule le joueur d'une étape (annule).
- **Encaisser → confetti 🎉** + un message « tu es rendu à X $ pour ce match ».

## 💡 Logique métier intégrée

- **Prix suggéré automatique** selon le nb de photos + bonus équipes premium (`src/lib/pricing.ts`,
  basé sur `strategy/charte-prix.md`). Le bouton « $XX » sur un joueur encaisse au prix suggéré en 1 clic.
- **Potentiel vs encaissé** par match = pour voir l'argent laissé sur la table.
- Les listes d'actions du dashboard sont **dérivées en temps réel** (jamais périmées).

## 🔧 Pipelines (modifiables dans `src/lib/constants.ts`)

- **Match** : Planifié → Photographié → Importé → Culling → Previews prêtes → Ventes actives → Livraison → Terminé
- **Joueur** : Prospect → IG introuvable → Contacté → Preview envoyée → Intéressé → Payé → Livré → Repost obtenu / Perdu
- **Commande** : Non payé → Payé → Choix du pack → Retouche → Export → Uploadé → Livré

Ajouter un statut = ajouter une ligne dans le tableau correspondant.

---

## 🧱 Stack

Next.js 15 (App Router) · TypeScript · Tailwind v4 · Prisma + SQLite · lucide-react.

Données importées depuis `/Users/.../Documents/2026 match suivi.xlsx` (21 matchs réels, 715 joueurs).

## 🗺️ Prochaines étapes (V2)
Upsells détaillés · stats par joueur cumulées · portail client · DM semi-automatisés · dashboard freelance.
