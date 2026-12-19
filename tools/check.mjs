// Vérification du site : chaque page en téléphone et en ordinateur, erreurs de console, captures d'écran.
// Usage : node tools/check.mjs [--pages=index,boutique] [--out=dossier]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, "").split("="); return [k, v ?? true]; }));
const OUT = path.resolve(args.out || path.join(ROOT, ".impeccable/review"));
fs.mkdirSync(OUT, { recursive: true });

const PAGES = {
  index: "index.html",
  boutique: "boutique.html",
  "boutique-tables": "boutique.html?cat=tables",
  produit: "produit.html?p=table-basse-carthage",
  "produit-porte": "produit.html?p=porte-battante&m=margoum",
  panier: "panier.html",
  favoris: "favoris.html",
  personnaliser: "personnaliser.html",
  showroom: "showroom.html",
  contact: "contact.html",
  "savoir-faire": "savoir-faire.html",
  mentions: "mentions-legales.html",
  admin: "admin/index.html",
};
const only = args.pages ? String(args.pages).split(",") : Object.keys(PAGES);
const PORT = 8600 + Math.floor(Math.random() * 300);
const server = await serve(path.join(ROOT, "site"), PORT);
const browser = await chromium.launch({ headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const views = {
  mobile: { ...devices["Pixel 7"] },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
let problems = 0;
try {
  for (const [vname, opts] of Object.entries(views)) {
    const ctx = await browser.newContext({ ...opts, serviceWorkers: "block" });
    for (const name of only) {
      if (!PAGES[name]) continue;
      const page = await ctx.newPage();
      const errors = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("requestfailed", (r) => { if (!/fonts\.g|favicon|showroom\.webp/.test(r.url())) errors.push(`échec ${r.url()} ${r.failure()?.errorText}`); });
      page.on("response", (r) => { if (r.status() >= 400 && !/showroom\.webp/.test(r.url())) errors.push(`${r.status()} ${r.url()}`); });
      await page.goto(`http://127.0.0.1:${PORT}/${PAGES[name]}`, { waitUntil: "networkidle" }).catch((e) => errors.push(e.message));
      // faire défiler pour charger les images différées avant la capture
      if (name !== "showroom") await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
      await page.waitForTimeout(name === "showroom" ? 6000 : 900);
      const file = path.join(OUT, `${name}-${vname}.png`);
      await page.screenshot({ path: file, fullPage: name !== "showroom" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - Math.min(window.innerWidth, screen.width));
      if (overflow > 1) errors.push(`débordement horizontal de ${overflow}px`);
      console.log(`${errors.length ? "✗" : "✓"} ${vname.padEnd(7)} ${name}${errors.length ? "\n    " + errors.slice(0, 6).join("\n    ") : ""}`);
      problems += errors.length;
      await page.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(problems ? `${problems} problème(s)` : "Aucun problème détecté");
