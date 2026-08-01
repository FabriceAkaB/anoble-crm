// Raccourcis de messages — constantes partagées (client-safe).
// La même logique de remplissage existe côté extension (content.js) : garder en phase.

export const TEMPLATE_CATEGORIES = [
  { value: "accroche", label: "Accroche" },
  { value: "offre", label: "Offre" },
  { value: "paiement", label: "Paiement" },
  { value: "livraison", label: "Livraison" },
  { value: "relance", label: "Relance" },
  { value: "objection", label: "Objection prix" },
  { value: "english", label: "English" },
  { value: "autre", label: "Autre" },
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]["value"];

export function categoryLabel(value: string): string {
  return TEMPLATE_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

// Variables remplies par l'extension depuis la fiche joueur du CRM.
export const TEMPLATE_VARS = [
  { key: "{prenom}", hint: "prénom du joueur" },
  { key: "{nom}", hint: "nom de famille" },
  { key: "{nom_complet}", hint: "nom complet" },
  { key: "{numero}", hint: "numéro de maillot" },
  { key: "{nb_photos}", hint: "nombre de photos" },
  { key: "{prix}", hint: "prix suggéré / commande" },
  { key: "{prix_barre}", hint: "prix + 4$ (ancrage avant rabais tag)" },
] as const;

export type TemplateValues = {
  prenom?: string; nom?: string; nomComplet?: string; numero?: string;
  nbPhotos?: number | null; prix?: number | null;
};

// Remplit les variables connues ; laisse {var} tel quel si la valeur manque
// (visible → l'utilisateur voit ce qui reste à compléter).
export function fillMessageTemplate(body: string, v: TemplateValues): string {
  const rep = (tpl: string, key: string, val: string | undefined | null) =>
    val == null || val === "" ? tpl : tpl.replaceAll(key, String(val));
  let out = body;
  out = rep(out, "{prenom}", v.prenom);
  out = rep(out, "{nom_complet}", v.nomComplet);
  out = rep(out, "{nom}", v.nom);
  out = rep(out, "{numero}", v.numero);
  out = rep(out, "{nb_photos}", v.nbPhotos != null ? String(v.nbPhotos) : null);
  out = rep(out, "{prix}", v.prix != null ? String(v.prix) : null);
  out = rep(out, "{prix_barre}", v.prix != null ? String(v.prix + 4) : null);
  return out;
}
