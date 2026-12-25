// Données du site : catalogue, paramètres et inventaire des fichiers générés.
// En mode aperçu (lancé depuis l'administration), le brouillon enregistré dans ce navigateur remplace les fichiers publiés.

import { typoDeep } from "./typo.js";

// racine du site (chemin de base de Vite : / en local, /zarkech/ sur GitHub Pages)
export const ROOT = new URL(import.meta.env.BASE_URL, location.origin);
export const url = (path) => new URL(path, ROOT).href;

const DRAFT_CAT = "zk-draft-catalogue";
const DRAFT_SET = "zk-draft-settings";

let state = null;

function previewRequested() {
  const q = new URLSearchParams(location.search);
  if (q.has("apercu")) sessionStorage.setItem("zk-preview", "1");
  if (q.has("quitter-apercu")) sessionStorage.removeItem("zk-preview");
  return sessionStorage.getItem("zk-preview") === "1" && !!localStorage.getItem(DRAFT_CAT);
}

async function getJSON(path) {
  const res = await fetch(url(path), { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path} : ${res.status}`);
  return res.json();
}

export async function loadData() {
  if (state) return state;
  const preview = previewRequested();
  let catalogue, settings, assets;
  const [c, s, a] = await Promise.allSettled([getJSON("data/catalogue.json"), getJSON("data/settings.json"), getJSON("data/assets.json")]);
  catalogue = c.status === "fulfilled" ? c.value : { categories: [], motifs: [], products: [] };
  settings = s.status === "fulfilled" ? s.value : {};
  assets = a.status === "fulfilled" ? a.value : { products: {} };
  if (preview) {
    try {
      catalogue = JSON.parse(localStorage.getItem(DRAFT_CAT)) || catalogue;
      settings = JSON.parse(localStorage.getItem(DRAFT_SET)) || settings;
    } catch { /* brouillon illisible : on garde la version publiée */ }
  }
  const uploads = preview ? await loadUploads() : new Map();
  state = { catalogue: typoDeep(catalogue), settings: typoDeep(settings), assets, preview, uploads };
  return state;
}

// Fichiers ajoutés dans l'administration (photos, motifs) : gardés dans ce navigateur jusqu'à la publication
async function loadUploads() {
  const map = new Map();
  try {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open("zarkech-admin", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction("files", "readonly").objectStore("files");
    await new Promise((res) => {
      const cur = tx.openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return res();
        map.set(c.key, URL.createObjectURL(c.value));
        c.continue();
      };
      cur.onerror = () => res();
    });
  } catch { /* pas d'IndexedDB */ }
  return map;
}

/** Chemin d'un fichier du site, ou fichier en attente de publication (aperçu) */
export function assetUrl(path) {
  if (!path) return "";
  if (/^(data:|blob:|https?:)/.test(path)) return path;
  if (state && state.uploads.has(path)) return state.uploads.get(path);
  return url(path);
}

// ---------- Accès au catalogue ----------
export const data = () => state;
export const settings = () => state.settings;
export const categories = () => state.catalogue.categories;
export const category = (id) => state.catalogue.categories.find((c) => c.id === id);
export const products = () => state.catalogue.products.filter((p) => p.visible !== false);
export const product = (id) => state.catalogue.products.find((p) => p.id === id && p.visible !== false);
export const motif = (id) => state.catalogue.motifs.find((m) => m.id === id);
export const productMotifs = (p) => p.motifs.map(motif).filter(Boolean);
/** Motifs que l'on peut choisir sur le site : sans les images vendues avec un seul produit (« unique » dans le catalogue) */
export const motifsAuChoix = () => state.catalogue.motifs.filter((m) => !m.unique);
/** Vrai pour un produit vendu avec sa seule image, comme un tableau encadré : aucun motif à choisir */
export const imageUnique = (p) => p.motifs.length === 1 && !!motif(p.motifs[0])?.unique;
/** Vrai pour un produit en verre teinté et transparent : on choisit une finition du verre, pas un motif imprimé en couleurs opaques */
export const verreTeinte = (p) => p.model.type === "table-verre";
export const sizeOf = (p, id) => p.sizes.find((s) => s.id === id) || p.sizes.find((s) => s.id === p.defaultSize) || p.sizes[0];
export const currency = () => state.catalogue.currency || "DT";

export function service(key) {
  const s = state.settings.services || {};
  return s[key] && s[key].enabled ? s[key] : null;
}

export function priceOf(p, sizeId) {
  const s = sizeOf(p, sizeId);
  return s && typeof s.price === "number" && s.price > 0 ? s.price : null;
}

export function minPrice(p) {
  const prices = p.sizes.map((s) => s.price).filter((v) => typeof v === "number" && v > 0);
  return prices.length ? Math.min(...prices) : null;
}

export function formatPrice(n) {
  if (n == null) return "Prix sur demande";
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(n)} ${currency()}`;
}

export function priceLabel(p) {
  const min = minPrice(p);
  if (min == null) return "Prix sur demande";
  const all = p.sizes.every((s) => typeof s.price === "number" && s.price > 0);
  return all && new Set(p.sizes.map((s) => s.price)).size === 1 ? formatPrice(min) : `dès ${formatPrice(min)}`;
}

// ---------- Fichiers générés (images, modèles 3D) ----------
const SHOTS = ["studio", "face", "detail", "scene"];

/** Images d'un produit pour un motif ; à défaut, celles du motif par défaut */
export function imagesFor(p, motifId) {
  const inv = (state.assets.products || {})[p.id] || { images: {} };
  const has = (m) => inv.images && inv.images[m] && inv.images[m].length;
  const m = motifId;
  const photos = (p.photos || []).map((src, i) => ({ kind: "photo", src: assetUrl(src), srcset: "", alt: `${p.name}, photo ${i + 1}` }));
  if (!has(motifId)) {
    // pas encore de rendu (produit ou motif ajouté dans l'administration) : photos, puis le motif lui-même
    const mo = motif(motifId) || motif(p.defaultMotif);
    return { motif: motifId, list: [...photos, { kind: "motif", src: motifImage(mo), srcset: "" }].filter((i) => i.src), exact: true };
  }
  const base = `assets/products/${p.id}/${m}/`;
  const list = SHOTS.filter((s) => inv.images[m].includes(s)).map((s) => {
    const small = s === "scene" ? "scene-800.webp" : `${s}-600.webp`;
    const w = s === "scene" ? [800, 1600] : [600, 1200];
    return { kind: s, src: url(`${base}${s}.webp`), small: url(base + small), srcset: `${url(base + small)} ${w[0]}w, ${url(`${base}${s}.webp`)} ${w[1]}w` };
  });
  return { motif: m, list: [...list, ...photos], exact: m === motifId };
}

export function cardImage(p, motifId) {
  const set = imagesFor(p, motifId);
  const studio = set.list.find((i) => i.kind === "studio") || set.list[0];
  if (!studio) return { src: "", srcset: "", thumb: "" };
  const src = studio.small || studio.src;
  return { src, srcset: studio.srcset, thumb: studio.kind === "studio" ? src.replace("studio-600.webp", "studio-200.webp") : src }; // thumb : pastilles, menus, recherche
}

export function sceneImage(p, motifId) {
  const set = imagesFor(p, motifId);
  return set.list.find((i) => i.kind === "scene") || set.list[0] || null;
}

/** URL du fichier 3D publié pour une taille et un motif, ou null s'il faut le fabriquer dans le navigateur */
export function modelUrl(p, sizeId, motifId) {
  const inv = (state.assets.products || {})[p.id];
  const key = `${sizeId}--${motifId}`;
  return inv && inv.models && inv.models.includes(key) ? url(`assets/models/${p.id}/${key}.glb`) : null;
}

/** Image d'un motif seul (vignette générée, image ajoutée ou couleur unie) */
export function motifImage(m) {
  if (!m) return "";
  if (m.type === "image" && m.image) return assetUrl(m.image);
  if (m.type === "color" && m.color) return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${m.color}"/></svg>`)}`;
  return url(`assets/motifs/${m.id}.webp`);
}

/** Motif en grand, pour la page des motifs */
export const motifLarge = (m) => (m && !m.type ? url(`assets/motifs/grand/${m.id}.webp`) : motifImage(m));

export function swatchStyle(m) {
  if (!m) return "";
  if (m.type === "color" && m.color) return `background-color:${m.color}`;
  if (m.type === "image" && m.image) return `background-image:url('${assetUrl(m.image)}')`;
  return `background-image:url('${url(`assets/motifs/${m.id}.webp`)}')`;
}

export function productUrl(p, motifId, sizeId) {
  const q = new URLSearchParams({ p: p.id });
  if (motifId && motifId !== p.defaultMotif) q.set("m", motifId);
  if (sizeId && sizeId !== p.defaultSize) q.set("t", sizeId);
  q.delete("p");
  const s = q.toString();
  return `/produit/${p.id}${s ? `?${s}` : ""}`;
}

export const DRAFT_KEYS = { catalogue: DRAFT_CAT, settings: DRAFT_SET };
