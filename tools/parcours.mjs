// Parcours d'un client et du gérant, joués dans un vrai navigateur sur le site construit (dist/).
// Usage : npm run build puis npm run parcours [-- --only=accueil,telephone,…] (lance les émulateurs Firebase, Java nécessaire)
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
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM || undefined, args: process.platform === "win32" ? ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const DESK = { viewport: { width: 1440, height: 900 }, serviceWorkers: "block" }, PHONE = { ...devices["Pixel 7"], serviceWorkers: "block" };
let bad = 0;

// ---------- Base de données d'essai (émulateurs) : rien ne touche au vrai projet ----------
const PROJET = "zarkesh-67d38", AUTH = "http://127.0.0.1:9099", BASE = `http://127.0.0.1:8085/v1/projects/${PROJET}/databases/(default)/documents`, GERANT = { email: "gerant@exemple.tn", password: "gerant-2026" };
const admin = (u, body, method = "POST") => fetch(u, { method, headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => { if (!r.ok) throw new Error(`${u} : ${r.status}`); return r.json(); });
await Promise.all([fetch(`${AUTH}/emulator/v1/projects/${PROJET}/accounts`, { method: "DELETE" }), fetch(`${BASE.replace("/v1/", "/emulator/v1/")}`, { method: "DELETE" })])
  .catch(() => { console.error("Les émulateurs Firebase ne répondent pas : lancez « npm run parcours »."); process.exit(1); });
const { localId } = await admin(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJET}/accounts`, { ...GERANT, emailVerified: true });
await admin(`${BASE}/admins?documentId=${localId}`, { fields: { nom: { stringValue: "Gérant" } } });
/** Attend qu'une commande soit dans la base */
const enBase = async (code) => { for (let i = 0; i < 50; i++) { if ((await fetch(`${BASE}/orders/${code}`, { headers: { Authorization: "Bearer owner" } })).ok) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
/** Connecte le gérant à l'administration */
const connecterGerant = async (page) => { await page.locator("#l-email").fill(GERANT.email); await page.locator("#l-mdp").fill(GERANT.password); await page.locator("[data-login] [type=submit]").click(); await page.locator("body[data-gerant]").waitFor(); };

async function run(name, opts, fn) {
  if (only.length && !only.includes(name)) return;
  const lines = [], errors = [], ctx = await browser.newContext(opts), page = await ctx.newPage();
  await ctx.addInitScript(() => localStorage.setItem("zk-emulateurs", "1"));
  // SDK de l'administration : les mêmes fichiers que le CDN, pris dans node_modules
  await ctx.route("https://www.gstatic.com/firebasejs/*/*.js", (r) => r.fulfill({ path: path.join(ROOT, "node_modules/firebase", path.basename(new URL(r.request().url()).pathname)), contentType: "text/javascript", headers: { "Access-Control-Allow-Origin": "*" } }));
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of (404|400|501)|ERR_INTERNET|ERR_FAILED|ERR_TUNNEL/.test(m.text())) errors.push(m.text()); });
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
    const une = page.getByRole("radiogroup", { name: "Duo de motifs" });
    await une.getByRole("radio", { name: "Marbre noir et Sahara" }).click();
    await page.waitForFunction(() => document.querySelectorAll(".une-photo .reprint img").length === 1 && document.querySelector(".une-photo .reprint img").src.includes("une/marbre-noir--sahara"));
    ok("toucher un duo réimprime la table et le triptyque de la photo", true);
    await page.keyboard.press("ArrowRight");
    ok("les flèches du clavier changent de duo", await une.getByRole("radio", { name: "Marbre vert et Jasmin" }).getAttribute("aria-checked") === "true");
    await page.waitForFunction(() => document.querySelector(".une-photo .reprint img")?.src.includes("une/marbre-vert--jasmin"));
    await page.locator(".une-photo").click(); await page.waitForURL("**/pieces/salon?motif=marbre-vert--jasmin");
    ok("la photo ouvre le salon dans ce duo", true);
    await go(page, "");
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
    await page.locator(".outils").waitFor();
    await page.waitForFunction(() => document.querySelectorAll(".grid-products .card").length > 3, null, { timeout: 10000 }).catch(() => {});
    const trouves = await cards(page);
    ok("Entrée ouvre la liste", trouves > 3, `${trouves} produits`);
    await go(page, "boutique");
    await page.locator(".outils").getByRole("button", { name: "Tables" }).click();
    const tables = JSON.parse(catalogue).products.filter((p) => p.category === "tables").length;
    ok("les rayons filtrent la liste", (await cards(page, tables)) === tables && page.url().includes("cat=tables"));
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
    ok("sans WhatsApp ni e-mail, la commande en ligne reste possible", await page.locator('[data-send="site"]').isVisible() && await page.locator('[data-send="whatsapp"]').count() === 0);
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
    ok("la commande WhatsApp est aussi dans la base", await enBase(texte.match(/ZK-\d{6}-[A-Z0-9]{4}/)[0]));
    await go(page, "admin/index.html#commandes"); await connecterGerant(page);
    ok("et dans la liste de l'administration", await page.getByRole("link", { name: texte.match(/ZK-\d{6}-[A-Z0-9]{4}/)[0] }).waitFor().then(() => true));
    await page.fill("[data-paste]", texte.replace(/ZK-\d{6}-[A-Z0-9]{4}/, "ZK-261225-COP2")); await page.click('[data-act="import-order"]'); await page.waitForURL("**#commande/ZK-261225-COP2");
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

  // compte client : créer, se déconnecter, se connecter, commander, suivre sa commande, supprimer
  run("compte", PHONE, async ({ page, ok, ctx }) => {
    const f = (n) => page.locator(`#f-${n}`), bonjour = () => page.getByRole("heading", { name: "Bonjour Sami Ben Ali" }).waitFor(), onglet = (n) => page.getByRole("tab", { name: n });
    // l'icône du compte, sans texte, juste à gauche du menu
    await go(page, "");
    const ic = page.locator('.top-actions a[href$="/compte"]'), [a, m] = [await ic.boundingBox(), await page.getByRole("button", { name: "Menu" }).boundingBox()];
    ok("icône du compte à côté du menu, sans texte", !(await ic.textContent()).trim() && Math.abs(a.x + a.width - m.x) < 2 && a.y === m.y);
    await page.evaluate(() => { localStorage.setItem("zk-fav", '["table-hammamet"]'); localStorage.setItem("zk-comptes", '[{"id":"ancien","empreinte":"x"}]'); });
    await page.reload(); await ic.click(); await page.waitForURL("**/compte");
    await onglet("Créer un compte").waitFor();
    ok("trois façons de se connecter", await page.getByRole("button", { name: "Continuer avec Google" }).isVisible() && await page.getByRole("button", { name: "Continuer avec mon téléphone" }).isVisible() && await f("email").isVisible());
    ok("l'ancien mot de passe gardé sur l'appareil est effacé", (await page.evaluate(() => localStorage.getItem("zk-comptes"))) === null);
    await page.screenshot({ path: path.join(OUT, "compte-connexion.png"), fullPage: true });
    await onglet("Créer un compte").click();
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    ok("les champs manquants sont signalés", (await page.locator(".error").count()) === 4 && (await page.evaluate(() => document.activeElement.name)) === "name");
    await f("name").fill("Sami Ben Ali"); await f("phone").fill("+216 20 000 000"); await f("email").fill("sami@exemple.tn"); await f("city").fill("Sfax"); await f("password").fill("verre-2026");
    await page.getByRole("button", { name: "Créer mon compte" }).click(); await bonjour();
    ok("créer un compte", true);
    ok("le mot de passe n'est pas gardé sur l'appareil", !(await page.evaluate(() => JSON.stringify(localStorage))).includes("verre-2026"));
    await page.getByRole("button", { name: "Se déconnecter" }).click(); await onglet("Se connecter").waitFor();
    ok("se déconnecter vide les coordonnées et les favoris de l'appareil", await page.evaluate(() => !localStorage.getItem("zk-customer") && !localStorage.getItem("zk-profil") && localStorage.getItem("zk-fav") === "[]"));
    await f("email").fill("sami@exemple.tn"); await page.getByRole("button", { name: "Mot de passe oublié ?" }).click(); await page.getByText("un e-mail vient de partir").waitFor();
    ok("mot de passe oublié", true);
    await f("password").fill("pas-le-bon"); await page.locator("form [type=submit]").click(); await page.getByText("E-mail ou mot de passe incorrect.").waitFor();
    ok("un mauvais mot de passe est refusé", true);
    await f("password").fill("verre-2026"); await page.locator("form [type=submit]").click(); await bonjour();
    ok("se connecter retrouve les favoris", (await page.evaluate(() => localStorage.getItem("zk-fav"))) === '["table-hammamet"]');
    await page.reload(); await bonjour(); await page.getByText("apparaîtront ici").waitFor();
    ok("rester connecté", true);
    await f("city").fill("Tunis"); await page.getByRole("button", { name: "Enregistrer" }).click(); await page.getByText("Coordonnées enregistrées").waitFor();
    await go(page, "produit/porte-battante"); await page.locator(".achat-actions .btn-primary").click();
    await go(page, "panier");
    ok("le panier reprend ses coordonnées", (await f("name").inputValue()) === "Sami Ben Ali" && (await f("city").inputValue()) === "Tunis");
    await page.click('[data-send="site"]'); await page.getByText("Votre commande est transmise").waitFor();
    const code = (await page.textContent(".merci .code")).trim();
    ok("envoyer la commande en ligne", /^ZK-/.test(code), code);
    await page.screenshot({ path: path.join(OUT, "commande-en-ligne.png"), fullPage: true });
    // le gérant, sur un autre appareil, change le statut ; le client le voit sans recharger
    await go(page, "compte"); await page.getByText(`${code}`).waitFor();
    ok("la commande est dans le compte", (await page.textContent(".espace-cote")).includes("Reçue"));
    const g = await ctx.browser().newContext(DESK), pg = await g.newPage(); pg.setDefaultTimeout(25000);
    await g.addInitScript(() => localStorage.setItem("zk-emulateurs", "1"));
    await g.route("https://www.gstatic.com/firebasejs/*/*.js", (r) => r.fulfill({ path: path.join(ROOT, "node_modules/firebase", path.basename(new URL(r.request().url()).pathname)), contentType: "text/javascript", headers: { "Access-Control-Allow-Origin": "*" } }));
    await go(pg, `admin/index.html#commande/${code}`); await connecterGerant(pg);
    await pg.locator("[data-order-status]").selectOption("production"); await pg.getByText("Statut enregistré").waitFor();
    await pg.locator("[data-order-notes]:enabled").fill("Acompte reçu"); await pg.locator("h1").click(); await pg.getByText("Note enregistrée").waitFor();
    await pg.screenshot({ path: path.join(OUT, "admin-commande.png"), fullPage: true });
    await page.locator(".espace-cote").getByText("En impression").waitFor();
    ok("le client voit le nouveau statut en direct", !(await page.textContent("body")).includes("Acompte"));
    await page.screenshot({ path: path.join(OUT, "compte-espace.png"), fullPage: true });
    await pg.locator("[data-nav] a", { hasText: "Clients" }).click(); await pg.getByText("sami@exemple.tn").waitFor();
    ok("le gérant voit ses clients", (await pg.textContent("[data-main]")).includes("Tunis"));
    await g.close();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Supprimer mon compte" }).click(); await onglet("Créer un compte").waitFor();
    ok("supprimer son compte", (await page.evaluate(() => localStorage.getItem("zk-profil"))) === null);
  }),

  run("telephone-sms", PHONE, async ({ page, ok }) => {
    const f = (n) => page.locator(`#f-${n}`);
    await go(page, "compte"); await page.getByRole("button", { name: "Continuer avec mon téléphone" }).click();
    await f("numero").fill("22 333 444"); await page.getByRole("button", { name: "Recevoir le code" }).click(); await f("code").waitFor();
    const { verificationCodes } = await (await fetch(`${AUTH}/emulator/v1/projects/${PROJET}/verificationCodes`)).json(), sms = verificationCodes.find((c) => c.phoneNumber === "+21622333444");
    ok("un numéro tunisien reçoit son code", !!sms);
    await f("code").fill(sms.code === "000000" ? "111111" : "000000"); await page.getByRole("button", { name: "Valider le code" }).click(); await page.getByText("Ce code n'est pas le bon.").waitFor();
    ok("un mauvais code est refusé", true);
    await f("code").fill(sms.code); await page.getByRole("button", { name: "Valider le code" }).click(); await page.getByRole("button", { name: "Se déconnecter" }).waitFor();
    ok("connecté par téléphone", (await f("phone").inputValue()) === "+21622333444");
  }),

  // « Votre image » est retirée du site (22 décembre 2026) : il ne doit en rester aucune trace
  run("sans-image", DESK, async ({ page, ok }) => {
    const lien = () => page.locator('a[href$="/personnaliser"]').count();
    await go(page, "");
    ok("ni dans le menu, ni dans les raccourcis, ni en pied de page", (await lien()) === 0 && !(await page.textContent("body")).includes("Votre image"));
    await go(page, "motifs");
    ok("ni sur la page des motifs", (await lien()) === 0 && !(await page.textContent("main")).includes("Votre propre image"));
    await go(page, "produit/tableau-paysage?m=perso");
    ok("ni sur les fiches produit", (await page.locator(".swatch-perso").count()) === 0 && (await page.locator('[role="radio"][aria-checked="true"]').first().getAttribute("aria-label")) !== "Votre image");
    await go(page, "personnaliser"); await page.waitForURL("**/boutique");
    ok("son ancienne adresse mène à la boutique", true);
    const plan = fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8");
    ok("ni dans le plan du site", !plan.includes("personnaliser"));
  }),

  // Tableau encadré vendu avec sa seule image (23 décembre 2026) : aucun autre motif, nulle part
  run("tableau", DESK, async ({ page, ok }) => {
    const nom = "Tableau encadré Turban doré", fiche = "produit/tableau-turban-dore";
    await go(page, "boutique"); await cards(page);
    const carte = page.locator(".grid-products .card", { hasText: nom });
    ok("la carte montre la taille, pas un nombre de motifs", (await carte.locator(".type").textContent()).replace(/\s/g, " ") === "70 × 98 cm");
    await page.getByRole("button", { name: "Filtrer et trier" }).click();
    ok("absent des filtres par motif", !(await page.locator(".sheet").textContent()).includes("Turban"));
    await page.locator(".sheet-foot button").click();
    await carte.locator("a", { hasText: nom }).first().click(); await page.waitForURL(`**/${fiche}`);
    await page.locator(".achat h1").waitFor();
    const achat = (await page.locator(".achat").textContent()).replace(/\s/g, " ");
    ok("la fiche ne propose ni motif ni taille à choisir", (await page.locator('.achat [role="radio"]').count()) === 0 && !/motif/i.test(achat), achat.match(/.{0,20}motif.{0,20}/i)?.[0]);
    ok("la taille est écrite", achat.includes("70 × 98 cm"));
    ok("quatre photos", (await page.locator(".agrandir").count()) === 4);
    await page.locator(".vues button", { hasText: "3D" }).click();
    await page.waitForFunction(() => document.querySelector("model-viewer")?.loaded, null, { timeout: 60000 });
    ok("la 3D est le fichier fourni", (await page.locator("model-viewer").getAttribute("src")).endsWith("/tableau-turban-dore/70x98--turban-dore.glb"));
    await page.waitForTimeout(900); await page.screenshot({ path: path.join(OUT, "tableau-3d.png") });
    await page.locator(".achat-actions .btn-primary").click();
    await page.evaluate(([c, s]) => { localStorage.setItem("zk-draft-catalogue", c); localStorage.setItem("zk-draft-settings", s); }, [catalogue, fictif]);
    await go(page, "panier?apercu=1"); await page.locator(".articles").waitFor();
    const panier = (await page.locator(".articles").textContent()).replace(/\s/g, " ");
    ok("le panier donne le nom et la taille", panier.includes(nom) && panier.includes("70 × 98 cm") && !panier.includes("Turban doré, "));
    await page.fill("#f-name", "Client Test"); await page.fill("#f-phone", "20 000 001"); await page.fill("#f-city", "Tunis");
    await page.evaluate(() => { window.open = (u) => { window.__lien = u; return null; }; });
    await page.click('[data-send="whatsapp"]'); await page.waitForSelector(".merci");
    const texte = decodeURIComponent((await page.evaluate(() => window.__lien)).split("text=")[1] || "");
    ok("le message de commande n'a pas de ligne « Motif »", texte.includes(`1) ${nom}`) && texte.includes("Taille : 70 × 98 cm") && !texte.includes("Motif"));
    ok("la commande WhatsApp est aussi dans la base", await enBase(texte.match(/ZK-\d{6}-[A-Z0-9]{4}/)[0]));
    await go(page, "admin/index.html#commandes"); await connecterGerant(page);
    ok("et dans la liste de l'administration", await page.getByRole("link", { name: texte.match(/ZK-\d{6}-[A-Z0-9]{4}/)[0] }).waitFor().then(() => true));
    await page.fill("[data-paste]", texte.replace(/ZK-\d{6}-[A-Z0-9]{4}/, "ZK-261225-COP3")); await page.click('[data-act="import-order"]'); await page.waitForURL("**#commande/ZK-261225-COP3");
    const relue = await page.textContent("[data-main]");
    ok("l'administration relit la commande", relue.includes(nom) && relue.includes("70 × 98 cm"));
    await go(page, "admin/index.html#motifs"); await page.locator(".motif-card").first().waitFor();
    const noms = await page.locator(".motif-card input:first-of-type").evaluateAll((l) => l.map((i) => i.value));
    ok("absent des motifs de l'administration", noms.length > 10 && !noms.some((n) => n.includes("Turban")));
    await go(page, "admin/index.html#produit/tableau-paysage"); await page.locator(".motif-pick").waitFor();
    ok("ni proposé aux autres produits", !(await page.textContent(".motif-pick")).includes("Turban"));
    await go(page, "admin/index.html#produit/tableau-turban-dore"); await page.locator(".motif-pick").waitFor();
    ok("sa page d'administration ne propose pas d'autre motif", (await page.locator("[data-motif]").count()) === 0);
    await go(page, "motifs"); await page.locator("main h1").waitFor(); await page.waitForTimeout(600);
    ok("absent de la page des motifs", !(await page.textContent("main")).includes("Turban"));
    // une taille ajoutée plus tard par le gérant : la 3D est fabriquée dans le navigateur, avec le cadre
    const essai = JSON.parse(catalogue); essai.products.find((p) => p.id === "tableau-turban-dore").sizes.push({ id: "50x70", label: "50 × 70 cm", w: 50, h: 70, price: null });
    await page.evaluate((c) => localStorage.setItem("zk-draft-catalogue", c), JSON.stringify(essai));
    await go(page, `${fiche}?t=50x70&apercu=1`); await page.locator(".vues button", { hasText: "3D" }).click();
    await page.waitForFunction(() => document.querySelector("model-viewer")?.loaded, null, { timeout: 60000 });
    const dim = await page.evaluate(() => { const d = document.querySelector("model-viewer").getDimensions(); return [d.x, d.y, d.z].map((v) => Math.round(v * 1000) / 10); });
    ok("une nouvelle taille a sa 3D encadrée", (await page.locator("model-viewer").getAttribute("src")).startsWith("blob:") && dim[0] === 50 && dim[1] === 70, dim.join(" × "));
    await page.waitForTimeout(900); await page.screenshot({ path: path.join(OUT, "tableau-3d-autre-taille.png") });
  }),

  // Table en verre teinté et transparent (25 décembre 2026) : trois finitions, sa 3D, son salon en VR
  run("verre", DESK, async ({ page, ok }) => {
    const nom = "Table basse Zelie", fiche = "produit/table-basse-zelie";
    await go(page, "boutique"); await cards(page);
    ok("la carte parle de finitions, pas de motifs", (await page.locator(".grid-products .card", { hasText: nom }).locator(".type").textContent()).includes("3 finitions"));
    await page.getByRole("button", { name: "Filtrer et trier" }).click();
    ok("absente des filtres par motif", !/léopard|ambré/i.test(await page.locator(".sheet").textContent()));
    await go(page, "motifs"); await page.locator("main h1").waitFor(); await page.waitForTimeout(600);
    ok("absente de la page des motifs", !/léopard|ambré/i.test(await page.textContent("main")));
    await go(page, "pieces/salon-mediterraneen");
    await page.getByRole("radio", { name: "Léopard ambré" }).click();
    await page.waitForFunction(() => document.querySelectorAll(".piece-vue .reprint img").length === 1 && document.querySelector(".piece-vue .reprint img").src.includes("leopard-ambre"));
    await page.locator(".repere").first().click(); await page.locator(".bulle").click(); await page.waitForURL(`**/${fiche}**`);
    ok("sa pièce mène à la fiche, finition gardée", page.url().includes("m=leopard-ambre"));
    const achat = page.locator(".achat"); await achat.locator("h1").waitFor();
    ok("la fiche dit « Finition »", /Finition\s:\sLéopard ambré/.test(await achat.textContent()) && !/motif/i.test(await achat.textContent()));
    ok("quatre photos", (await page.locator(".agrandir").count()) === 4);
    await page.locator(".vues button", { hasText: "3D" }).click();
    await page.waitForFunction(() => document.querySelector("model-viewer")?.loaded, null, { timeout: 60000 });
    ok("la 3D suit la finition", (await page.locator("model-viewer").getAttribute("src")).endsWith("/table-basse-zelie/110x60--leopard-ambre.glb"));
    await achat.getByRole("radio", { name: "Léopard transparent" }).click();
    await page.waitForFunction(() => { const v = document.querySelector("model-viewer"); return v.loaded && v.src.includes("leopard-clair"); }, null, { timeout: 60000 });
    await page.waitForTimeout(1200); await page.screenshot({ path: path.join(OUT, "verre-3d.png") });
    const echecs = []; page.on("response", (r) => { if (r.status() >= 400) echecs.push(r.url()); });
    const salon = page.waitForResponse((r) => r.url().endsWith("/salons/zelie/salon.glb"), { timeout: 60000 }), tapis = page.waitForResponse((r) => r.url().endsWith("/salons/zelie/tapis-leopard-clair.webp"), { timeout: 60000 });
    await page.locator(".vues button", { hasText: "VR" }).click();
    ok("la visite VR se passe dans son salon", (await salon).ok() && (await tapis).ok());
    await page.waitForFunction(() => !document.querySelector(".vr-layer .vr-loading"), null, { timeout: 90000 });
    await page.waitForTimeout(1500); await page.screenshot({ path: path.join(OUT, "verre-vr.png") });
    ok("aucun fichier manquant", !echecs.length, echecs[0]);
    await page.click("[data-vr-close]"); ok("la visite se ferme", (await page.$(".vr-layer")) === null);
    await page.locator(".achat-actions .btn-primary").click();
    await page.evaluate(([c, s]) => { localStorage.setItem("zk-draft-catalogue", c); localStorage.setItem("zk-draft-settings", s); }, [catalogue, fictif]);
    await go(page, "panier?apercu=1"); await page.locator(".articles").waitFor();
    await page.fill("#f-name", "Client Test"); await page.fill("#f-phone", "20 000 001"); await page.fill("#f-city", "Tunis");
    await page.evaluate(() => { window.open = (u) => { window.__lien = u; return null; }; });
    await page.click('[data-send="whatsapp"]'); await page.waitForSelector(".merci");
    const texte = decodeURIComponent((await page.evaluate(() => window.__lien)).split("text=")[1] || "");
    ok("le message de commande donne la finition", texte.includes(nom) && texte.includes("Finition : Léopard transparent") && !texte.includes("Motif"));
    ok("la commande WhatsApp est aussi dans la base", await enBase(texte.match(/ZK-\d{6}-[A-Z0-9]{4}/)[0]));
    await go(page, "admin/index.html#commandes"); await connecterGerant(page);
    ok("et dans la liste de l'administration", await page.getByRole("link", { name: texte.match(/ZK-\d{6}-[A-Z0-9]{4}/)[0] }).waitFor().then(() => true));
    await page.fill("[data-paste]", texte.replace(/ZK-\d{6}-[A-Z0-9]{4}/, "ZK-261225-COP4")); await page.click('[data-act="import-order"]'); await page.waitForURL("**#commande/ZK-261225-COP4");
    const relue = await page.textContent("[data-main]");
    ok("l'administration relit la commande", relue.includes(nom) && relue.includes("Léopard transparent"));
  }),

  run("administration", DESK, async ({ page, ok }) => {
    await go(page, "admin/index.html#produit/table-basse-carthage"); await connecterGerant(page);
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

// en dernier, car il change le catalogue. Le gérant : accès réservé, première publication, prix et photo en ligne aussitôt
await run("gerant", DESK, async ({ page, ok, ctx }) => {
  await go(page, "admin/index.html"); await page.locator("#l-email").waitFor();
  ok("l'administration demande une connexion", await page.locator("[data-nav] a").count() === 0);
  await admin(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJET}/accounts`, { email: "curieux@exemple.tn", password: "curieux-2026" });
  await page.locator("#l-email").fill("curieux@exemple.tn"); await page.locator("#l-mdp").fill("curieux-2026"); await page.locator("[data-login] [type=submit]").click(); await page.locator("[data-uid]").waitFor();
  ok("un autre compte n'entre pas", await page.locator("[data-nav] a").count() === 0);
  await page.screenshot({ path: path.join(OUT, "admin-acces.png") });
  await page.locator("[data-sortir]").click(); await page.locator("#l-email").waitFor(); await connecterGerant(page);
  await page.screenshot({ path: path.join(OUT, "admin-tableau.png"), fullPage: true });
  await page.goto(`${B}admin/index.html#publier`); await page.locator('[data-act="publier"]:enabled').click(); await page.locator("[data-status]", { hasText: "Identique" }).waitFor();
  ok("première publication", (await page.textContent("[data-status]")).includes("Identique"));
  await page.reload(); await page.locator("body[data-gerant]").waitFor();
  ok("relu depuis la base, rien n'a changé", (await page.textContent("[data-status]")).includes("Identique"));
  await page.goto(`${B}admin/index.html#produit/porte-battante`); await page.locator('[data-sk="price"]').first().fill("1250,5");
  const choix = page.waitForEvent("filechooser"); await page.locator('[data-act="add-photo"]').click();
  await (await choix).setFiles(path.join(ROOT, "tools/photo/fonds/turban-dore.jpg")); await page.locator(".photos img").waitFor();
  await page.goto(`${B}admin/index.html#produit/table-hammamet`); await page.locator('[data-k="visible"]').uncheck();
  await page.goto(`${B}admin/index.html#publier`); await page.locator('[data-act="publier"]:enabled').click(); await page.locator("[data-status]", { hasText: "Identique" }).waitFor();
  await page.screenshot({ path: path.join(OUT, "admin-publier.png"), fullPage: true });
  const client = await ctx.newPage(); await go(client, `produit/porte-battante?t=${JSON.parse(catalogue).products.find((p) => p.id === "porte-battante").sizes[0].id}`); await client.getByText(/1\s250,5/).first().waitFor();
  ok("le nouveau prix est sur le site", true);
  ok("la photo ajoutée est sur le site", await client.locator('.pellicule img[src^="blob:"], .galerie img[src^="blob:"], img[src^="blob:"]').first().waitFor({ state: "attached" }).then(() => true));
  const { fields } = await (await fetch(`${BASE}/site/catalogue`)).json();
  ok("un produit masqué n'est pas envoyé au site", !fields.json.stringValue.includes('"table-hammamet"') && fields.version.integerValue === "2");
  // remettre en place pour les autres parcours, qui comptent les produits
  await page.goto(`${B}admin/index.html#produit/table-hammamet`); await page.locator('[data-k="visible"]').check();
  await page.goto(`${B}admin/index.html#produit/porte-battante`); await page.locator('[data-sk="price"]').first().fill(""); await page.locator('[data-act="del-photo"]').click();
  await page.goto(`${B}admin/index.html#publier`); await page.locator('[data-act="publier"]:enabled').click(); await page.locator("[data-status]", { hasText: "Identique" }).waitFor();
  ok("retour à l'état de départ", (await page.textContent("[data-status]")).includes("Identique"));
});
await browser.close();
server.close();
console.log(bad ? `${bad} point(s) à corriger` : "Tous les parcours passent");
process.exitCode = bad ? 1 : 0;
