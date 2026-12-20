// Atelier de génération (navigateur) : vignettes des motifs, tirages et modèles 3D. Appelé par tools/generate.mjs via window.zk.*
// Les photos des produits et des pièces viennent de tools/photos.mjs.
// Chaque fichier produit est envoyé à Node par window.zkSave(chemin relatif à public/, base64).
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { drawMotif, isChess } from "/src/lib/atelier/motifs.js";
import { buildModel, printSize, canvasTexture } from "/src/lib/atelier/models.js";

const catalogue = await (await fetch("/public/data/catalogue.json", { cache: "no-store" })).json();
await document.fonts.load('700 40px "Noto Sans"');

// ---------- Utilitaires ----------
const product = (id) => catalogue.products.find((p) => p.id === id);
const sizeOf = (p, id) => p.sizes.find((s) => s.id === id);

async function toBase64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}
const toBlob = (canvas, type, q) => new Promise((r) => canvas.toBlob(r, type, q));
async function save(path, blob) {
  await window.zkSave(path, await toBase64(blob));
  return path;
}
function resize(src, w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, w, h);
  return c;
}

function texture(p, size, motif, maxPx) {
  const ps = printSize(p, size);
  return canvasTexture(drawMotif(motif, { ...ps, maxPx }));
}

// Libère la mémoire graphique, sauf la texture du motif partagée entre les prises de vue
function disposeTree(obj, keep) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) { if (m.map && m.map !== keep) m.map.dispose(); m.dispose(); }
  });
}

// ---------- API appelée par Node ----------
window.zk = {
  ready: true,

  async swatch(motif) {
    const chess = isChess(motif);
    const c = drawMotif(motif, chess ? { cmW: 40, cmH: 40, maxPx: 480 } : { cmW: 32, cmH: 32, maxPx: 480 });
    const out = resize(c, 240, 240);
    return [await save(`assets/motifs/${motif}.webp`, await toBlob(out, "image/webp", 0.9))];
  },

  async glb(productId, sizeId, motif) {
    const p = product(productId), s = sizeOf(p, sizeId);
    const tex = texture(p, s, motif, 1024);
    const model = buildModel(p, s, tex);
    const exporter = new GLTFExporter();
    const buf = await exporter.parseAsync(model, { binary: true, maxTextureSize: 1024 });
    disposeTree(model);
    return [await save(`assets/models/${productId}/${sizeId}--${motif}.glb`, new Blob([buf], { type: "model/gltf-binary" }))];
  },

  // Tirages de la scène 3D de l'accueil : plaque de 60 × 90 cm
  async print(motif) {
    const c = drawMotif(motif, { cmW: 60, cmH: 90, maxPx: 1200 });
    return [await save(`assets/prints/${motif}.webp`, await toBlob(c, "image/webp", 0.88))];
  },

  // Aperçu rapide d'un motif dans la page (pour vérifier le dessin)
  preview(motif, cmW = 60, cmH = 60) {
    const c = drawMotif(motif, { cmW, cmH, maxPx: 600 });
    document.getElementById("out").appendChild(c);
    return c.toDataURL("image/jpeg", 0.85);
  },
};
