// Table Zelie : transforme les photos calculées dans Blender (tools/blender/rendus.py) en images du site.
// Toutes les tailles de chaque vue, et les vignettes des trois verres.
//
// Usage : node tools/zelie.mjs DOSSIER_DES_PHOTOS
//   entrée : <finition>-{scene,studio,face,detail}.png ; pour le léopard, la scène ne contient que la zone de la table
//   sortie : public/assets/products/table-basse-zelie/<finition>/*.webp et public/assets/motifs/{,grand/}<finition>.webp
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inventory } from "./inventaire.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), SITE = path.join(ROOT, "public"), ID = "table-basse-zelie";
const dossier = process.argv[2] && path.resolve(process.argv[2]);
if (!dossier || !fs.existsSync(dossier)) { console.error("Indiquez le dossier des photos."); process.exit(1); }
const ZONE = [0.22, 0.44]; // coin haut gauche de la zone refaite pour chaque léopard (voir ZONE dans rendus.py)
// qualité élevée en studio : les longs dégradés du verre et de l'ombre feraient sinon des paliers
const TAILLES = { scene: [["", 1600, 1200, 0.88], ["-800", 800, 600, 0.86]], studio: [["", 1200, 1200, 0.95], ["-600", 600, 600, 0.93], ["-200", 200, 200, 0.88]], face: [["", 1200, 1200, 0.95], ["-600", 600, 600, 0.93]], detail: [["", 1200, 1200, 0.95], ["-600", 600, 600, 0.93]] };
// lumière que laisse passer chaque verre (rouge, vert, bleu), et motif : mêmes valeurs que zelie.py
const VERRES = { ambre: { T: [0.59, 0.335, 0.152] }, "leopard-ambre": { T: [0.59, 0.335, 0.152], motif: true }, "leopard-clair": { T: [0.955, 0.985, 0.97], motif: true } };

const browser = await chromium.launch({ headless: true });
const ecrire = (rel, b64) => { const f = path.join(SITE, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(b64, "base64")); return `${rel.split("/").pop()} ${Math.round(fs.statSync(f).size / 1024)} Ko`; };
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("  [page]", e.message));
  await page.route("http://photos/**", (r) => { const n = decodeURIComponent(new URL(r.request().url()).pathname.slice(1)); return n ? r.fulfill({ path: n === "leopard.png" ? path.join(ROOT, "tools/blender/leopard.png") : path.join(dossier, n) }) : r.fulfill({ contentType: "text/html", body: "<!doctype html>" }); });
  await page.goto("http://photos/");
  for (const f of Object.keys(VERRES)) {
    const faits = [];
    for (const [vue, tailles] of Object.entries(TAILLES)) {
      const nom = `${f}-${vue}.png`;
      if (!fs.existsSync(path.join(dossier, nom)) || (vue === "scene" && !fs.existsSync(path.join(dossier, "ambre-scene.png")))) { console.log(`${nom} : absent, ignoré`); continue; }
      const r = await page.evaluate(tirer, { nom, fond: vue === "scene" && f !== "ambre" ? "ambre-scene.png" : "", zone: ZONE, tailles });
      r.forEach((b, i) => faits.push(ecrire(`assets/products/${ID}/${f}/${vue}${tailles[i][0]}.webp`, b)));
    }
    const [p, g] = await page.evaluate(vignette, VERRES[f]);
    faits.push(ecrire(`assets/motifs/${f}.webp`, p), ecrire(`assets/motifs/grand/${f}.webp`, g));
    console.log(`${f} : ${faits.join(", ")}`);
  }
} finally { await browser.close(); }
inventory();

/** Dans la page : assemble la photo, puis la réduit à chaque taille */
async function tirer({ nom, fond, zone, tailles }) {
  const charge = async (n) => createImageBitmap(await (await fetch(`/${n}`)).blob());
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
  let im = await charge(nom);
  if (fond) { // la zone de la table, posée sur la pièce avec un bord fondu
    const base = await charge(fond), [z, t] = toile(im.width, im.height), B = Math.round(base.width / 40);
    t.drawImage(im, 0, 0);
    t.globalCompositeOperation = "destination-in";
    for (const [x0, y0, x1, y1] of [[0, 0, B, 0], [im.width, 0, im.width - B, 0], [0, 0, 0, B], [0, im.height, 0, im.height - B]]) {
      const g = t.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.5, "rgba(0,0,0,.5)"); g.addColorStop(1, "#000");
      t.fillStyle = g; t.fillRect(0, 0, im.width, im.height);
    }
    const [c, x] = toile(base.width, base.height);
    x.drawImage(base, 0, 0); x.drawImage(z, Math.round(zone[0] * base.width), Math.round(zone[1] * base.height));
    im = await createImageBitmap(c);
  }
  return Promise.all(tailles.map(async ([, w, h, q]) => {
    const [c, x] = toile(w, h);
    x.drawImage(im.width === w ? im : await createImageBitmap(im, { resizeWidth: w, resizeHeight: h, resizeQuality: "high" }), 0, 0);
    return c.toDataURL("image/webp", q).split(",")[1];
  }));
}

/** Dans la page : vignette d'un verre, posé sur un fond clair ; un second verre le recouvre en partie, comme les pieds sous le plateau */
async function vignette({ T, motif }) {
  const S = 960, c = document.createElement("canvas"), x = c.getContext("2d"), srgb = (l) => Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055));
  const verre = (n) => `rgb(${T.map((t) => srgb(0.9 * t ** n)).join(",")})`;
  c.width = c.height = S;
  x.fillStyle = verre(1); x.fillRect(0, 0, S, S);
  x.fillStyle = verre(motif ? 1.6 : 2); x.beginPath(); x.roundRect(S * 0.44, S * 0.4, S, S, S * 0.16); x.fill();
  if (motif) {
    const im = await createImageBitmap(await (await fetch("/leopard.png")).blob()), z = document.createElement("canvas"), t = z.getContext("2d");
    z.width = z.height = S;
    t.drawImage(im, 1180, 420, 860, 860, 0, 0, S, S); // blanc = encre
    const d = t.getImageData(0, 0, S, S);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i] * 0.95; d.data[i] = 24; d.data[i + 1] = 18; d.data[i + 2] = 14; }
    t.putImageData(d, 0, 0); x.drawImage(z, 0, 0);
  }
  return Promise.all([240, 480].map(async (n) => { const p = document.createElement("canvas"); p.width = p.height = n; p.getContext("2d").drawImage(await createImageBitmap(c, { resizeWidth: n, resizeHeight: n, resizeQuality: "high" }), 0, 0); return p.toDataURL("image/webp", 0.88).split(",")[1]; }));
}
