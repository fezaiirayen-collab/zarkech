// Parcours d'un client et du gérant, joués dans un vrai navigateur sur le site construit (dist/).
// Usage : npm run build puis node tools/parcours.mjs [--only=accueil,telephone,…]
// Le numéro WhatsApp est fictif et n'existe que dans un brouillon d'aperçu ; aucun message n'est envoyé.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), DIST = path.join(ROOT, "dist"), OUT = path.join(ROOT, ".impeccable/review");
fs.mkdirSync(OUT, { recursive: true });
const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
const PORT = 9000 + Math.floor(Math.random() * 300), server = await serve(DIST, PORT, "127.0.0.1", "/zarkech/"), B = `http://127.0.0.1:${PORT}/zarkech/`;
const browser = await chromium.launch({ headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const DESK = { viewport: { width: 1440, height: 900 }, serviceWorkers: "block" }, PHONE = { ...devices["Pixel 7"], serviceWorkers: "block" };
let bad = 0;

async function run(name, opts, fn) {
  if (only.length && !only.includes(name)) return;
  const lines = [], errors = [], ctx = await browser.newContext(opts), page = await ctx.newPage();
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of 404|ERR_INTERNET|ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  const ok = (t, c, extra = "") => { if (!c) bad++; lines.push(`  ${c ? "✓" : "✗"} ${t}${extra ? ` (${extra})` : ""}`); };
  try { await fn({ page, ok, ctx }); } catch (e) { bad++; lines.push(`  ✗ interrompu : ${e.message.split("\n")[0]}`); await page.screenshot({ path: path.join(OUT, `echec-${name}.png`) }).catch(() => {}); }
  ok("aucune erreur dans la page", !errors.length, errors.slice(0, 2).join(" / "));
  console.log([name, ...lines].join("\n"));
  await ctx.close();
}
const go = (page, p) => page.goto(B + p, { waitUntil: "load" });
/** Attend d'avoir n cartes de produit (ou au moins une) */
const cards = async (page, n) => { const l = page.locator(".grid-products .card"); await (n ? page.waitForFunction((k) => document.querySelectorAll(".grid-products .card").length === k, n) : l.first().waitFor()); return l.count(); };
const catalogue = fs.readFileSync(path.join(DIST, "data/catalogue.json"), "utf8"), reglages = JSON.parse(fs.readFileSync(path.join(DIST, "data/settings.json"), "utf8"));
const fictif = JSON.stringify({ ...reglages, contact: { ...reglages.contact, whatsapp: "+216 20 000 000" } });

await Promise.all([
  run("accueil", DESK, async ({ page, ok }) => {
    await go(page, "");
    await page.getByRole("radio", { name: "Marbre noir et Sahara" }).click();
    await page.waitForFunction(() => document.querySelectorAll(".une-photo .reprint img").length === 1 && document.querySelector(".une-photo .reprint img").src.includes("marbre-noir--sahara"));
    ok("toucher un duo réimprime la photo", true);
    await page.keyboard.press("ArrowRight");
    ok("les flèches du clavier changent de duo", await page.getByRole("radio", { name: "Marbre vert et Jasmin" }).getAttribute("aria-checked") === "true");
    await page.getByRole("button", { name: "Produits" }).click();
    ok("le menu des produits s'ouvre", await page.locator("#mega").getByRole("link", { name: /^Tables/ }).isVisible());
    await page.keyboard.press("Escape");
    ok("Échap ferme le menu", await page.locator("#mega").count() === 0);
    await page.locator(".rayon", { hasText: "Portes" }).click(); await page.waitForURL("**/boutique?cat=portes");
    ok("une carte de rayon ouvre ses produits", (await cards(page, 2)) === 2);
    await go(page, "savoir-faire");
    await page.locator(".impression .scene").scrollIntoViewIfNeeded();
    await page.waitForSelector(".hero3d-canvas canvas");
    await page.getByRole("radiogroup", { name: "Motif imprimé sur la plaque" }).getByRole("radio", { name: "Margoum" }).click();
    await page.waitForFunction(() => document.querySelector(".etat")?.textContent === "Margoum", null, { timeout: 20000 });
    ok("la plaque 3D s'imprime", true);
  }),

  run("recherche", DESK, async ({ page, ok }) => {
    await go(page, "");
    const box = page.getByRole("searchbox", { name: "Rechercher un produit ou un motif" });
    await box.fill("zellige");
    await page.locator(".search-panel .hits a").first().waitFor();
    ok("la recherche propose des produits", await page.locator(".search-panel .hits a").count() > 2);
    await box.press("Enter"); await page.waitForURL("**/boutique?q=zellige");
    await page.waitForFunction(() => document.querySelectorAll(".grid-products .card").length > 3, null, { timeout: 10000 }).catch(() => {});
    ok("Entrée ouvre la liste", (await cards(page)) > 3, `${await cards(page)} produits`);
    await go(page, "boutique");
    await page.locator(".outils").getByRole("button", { name: "Tables" }).click();
    ok("les rayons filtrent la liste", (await cards(page, 3)) === 3 && page.url().includes("cat=tables"));
    await page.locator(".outils").getByRole("button", { name: "Tout" }).click(); await cards(page, JSON.parse(catalogue).products.length);
    await page.getByRole("button", { name: "Filtrer et trier" }).click();
    await page.locator(".sheet").getByRole("button", { name: "Sidi Bou Saïd" }).click();
    ok("le filtre par motif suit l'adresse", page.url().includes("motif=sidi-bou"));
    await page.locator(".sheet-foot button").click();
    const n = await page.locator(".grid-products .card").count(), imgs = await page.locator(".grid-products .card .photo img").evaluateAll((l) => l.every((i) => i.src.includes("sidi-bou")));
    ok("les photos prennent le motif choisi", imgs, `${n} produits`);
    await page.getByRole("button", { name: /Retirer le filtre/ }).click();
    ok("on retire le filtre", !!(await cards(page, JSON.parse(catalogue).products.length)));
    const box2 = await page.locator(".grid-products .card .photo").nth(1).boundingBox();
    await page.mouse.click(box2.x + box2.width / 2, box2.y + box2.height / 2); await page.waitForURL("**/produit/**");
    ok("toucher la photo ouvre la fiche", true);
  }),

  run("pieces", DESK, async ({ page, ok }) => {
    await go(page, "pieces/salle-a-manger");
    await page.getByRole("radio", { name: "Marbre vert" }).click();
    await page.waitForFunction(() => document.querySelector(".piece-vue .reprint img").src.includes("marbre-vert") && document.querySelectorAll(".piece-vue .reprint img").length === 1);
    ok("le motif change dans la pièce", true);
    await page.locator(".repere").first().click();
    await page.locator(".bulle").click(); await page.waitForURL("**/produit/table-hammamet**");
    ok("le repère mène au produit, motif gardé", page.url().includes("m=marbre-vert"));
  }),

  run("telephone", PHONE, async ({ page, ok }) => {
    await go(page, "produit/table-basse-carthage");
    ok("titre dans l'en-tête", (await page.textContent(".top-title")).includes("Table basse Carthage"));
    await page.locator(".achat").getByRole("radio", { name: "Marbre noir" }).click();
    await page.waitForFunction(() => document.querySelector(".pellicule .reprint img").src.includes("marbre-noir"));
    ok("le motif change la photo et l'adresse", page.url().includes("m=marbre-noir"));
    await page.locator(".achat").getByRole("radio", { name: "120 × 65 cm" }).click();
    ok("la taille change l'adresse", page.url().includes("t=120x65"));
    await page.locator(".achat-actions .btn-primary").click();
    ok("pastille du panier", (await page.textContent(".tabbar .badge")) === "1");
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(700);
    const bar = await page.locator(".barre-achat").boundingBox();
    ok("barre d'achat après défilement", await page.locator(".barre-achat.off").count() === 0 && bar.y + bar.height <= page.viewportSize().height - 55);
    await page.locator(".tabbar a", { hasText: "Panier" }).click(); await page.waitForURL("**/panier");
    ok("l'article est dans le panier", (await page.textContent(".articles")).includes("Table basse Carthage"));
    ok("sans coordonnées, le panier le dit", (await page.textContent(".resume")).includes("ouvre bientôt"));
    await page.evaluate(([c, s]) => { localStorage.setItem("zk-draft-catalogue", c); localStorage.setItem("zk-draft-settings", s); }, [catalogue, fictif]);
    await go(page, "panier?apercu=1");
    ok("bandeau d'aperçu", await page.locator(".apercu").waitFor({ timeout: 15000 }).then(() => true, () => false));
    await page.click('[data-send="whatsapp"]');
    ok("les champs oubliés sont signalés", await page.locator(".error").count() === 3 && await page.evaluate(() => document.activeElement.name) === "name");
    await page.fill("#f-name", "Client Test"); await page.fill("#f-phone", "20 000 001"); await page.fill("#f-city", "Tunis");
    await page.evaluate(() => { window.open = (u) => { window.__lien = u; return null; }; });
    await page.click('[data-send="whatsapp"]'); await page.waitForSelector(".merci");
    const lien = await page.evaluate(() => window.__lien) || "", texte = decodeURIComponent(lien.split("text=")[1] || "");
    ok("lien WhatsApp", lien.startsWith("https://wa.me/21620000000?text="));
    ok("récapitulatif complet", ["Table basse Carthage", "Marbre noir", "120 × 65 cm", "Retrait à l'atelier", "Client Test", "Tunis"].every((t) => texte.includes(t)));
    fs.writeFileSync(path.join(OUT, "message-whatsapp.txt"), texte);
    await page.screenshot({ path: path.join(OUT, "commande-mobile.png"), fullPage: true });
    await page.getByRole("button", { name: /vider le panier/ }).click();
    ok("panier vidé", await page.locator(".tabbar .badge").count() === 0);
    await go(page, "admin/index.html#commandes");
    await page.fill("[data-paste]", texte); await page.click('[data-act="import-order"]'); await page.waitForTimeout(500);
    ok("l'administration relit la commande", (await page.textContent("[data-main]")).includes("Client Test"));
  }),

  run("favoris", PHONE, async ({ page, ok }) => {
    await go(page, "boutique");
    for (const n of ["Table basse Carthage", "Porte battante en verre"]) await page.getByRole("button", { name: `Ajouter aux favoris : ${n}` }).click();
    await page.locator(".tabbar a", { hasText: "Favoris" }).click(); await page.waitForURL("**/favoris");
    ok("les favoris sont gardés", (await cards(page, 2)) === 2);
    await page.getByRole("tab", { name: "Par rayon" }).click();
    ok("rangés par rayon", await page.locator(".collection").count() === 2);
  }),

  run("ordinateur", DESK, async ({ page, ok }) => {
    await go(page, "produit/porte-battante");
    await page.getByRole("button", { name: /^Agrandir : mise en situation/ }).click();
    await page.getByRole("button", { name: "Photo suivante" }).click(); await page.getByText("2 sur 4").waitFor();
    await page.keyboard.press("Escape"); await page.locator(".zoom").waitFor({ state: "detached" });
    ok("les photos s'ouvrent en grand et se ferment", true);
    await page.locator(".vues button", { hasText: "3D" }).click();
    await page.waitForFunction(() => document.querySelector("model-viewer")?.loaded, null, { timeout: 60000 });
    ok("la 3D se charge", true);
    const vue = await page.locator("model-viewer").boundingBox(), champ = () => page.evaluate(() => document.querySelector("model-viewer").getCameraOrbit().radius);
    await page.waitForTimeout(1800); const loin = await champ();
    const tour = () => page.evaluate(() => document.querySelector("model-viewer").turntableRotation), r1 = await tour();
    await page.waitForTimeout(700); ok("le produit tourne seul", (await tour()) - r1 > 0.1);
    await page.mouse.move(vue.x + vue.width / 2, vue.y + vue.height / 2); await page.mouse.wheel(0, 300); await page.waitForTimeout(500);
    ok("la molette fait défiler la page, pas la 3D", (await page.evaluate(() => scrollY)) > 100 && Math.abs((await champ()) - loin) < 0.01);
    await page.evaluate(() => scrollTo(0, 0));
    for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Rapprocher" }).click();
    await page.waitForTimeout(900); const pres = await champ();
    ok("le zoom s'arrête avant de perdre le produit", pres < loin * 0.95 && pres > loin * 0.6);
    await page.getByRole("button", { name: "Recentrer" }).click();
    await page.locator(".achat").getByRole("radio", { name: "Margoum" }).click();
    await page.waitForFunction(() => document.querySelector("model-viewer").getAttribute("src").includes("margoum"), null, { timeout: 30000 });
    ok("la 3D suit le motif", true);
    await page.screenshot({ path: path.join(OUT, "fiche-3d.png") });
    await page.locator(".vues button", { hasText: "Chez moi" }).click(); await page.waitForSelector("dialog.modal[open]");
    ok("« Chez moi » donne un code QR", await page.isVisible("dialog.modal .qr svg"));
    await page.keyboard.press("Escape");
    await page.locator(".vues button", { hasText: "VR" }).click(); await page.waitForSelector(".vr-layer canvas", { timeout: 40000 });
    await page.waitForFunction(() => !document.querySelector(".vr-layer .vr-loading"), null, { timeout: 60000 });
    await page.waitForTimeout(1200); await page.screenshot({ path: path.join(OUT, "visite-vr.png") });
    await page.click("[data-vr-close]");
    ok("la visite VR s'ouvre et se ferme", (await page.$(".vr-layer")) === null);
  }),

  run("ouverture", PHONE, async ({ page, ok, ctx }) => {
    // comme un vrai visiteur : un navigateur automatisé passe l'animation, on retire ce drapeau
    await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
    const json = await (await fetch(B + "assets/ouverture.json")).text();
    ok("animation sans le filigrane jitter.video", !/jitter/i.test(json) && !JSON.parse(json).layers.some((l) => l.w === 130 && l.h === 36), `${Math.round(json.length / 1024)} Ko`);
    const t0 = Date.now(); await page.goto(B, { waitUntil: "commit" });
    await page.locator("#ouverture svg").waitFor({ timeout: 8000 });
    ok("elle joue à l'ouverture", true, `après ${Date.now() - t0} ms`);
    await page.locator("#ouverture").waitFor({ state: "detached", timeout: 9000 });
    ok("puis s'efface seule et la page défile", !(await page.evaluate(() => document.documentElement.classList.contains("avec-ouverture"))), `${((Date.now() - t0) / 1000).toFixed(1)} s en tout`);
    await page.reload({ waitUntil: "load" });
    ok("une seule fois par visite", (await page.locator("#ouverture").count()) === 0);
    const p2 = await ctx.newPage(); await p2.goto(B + "produit/porte-battante", { waitUntil: "load", referer: B });
    ok("pas dans un onglet ouvert depuis le site", (await p2.locator("#ouverture").count()) === 0);
    const p3 = await ctx.newPage(); await p3.goto(B, { waitUntil: "commit" }); await p3.locator("#ouverture svg").waitFor({ timeout: 8000 });
    await p3.locator("#ouverture").tap(); await p3.locator("#ouverture").waitFor({ state: "detached", timeout: 2000 });
    ok("un appui la passe", true);
    // application installée : le mode « standalone » est imité (Chromium sans écran ne l'a pas)
    const appli = async (installee, reduit) => {
      const p = await ctx.newPage(); if (reduit) await p.emulateMedia({ reducedMotion: "reduce" });
      await p.addInitScript((v) => { window.__installee = v; window.__mq = []; const vrai = matchMedia.bind(window); window.matchMedia = (q) => { if (!q.includes("display-mode: standalone")) return vrai(q); const m = Object.assign(new EventTarget(), { matches: window.__installee, media: q, addListener() {}, removeListener() {} }); window.__mq.push(m); return m; }; }, installee);
      return p;
    };
    const a1 = await appli(true); await a1.goto(B + "?source=app", { waitUntil: "commit" }); await a1.locator("#ouverture svg").waitFor({ timeout: 8000 });
    ok("l'application installée la joue à son démarrage", true);
    await a1.locator("#ouverture").tap(); await a1.locator("#ouverture").waitFor({ state: "detached", timeout: 2000 });
    await a1.goto(B + "produit/porte-battante", { waitUntil: "load", referer: B });
    ok("pas sur un lien interne de l'application", (await a1.locator("#ouverture").count()) === 0);
    const a2 = await appli(false); await a2.goto(B, { waitUntil: "commit" }); await a2.locator("#ouverture svg").waitFor({ timeout: 8000 });
    await a2.locator("#ouverture").tap(); await a2.locator("#ouverture").waitFor({ state: "detached", timeout: 2000 });
    await a2.evaluate(() => { window.__installee = true; for (const m of window.__mq) { m.matches = true; const e = new Event("change"); e.matches = true; m.dispatchEvent(e); } });
    await a2.locator("#ouverture svg").waitFor({ timeout: 8000 });
    ok("juste après l'installation, elle joue dans la fenêtre de l'application", true);
    // « Réduire les animations » : l'ouverture bouge quand même (choix du client) ; le logo change de place et de taille
    const logo = (p) => p.evaluate(() => { const r = [...document.querySelectorAll("#ouverture image")].map((i) => i.getBoundingClientRect()).find((q) => q.width > 0); return r ? `${Math.round(r.left)},${Math.round(r.width)}` : "-"; });
    const a3 = await appli(true, true); await a3.goto(B + "?source=app", { waitUntil: "commit" }); await a3.locator("#ouverture svg").waitFor({ timeout: 8000 });
    await a3.waitForTimeout(150); const l1 = await logo(a3); await a3.waitForTimeout(700); const l2 = await logo(a3);
    ok("application avec « Réduire les animations » : le logo bouge quand même", l1 !== "-" && l2 !== "-" && l1 !== l2, `${l1} → ${l2}`);
    const p4 = await ctx.newPage(); await p4.emulateMedia({ reducedMotion: "reduce" }); await p4.goto(B + "produit/porte-battante", { waitUntil: "commit" });
    await p4.locator("#ouverture svg").waitFor({ timeout: 8000 });
    ok("navigateur avec « Réduire les animations » : elle joue aussi", true);
    await p4.locator("#ouverture").tap(); await p4.locator("#ouverture").waitFor({ state: "detached", timeout: 2000 });
    await p4.locator(".vues button", { hasText: "3D" }).click(); await p4.locator("model-viewer").waitFor({ state: "attached", timeout: 30000 });
    ok("ni rotation automatique de la 3D", !(await p4.locator("model-viewer").evaluate((m) => m.hasAttribute("auto-rotate"))));
  }),

  run("image", DESK, async ({ page, ok }) => {
    await go(page, "personnaliser?p=tableau-paysage");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.click(".depot")]);
    await chooser.setFiles(path.join(DIST, "assets/products/tableau-carre/zellige/face.webp"));
    await page.waitForSelector(".cadre canvas");
    ok("aperçu à plat", true);
    await page.locator(".achat-actions .btn-primary").click();
    await go(page, "produit/tableau-paysage?m=perso&vue=3d");
    await page.waitForFunction(() => document.querySelector("model-viewer")?.loaded, null, { timeout: 60000 }); await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, "image-3d.png") });
    ok("image posée sur la 3D", true);
    await go(page, "panier");
    ok("image dans le panier", (await page.textContent(".articles")).includes("Votre image"));
  }),

  run("administration", DESK, async ({ page, ok }) => {
    await go(page, "admin/index.html#produit/table-basse-carthage");
    await page.locator('[data-size-i="1"] [data-sk="price"]').fill("450"); await page.waitForTimeout(500);
    await go(page, "produit.html?p=table-basse-carthage&apercu=1"); await page.waitForURL("**/produit/table-basse-carthage**");
    ok("ancienne adresse redirigée", true);
    ok("le prix saisi apparaît en aperçu", (await page.textContent(".prix-grand")).includes("450"), await page.textContent(".prix-grand"));
  }),

  run("hors-connexion", { ...devices["Pixel 7"] }, async ({ page, ok, ctx }) => {
    const H = `http://zarkech.localhost:${PORT}/zarkech/`;
    await page.goto(H, { waitUntil: "load" }); await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload({ waitUntil: "load" });
    ok("application installée", await page.evaluate(() => !!navigator.serviceWorker.controller));
    await page.goto(`${H}produit/porte-battante`, { waitUntil: "load" }); await page.waitForTimeout(1500);
    await ctx.setOffline(true);
    await page.goto(`${H}produit/porte-battante`, { waitUntil: "domcontentloaded" }).catch(() => {});
    await page.locator("h1").first().waitFor();
    ok("une fiche s'ouvre sans connexion", (await page.locator("h1").first().textContent()).includes("Porte battante"));
    await ctx.setOffline(false);
  }),

  (async () => {
    if (only.length && !only.includes("referencement")) return;
    const lines = [], ok = (t, c, x = "") => { if (!c) bad++; lines.push(`  ${c ? "✓" : "✗"} ${t}${x ? ` (${x})` : ""}`); }, html = async (p) => { const r = await fetch(B + p); return { s: r.status, t: await r.text() }; };
    const f = await html("produit/porte-battante"), h = await html("");
    ok("les fiches répondent 200 avec leur titre", f.s === 200 && f.t.includes("<title>Porte battante en verre · Zarkesh</title>"));
    ok("image et description de partage", /og:image" content="https?:[^"]+scene-800\.webp/.test(f.t) && /og:description/.test(f.t));
    ok("données structurées", /"@type":"Product"/.test(f.t) && /"@type":"Organization"/.test(h.t) && (() => { for (const m of (f.t + h.t).matchAll(/ld\+json">([^<]+)</g)) JSON.parse(m[1]); return true; })());
    const map = fs.existsSync(path.join(DIST, "sitemap.xml")) ? fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8") : "";
    ok("plan du site", (map.match(/<loc>/g) || []).length > 20, `${(map.match(/<loc>/g) || []).length} adresses`);
    ok("page inconnue en 404", (await html("nimporte-quoi")).s === 404);
    console.log(["referencement", ...lines].join("\n"));
  })(),
]);
await browser.close();
server.close();
console.log(bad ? `${bad} point(s) à corriger` : "Tous les parcours passent");
process.exitCode = bad ? 1 : 0;
