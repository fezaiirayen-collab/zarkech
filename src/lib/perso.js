// Image du client à imprimer sur le verre : import, réduction, recadrage à la forme de la pièce.
import { savePerso, loadPerso } from "./store.js";

const MAX = 2400;

export function pickFile(accept = "image/*") {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener("change", () => resolve(input.files[0] || null), { once: true });
    input.click();
  });
}

async function bitmap(blob) {
  if ("createImageBitmap" in window) return createImageBitmap(blob);
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = URL.createObjectURL(blob);
  });
}

/** Enregistre l'image du client (réduite) sur l'appareil. Renvoie { id, name, url, width, height } */
export async function importImage(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error("Choisissez une image (JPG, PNG ou WebP).");
  if (file.size > 40 * 1024 * 1024) throw new Error("L'image dépasse 40 Mo. Choisissez un fichier plus léger.");
  const bmp = await bitmap(file);
  const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
  const id = `perso-${Date.now().toString(36)}`;
  const name = file.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 40) || "Mon image";
  await savePerso(id, { name, blob, width: c.width, height: c.height, created: Date.now(), quality: Math.min(bmp.width, bmp.height) });
  return { id, name, url: URL.createObjectURL(blob), width: c.width, height: c.height, lowRes: Math.max(bmp.width, bmp.height) < 1200 };
}

export async function getImage(id) {
  const rec = await loadPerso(id);
  if (!rec) return null;
  return { id, name: rec.name, url: URL.createObjectURL(rec.blob), width: rec.width, height: rec.height, blob: rec.blob };
}

export function loadImg(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

/**
 * Recadre l'image pour remplir une surface de cmW × cmH (comme à l'impression), centrée.
 * flip : retourne verticalement (textures des fichiers glTF).
 */
export function coverCanvas(img, cmW, cmH, maxPx = 1024, flip = false) {
  const ratio = cmW / cmH;
  const W = ratio >= 1 ? maxPx : Math.round(maxPx * ratio);
  const H = ratio >= 1 ? Math.round(maxPx / ratio) : maxPx;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(W / iw, H / ih);
  const dw = iw * s, dh = ih * s;
  if (flip) { ctx.translate(0, H); ctx.scale(1, -1); }
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  return c;
}

export const canvasBlobUrl = (c, type = "image/jpeg", q = 0.9) => new Promise((r) => c.toBlob((b) => r(URL.createObjectURL(b)), type, q));
