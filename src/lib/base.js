// Lecture de la version publiée dans Firestore, sans charger le SDK Firebase : le catalogue s'affiche aussi vite qu'avant.
// Une lecture par document (site/catalogue, site/settings), puis une par photo ajoutée dans l'administration.
import { configuration, disponible, emulateurs, EMULATEURS } from "./firebase-config.js";

const hote = emulateurs ? `http://${EMULATEURS.hote}:${EMULATEURS.port}` : "https://firestore.googleapis.com";
const adresse = (chemin) => `${hote}/v1/projects/${configuration.projectId}/databases/(default)/documents/${chemin}?key=${configuration.apiKey}`;

/** Champs d'un document, ou null s'il n'existe pas ; erreur si la base ne répond pas */
async function lire(chemin, delai) {
  const res = await fetch(adresse(chemin), { signal: AbortSignal.timeout(delai) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${chemin} : ${res.status}`);
  return (await res.json()).fields || null;
}

/** Version publiée d'un document (« catalogue » ou « settings »), ou null si rien n'est encore publié */
export async function versionPubliee(nom, delai = 3000) {
  if (!disponible) return null;
  const f = await lire(`site/${nom}`, delai);
  return f ? JSON.parse(f.json.stringValue) : null;
}

export const PHOTOS = "assets/uploads/";
/** Identifiant du document d'une photo : son chemin, sans barre oblique */
export const idPhoto = (chemin) => chemin.slice(PHOTOS.length).replace(/\//g, "~");
/** Photos ajoutées dans l'administration et utilisées par le catalogue */
export const photosDe = (cat) => [...new Set([...cat.products.flatMap((p) => p.photos || []), ...cat.motifs.map((m) => m.image)].filter((p) => p && p.startsWith(PHOTOS)))];

/** Photo ajoutée dans l'administration : { type, octets } */
export async function photo(chemin) {
  const f = await lire(`images/${idPhoto(chemin)}`, 20000);
  return f && { type: f.type.stringValue, octets: Uint8Array.from(atob(f.data.bytesValue), (c) => c.charCodeAt(0)) };
}
