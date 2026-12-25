// Vérification du site : chaque page en téléphone et en ordinateur, erreurs de console, captures d'écran.
// Usage : npm run build puis node tools/check.mjs [--pages=index,boutique] [--vue=mobile|desktop] [--out=dossier]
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
  index: "",
  boutique: "boutique",
  "boutique-tables": "boutique?cat=tables",
  produit: "produit/table-basse-carthage",
  "produit-porte": "produit/porte-battante?m=margoum",
  "produit-tableau": "produit/tableau-turban-dore",
  "produit-verre": "produit/table-basse-zelie?m=leopard-clair",
  "piece-verre": "pieces/salon-mediterraneen",
  pieces: "pieces",
  piece: "pieces/salle-a-manger",
  motifs: "motifs",
  conseils: "conseils",
  panier: "panier",
  favoris: "favoris",
  compte: "compte",
  showroom: "showroom",
  contact: "contact",
  "savoir-faire": "savoir-faire",
  mentions: "mentions-legales",
  "boutique-motif": "boutique?motif=zellige",
  ancienne: "produit.html?p=porte-battante",
  introuvable: "page-inconnue",
  admin: "admin/index.html",
};
const only = args.pages ? String(args.pages).split(",") : Object.keys(PAGES);
const PORT = 8600 + Math.floor(Math.random() * 300);
const BASE = "/zarkech/";
const server = await serve(path.join(ROOT, "dist"), PORT, "127.0.0.1", BASE);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM || undefined, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const views = {
  mobile: { ...devices["Pixel 7"] },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
let problems = 0;
/** Contrôles dans la page : débordement, images cassées, titre unique, noms des boutons et des liens */
const inspect = () => {
  const out = [], over = document.documentElement.scrollWidth - Math.min(window.innerWidth, screen.width), shown = (e) => e.offsetParent !== null || e.getClientRects().length > 0;
  if (over > 1) out.push(`débordement horizontal de ${over}px`);
  for (const i of document.images) { if (i.complete && i.naturalWidth === 0 && shown(i)) out.push(`image cassée : ${i.currentSrc || i.src}`); if (!i.hasAttribute("alt")) out.push(`image sans texte alternatif : ${i.src}`); }
  const h1 = [...document.querySelectorAll("h1")].filter((e) => !e.closest("noscript")).length;
  if (h1 !== 1) out.push(`${h1} titres principaux`);
  // seule exception : un lien doublé, masqué aux lecteurs d'écran ET hors du parcours clavier (la photo d'une carte, dont le nom est déjà un lien)
  const double = (e) => e.getAttribute("aria-hidden") === "true" && e.tabIndex === -1 && [...e.parentElement.querySelectorAll("a[href]")].some((x) => x !== e && x.href === e.href && x.textContent.trim());
  for (const e of document.querySelectorAll("a[href], button")) if (shown(e) && !double(e) && !(e.getAttribute("aria-label") || e.textContent.trim() || e.querySelector("img[alt]:not([alt=''])") || e.title)) out.push(`commande sans nom : ${e.outerHTML.slice(0, 90)}`);
  if (!document.title || !document.querySelector('meta[name="description"]')?.content) if (!location.pathname.includes("/admin/")) out.push("titre ou description manquant");
  return out;
};
async function visit(ctx, vname, name) {
  const page = await ctx.newPage(), errors = [];
  page.on("console", (m) => { if (m.type() === "error" && !/status of 404/.test(m.text())) errors.push(m.text()); }); // les 404 réels sont relevés par « response »
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("requestfailed", (r) => { if (!/fonts\.g|ERR_ABORTED/.test(r.url() + r.failure()?.errorText)) errors.push(`échec ${r.url()} ${r.failure()?.errorText}`); });
  page.on("response", (r) => { if (r.request().resourceType() === "document" && r.status() === 404) return; // comme GitHub Pages : 404.html sert l'application
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`http://127.0.0.1:${PORT}${BASE}${PAGES[name]}`, { waitUntil: "load" }).catch((e) => errors.push(e.message));
  await page.waitForTimeout(700);
  // défiler pour charger les images différées avant la capture
  if (name !== "showroom") await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 70)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(name === "showroom" ? 6000 : 600);
  await page.screenshot({ path: path.join(OUT, `${name}-${vname}.png`), fullPage: name !== "showroom" });
  errors.push(...(await page.evaluate(inspect)));
  console.log(`${errors.length ? "✗" : "✓"} ${vname.padEnd(7)} ${name}${errors.length ? "\n    " + errors.slice(0, 6).join("\n    ") : ""}`);
  problems += errors.length;
  await page.close();
}
try {
  await Promise.all(Object.entries(views).filter(([v]) => !args.vue || args.vue === v).map(async ([vname, opts]) => {
    const ctx = await browser.newContext({ ...opts, serviceWorkers: "block" }), queue = only.filter((n) => n in PAGES);
    await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await visit(ctx, vname, queue.shift()); }));
    await ctx.close();
  }));
} finally {
  await browser.close();
  server.close();
}
console.log(problems ? `${problems} problème(s)` : "Aucun problème détecté");
process.exitCode = problems ? 1 : 0;
