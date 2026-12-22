// Icônes de l'application et image de partage, à partir du logo (public/assets/logo/*.svg).
// Usage : node tools/identite.mjs [--only=icones,partage]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const A = path.join(ROOT, "public/assets");
const only = (process.argv.find((a) => a.startsWith("--only=")) || "--only=icones,partage").slice(7).split(",");
const svg = (f) => "data:image/svg+xml;base64," + fs.readFileSync(path.join(A, "logo", f)).toString("base64");
const img = (f) => `data:image/${path.extname(f).slice(1)};base64,` + fs.readFileSync(path.join(A, f)).toString("base64");

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
async function shot(w, h, body, file, type = "png") {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<style>*{margin:0;box-sizing:border-box}html,body{width:${w}px;height:${h}px;overflow:hidden;background:transparent}</style>${body}`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await page.screenshot({ path: path.join(A, file), type, ...(type === "jpeg" ? { quality: 86 } : { omitBackground: true }) });
  console.log(file, Math.round(fs.statSync(path.join(A, file)).size / 1024), "Ko");
}

if (only.includes("icones")) {
  const mark = svg("symbole.svg");
  // k : part de l'icône occupée par le symbole ; fond blanc comme le logo fourni
  const tile = (s, k, bg = "#fff", r = 0) => `<div style="width:${s}px;height:${s}px;background:${bg};border-radius:${r}px;display:grid;place-items:center"><img src="${mark}" style="height:${s * k}px"></div>`;
  await shot(512, 512, tile(512, 0.6), "icons/zarkesh-512.png");
  await shot(192, 192, tile(192, 0.6), "icons/zarkesh-192.png");
  await shot(512, 512, tile(512, 0.48), "icons/zarkesh-maskable.png");
  await shot(180, 180, tile(180, 0.6), "icons/zarkesh-apple.png");
  await shot(32, 32, tile(32, 0.94, "#fff"), "icons/zarkesh-32.png");
  // onglet du navigateur : noir sur clair, blanc sur sombre
  fs.writeFileSync(path.join(A, "icons/zarkesh.svg"), fs.readFileSync(path.join(A, "logo/symbole.svg"), "utf8").replace(/(<svg[^>]*>)/, "$1<style>@media (prefers-color-scheme: dark) { path { fill: #fff } }</style>"));
}
if (only.includes("partage")) {
  // image affichée quand un lien du site est partagé (WhatsApp, Facebook…)
  const photo = img("accueil/zellige--lagon.webp");
  await shot(1200, 630, `<div style="display:flex;width:1200px;height:630px;background:#fff"><div style="width:700px;height:630px;background:url(${photo}) center 40%/cover"></div><div style="flex:1;display:grid;place-items:center;padding:56px"><img src="${svg("logo.svg")}" style="height:410px"></div></div>`, "partage.jpg", "jpeg");
}
await browser.close();
