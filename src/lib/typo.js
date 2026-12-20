// Typographie française : une espace insécable évite qu'un « ? », un « : » ou une unité passe seul à la ligne.
// Chaque remplacement garde la longueur du texte (une espace pour une espace).
const N = "\u00a0";

export const typo = (s) => s
  .replace(/ (?=[?!:;](?:[\s.,)»"'`]|$))/g, N)
  .replace(/ (?=»)/g, N)
  .replace(/« /g, `«${N}`)
  .replace(/(\d) (?=(?:cm|mm|DT|Mo)(?![a-zà-ÿ]))/g, `$1${N}`)
  .replace(/(\d) × (?=\d)/g, `$1${N}×${N}`);

/** Textes saisis dans l'administration : appliqué à toutes les chaînes d'un objet */
export function typoDeep(v) {
  if (typeof v === "string") return typo(v);
  if (Array.isArray(v)) return v.map(typoDeep);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typoDeep(x)]));
  return v;
}
