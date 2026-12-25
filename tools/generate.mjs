// Génère les fichiers 3D du site à partir du catalogue : vignettes des motifs, tirages de l'accueil,
// modèles 3D (GLB) par taille et par motif. Les photos se refont avec tools/photos.mjs.
//
// Usage : node tools/generate.mjs [--only=swatches,prints,models] [--product=id] [--motif=id] [--gpu] [--force]
// Nécessite Playwright (npm install, puis npx playwright install chromium).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";
import { inventory } from "./inventaire.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = path.join(ROOT, "public");
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, "").split("=");
  return [k, v === undefined ? true : v];
}));
const only = args.only ? String(args.only).split(",") : ["swatches", "prints", "models"];
const HERO_PRINTS = ["zellige", "marbre-noir", "lagon", "sidi-bou", "sahara", "margoum", "jasmin", "marbre-vert"];
const force = !!args.force;

const catalogue = JSON.parse(fs.readFileSync(path.join(SITE, "data/catalogue.json"), "utf8"));
let products = catalogue.products.filter((p) => p.model.type !== "table-verre"); // verre teinté : tools/blender
if (args.product) products = products.filter((p) => String(args.product).split(",").includes(p.id));
const motifFilter = args.motif ? String(args.motif).split(",") : null;
const dessines = catalogue.motifs.filter((m) => !m.type && !m.unique).map((m) => m.id); // les images et les couleurs unies n'ont pas de dessin ; tableaux encadrés : tools/cadre.mjs
const motifsOf = (p) => (args.default ? [p.defaultMotif] : p.motifs).filter((m) => dessines.includes(m));
const exists = (rel) => fs.existsSync(path.join(SITE, rel));

const PORT = 8765 + Math.floor(Math.random() * 200);
const server = await serve(ROOT, PORT);
const browser = await chromium.launch({
  headless: true,
  args: args.gpu ? ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
page.on("console", (m) => { if (m.type() === "error") console.error("  [page]", m.text()); });
page.on("pageerror", (e) => console.error("  [page error]", e.message));
await page.exposeFunction("zkSave", (rel, b64) => {
  const file = path.join(SITE, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  return true;
});
await page.goto(`http://127.0.0.1:${PORT}/tools/atelier.html`);
await page.waitForFunction(() => window.zk && window.zk.ready, null, { timeout: 180000 });
console.log("Atelier prêt. WebGL :", await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "inconnu";
}));

const started = Date.now();
const tick = (label) => console.log(`${((Date.now() - started) / 1000).toFixed(0).padStart(5)} s  ${label}`);

try {
  if (only.includes("swatches")) {
    for (const m of dessines) {
      if (motifFilter && !motifFilter.includes(m)) continue;
      if (!force && exists(`assets/motifs/${m}.webp`)) continue;
      await page.evaluate((id) => window.zk.swatch(id), m);
      tick(`vignette ${m}`);
    }
  }
  if (only.includes("prints")) {
    for (const m of HERO_PRINTS) {
      if (!force && exists(`assets/prints/${m}.webp`)) continue;
      await page.evaluate((id) => window.zk.print(id), m);
      tick(`tirage ${m}`);
    }
  }
  if (only.includes("models")) {
    for (const p of products) for (const s of p.sizes) for (const m of motifsOf(p)) {
      if (motifFilter && !motifFilter.includes(m)) continue;
      const rel = `assets/models/${p.id}/${s.id}--${m}.glb`;
      if (!force && exists(rel)) continue;
      await page.evaluate(([a, b, c]) => window.zk.glb(a, b, c), [p.id, s.id, m]);
      tick(`3D ${p.id} ${s.id} ${m} (${(fs.statSync(path.join(SITE, rel)).size / 1024).toFixed(0)} Ko)`);
    }
  }
} finally {
  await browser.close();
  server.close();
}

inventory();
tick("inventaire data/assets.json écrit");
