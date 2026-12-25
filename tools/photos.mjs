// Studio photo virtuel : refait les photos du site (mises en situation, vues studio, détails) par calcul de lumière.
// Chaque prise de vue est calculée une fois, puis imprimée dans tous les motifs.
//
// Usage : node tools/photos.mjs [--only=accueil,scenes,studio,motifs,reperes,votre-image] [--product=id,id] [--motif=id,id]
// Demande une carte graphique récente et une connexion (la bibliothèque de calcul vient de jsDelivr).
// La première fois, la préparation de la carte graphique prend une à deux minutes. Série complète : 30 à 40 minutes.
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";
import { inventory } from "./inventaire.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), SITE = path.join(ROOT, "public");
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, "").split("="); return [k, v ?? true]; }));
const only = args.only ? String(args.only).split(",") : ["accueil", "scenes", "studio", "motifs", "reperes", "votre-image"];
const catalogue = JSON.parse(fs.readFileSync(path.join(SITE, "data/catalogue.json"), "utf8"));
const ids = args.product ? String(args.product).split(",") : catalogue.products.filter((p) => p.model.type !== "table-verre").map((p) => p.id), motifs = args.motif ? String(args.motif).split(",") : undefined;
const PAIRS = [["zellige", "lagon"], ["marbre-noir", "sahara"], ["marbre-vert", "jasmin"], ["marbre-carrare", "olivier"], ["noyer", "marbre-noir"], ["terrazzo", "sahara"]]; // mêmes duos que src/lib/pieces.js

const PORT = 8950 + Math.floor(Math.random() * 40), server = await serve(ROOT, PORT);
// profil gardé entre deux lancements : la carte graphique ne recompile pas tout
const ctx = await chromium.launchPersistentContext(path.join(os.tmpdir(), "zarkech-photos"), { headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu", "--use-angle=" + (process.platform === "win32" ? "d3d11" : "default")] });
const page = ctx.pages()[0] || (await ctx.newPage());
page.setDefaultTimeout(0);
page.on("pageerror", (e) => console.error("  [page]", e.message));
// Windows verrouille un fichier pendant qu'un serveur le lit : on réessaie quelques instants
await page.exposeFunction("zkSave", async (rel, b64) => {
  const f = path.join(SITE, rel), data = Buffer.from(b64, "base64");
  fs.mkdirSync(path.dirname(f), { recursive: true });
  for (let n = 0; ; n++) { try { fs.writeFileSync(f, data); return rel; } catch (e) { if (n === 9) throw e; await new Promise((r) => setTimeout(r, 300)); } }
});
await page.goto(`http://127.0.0.1:${PORT}/tools/photo/index.html`);
await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
const t0 = Date.now(), tick = (l) => console.log(`${String(Math.round((Date.now() - t0) / 1000)).padStart(5)} s  ${l}`);
try {
  if (only.includes("accueil")) { await page.evaluate((p) => window.zk.accueil({ pairs: p }), PAIRS); tick("accueil"); }
  if (only.includes("scenes")) for (const id of ids) { if (!(await page.evaluate((i) => i in window.zk.SCENES, id))) { tick(`${id} : pas de plateau, photo ignorée`); continue; } await page.evaluate(([i, m]) => window.zk.scene(i, { motifs: m }), [id, motifs]); tick(`pièce ${id}`); }
  if (only.includes("studio")) for (const id of ids) { await page.evaluate(([i, m]) => window.zk.clair(i, { motifs: m }), [id, motifs]); tick(`studio ${id}`); }
  if (only.includes("votre-image")) { await page.evaluate(() => window.zk.votreImage()); tick("votre image"); }
  if (only.includes("motifs")) { for (const m of catalogue.motifs.filter((x) => !x.type && !x.unique)) await page.evaluate((i) => window.zk.grand(i), m.id); tick("motifs en grand"); }
  if (only.includes("reperes")) {
    const out = JSON.parse(fs.readFileSync(path.join(ROOT, "src/lib/photos.json"), "utf8")); // garde les repères des photos faites dans Blender
    for (const id of await page.evaluate(() => Object.keys(window.zk.SCENES))) out[id] = await page.evaluate((i) => window.zk.spots(i), id);
    fs.writeFileSync(path.join(ROOT, "src/lib/photos.json"), JSON.stringify(out, null, 1) + "\n"); tick("repères");
  }
} finally { await ctx.close(); server.close(); }
inventory();
tick("inventaire");
