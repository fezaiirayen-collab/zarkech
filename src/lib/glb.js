// Fabrique un modèle 3D dans le navigateur quand le fichier n'a pas encore été généré
// (produit ou motif ajouté dans l'administration), avec les mêmes règles que l'atelier.
import { assetUrl } from "./data.js";
import { loadImg, coverCanvas } from "./perso.js";

const cache = new Map();

export async function printCanvas(product, size, motifObj, maxPx = 1024) {
  const { drawMotif } = await import("./atelier/motifs.js");
  const { printSize } = await import("./atelier/models.js");
  const ps = printSize(product, size);
  if (motifObj && motifObj.type === "image" && motifObj.image) return coverCanvas(await loadImg(assetUrl(motifObj.image)), ps.cmW, ps.cmH, maxPx);
  if (motifObj && motifObj.type === "color") return drawMotif("custom-solid", { ...ps, maxPx: 512, color: motifObj.color });
  return drawMotif(motifObj ? motifObj.id : product.defaultMotif, { ...ps, maxPx });
}

/** URL (blob:) d'un GLB fabriqué à la volée */
export async function buildGlbUrl(product, size, motifObj, canvas) {
  const key = `${product.id}|${size.id}|${motifObj ? motifObj.id : ""}|${canvas ? "img" : ""}`;
  if (!canvas && cache.has(key)) return cache.get(key);
  const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
  const { buildModel, canvasTexture } = await import("./atelier/models.js");
  const tex = canvasTexture(canvas || (await printCanvas(product, size, motifObj)));
  const model = buildModel(product, size, tex);
  const buf = await new GLTFExporter().parseAsync(model, { binary: true, maxTextureSize: 1024 });
  const u = URL.createObjectURL(new Blob([buf], { type: "model/gltf-binary" }));
  if (!canvas) cache.set(key, u);
  return u;
}
