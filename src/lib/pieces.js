// Pièces aménagées : photos composées par tools/photos.mjs. Les repères (place des produits dans l'image)
// viennent de photos.json, écrit par le même outil.
import { product, sceneImage, url } from "./data.js";
import spots from "./photos.json";

/** Duos de motifs de la grande photo du salon : [table basse, triptyque] */
export const DUOS = [["zellige", "lagon"], ["marbre-noir", "sahara"], ["marbre-vert", "jasmin"], ["marbre-carrare", "olivier"], ["noyer", "marbre-noir"], ["terrazzo", "sahara"]];
export const duoImage = ([a, b]) => ({ src: url(`assets/accueil/${a}--${b}.webp`), small: url(`assets/accueil/${a}--${b}-800.webp`), srcset: [800, 1200, 1600].map((w) => `${url(`assets/accueil/${a}--${b}${w < 1600 ? `-${w}` : ""}.webp`)} ${w}w`).join(", ") });

/** lead : produit dont le motif se change sur la photo ; items : produits visibles (spot = clé du repère) */
const PIECES = [
  { id: "salon", name: "Salon", duo: true, title: "Un salon, deux motifs", text: "La table basse Carthage et le triptyque changent de motif ensemble. Choisissez un duo : le reste du salon ne bouge pas.",
    items: [{ product: "table-basse-carthage", size: "120x65", spot: "table" }, { product: "triptyque", size: "40x100", spot: "art" }] },
  { id: "salon-mediterraneen", name: "Salon méditerranéen", lead: "table-basse-zelie", title: "Une table qui laisse passer la lumière", text: "Le plateau et les pieds de la Zelie sont en verre transparent : le tapis se voit à travers. Changez le verre, le salon ne bouge pas.",
    items: [{ product: "table-basse-zelie", size: "110x60", spot: "table", lead: true }] },
  { id: "salle-a-manger", name: "Salle à manger", lead: "table-hammamet", title: "Une table pour six", text: "Le plateau Hammamet de 180 × 90 cm est imprimé d'un bord à l'autre. Au mur, un tableau carré en motif Sahara lui répond.",
    items: [{ product: "table-hammamet", size: "180x90", spot: "table", lead: true }, { product: "tableau-carre", size: "90x90", motif: "sahara", spot: "art" }] },
  { id: "salle-de-bain", name: "Salle de bain", lead: "paroi-walk-in", title: "Une douche ouverte, à l'abri des regards", text: "La paroi walk-in protège la pièce sans porte à ouvrir. Le verre imprimé est opaque : on voit le motif, pas la douche.",
    items: [{ product: "paroi-walk-in", size: "100x200", spot: "verre", lead: true }] },
  { id: "entree", name: "Entrée", lead: "porte-battante", title: "Une porte qu'on remarque", text: "Le motif Sidi Bou Saïd reprend le dessin des portes cloutées du village. Charnières et poignée sont chromées.",
    items: [{ product: "porte-battante", size: "83x204", spot: "verre", lead: true }] },
  { id: "chambre", name: "Chambre", lead: "porte-coulissante-applique", title: "Une porte qui glisse le long du mur", text: "Suspendue à un rail noir apparent, elle ne prend pas de place en s'ouvrant : pratique à côté d'un lit.",
    items: [{ product: "porte-coulissante-applique", size: "100x215", spot: "verre", lead: true }] },
  { id: "bureau", name: "Bureau", lead: "tableau-portrait", title: "Un bureau, un seul tableau", text: "Quatre entretoises tiennent le verre à distance du mur : le motif semble flotter au-dessus du bureau.",
    items: [{ product: "tableau-portrait", size: "60x90", spot: "verre", lead: true }] },
  { id: "coin-jeu", name: "Coin jeu", lead: "jeu-echecs-medina", title: "Une partie, un thé", text: "Le plateau est imprimé comme une table ou un tableau. Les 32 pièces sont en verre, claires et fumées.",
    items: [{ product: "jeu-echecs-medina", size: "40x40", spot: "verre", lead: true }] },
];

/** Pièces dont tous les produits sont au catalogue */
export const pieces = () => PIECES.filter((p) => p.items.every((i) => product(i.product)));
export const piece = (id) => pieces().find((p) => p.id === id);
export function pieceImage(p, motif) {
  if (p.duo) return duoImage(Array.isArray(motif) ? motif : DUOS[0]);
  const x = product(p.lead);
  return sceneImage(x, motif || x.defaultMotif);
}
export const spot = (p, key) => (spots[p.duo ? "accueil" : p.lead] || {})[key] || null;

/** Cadrage d'une photo de produit : le verre reste au centre quand l'image est recadrée */
export function focus(productId) {
  const s = spots[productId], v = s && (s.verre || s.table || s.art);
  // part de l'image gardée après recadrage, en moyenne : 65 % en largeur, 75 % en hauteur
  const at = (x, keep) => `${Math.round(Math.max(0, Math.min(1, (x - keep / 2) / (1 - keep))) * 100)}%`;
  return v ? `${at(v[0], 0.65)} ${at(v[1], 0.75)}` : "50% 50%";
}

/** Motif le plus lisible en tout petit (menus) */
const VIFS = ["zellige", "lagon", "sidi-bou", "sahara", "echecs-medina"];
const motifVif = (p) => (VIFS.includes(p.defaultMotif) ? p.defaultMotif : VIFS.find((m) => p.motifs.includes(m)) || p.defaultMotif);

/** Produit et motif qui représentent un rayon (accueil, menus) */
const VITRINE = { tables: ["table-basse-medina", "zellige"], douche: ["paroi-walk-in", "lagon"], portes: ["porte-battante", "sidi-bou"], tableaux: ["tableau-paysage", "sahara"], echecs: ["jeu-echecs-medina", "echecs-medina"] };
export function vitrine(rayon, all) {
  const [id, m] = VITRINE[rayon] || [], du = all.filter((p) => p.category === rayon), p = du.find((x) => x.id === id) || du.find((x) => x.featured) || du[0];
  return p ? { p, m: p.motifs.includes(m) ? m : motifVif(p) } : null;
}
