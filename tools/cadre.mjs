// Tableaux encadrés (forme « wall-frame ») : fabrique leur fichier 3D à partir de l'image imprimée.
// Cadre doré fin au profil bombé, image au verso du verre, surface légèrement mate, dos fini avec ses attaches.
// Comme les autres tableaux : centré, dos contre le mur en z = 0, mètres. La hauteur suit les proportions de l'image.
//
// Usage : node tools/cadre.mjs [--product=id]
//   entrée : tools/photo/fonds/<motif>.jpg
//   sortie : public/assets/models/<produit>/<taille>--<motif>.glb et public/assets/images/<motif>.webp
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";
import { inventory } from "./inventaire.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), SITE = path.join(ROOT, "public");
const only = (process.argv.find((a) => a.startsWith("--product=")) || "").slice(10);
const catalogue = JSON.parse(fs.readFileSync(path.join(SITE, "data/catalogue.json"), "utf8"));
const produits = catalogue.products.filter((p) => p.model.type === "wall-frame" && (!only || p.id === only));

const PORT = 9250 + Math.floor(Math.random() * 100), server = await serve(ROOT, PORT, "127.0.0.1");
const browser = await chromium.launch({ headless: true });
const ecrire = (rel, b64) => { const f = path.join(SITE, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(b64, "base64")); console.log(`${rel} (${Math.round(fs.statSync(f).size / 1024)} Ko)`); };
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("  [page]", e.message));
  await page.goto(`http://127.0.0.1:${PORT}/tools/une.html`); // page vide, avec l'accès à three.js
  for (const p of produits) for (const m of p.motifs) for (const s of p.sizes) {
    const seul = (raison) => console.log(`${p.id}, ${s.label} : ${raison} ; sa 3D est fabriquée dans le navigateur`);
    if (!fs.existsSync(path.join(ROOT, "tools/photo/fonds", `${m}.jpg`))) { seul(`pas d'image tools/photo/fonds/${m}.jpg`); continue; }
    const r = await page.evaluate(batir, { image: `/tools/photo/fonds/${m}.jpg`, largeur: s.w * 10, hauteur: s.h * 10 });
    if (!r) { seul("proportions différentes de l'image"); continue; }
    ecrire(`assets/models/${p.id}/${s.id}--${m}.glb`, r.glb);
    if (s.id === p.defaultSize) ecrire(`assets/images/${m}.webp`, r.vignette);
    console.log(`  ${r.mesures}`);
  }
} finally { await browser.close(); server.close(); }
inventory();

/** Exécuté dans la page. largeur, hauteur : taille hors tout, en millimètres ; ne renvoie rien si l'image n'a pas ces proportions, à 1 cm près */
async function batir({ image, largeur: LARG, hauteur }) {
  const THREE = await import("three");
  const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
  const { mergeVertices } = await import("three/addons/utils/BufferGeometryUtils.js");
  const mm = 0.001, tau = Math.PI * 2;
  const alea = (() => { let a = 20261223; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(tau * alea());
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: true })]; };
  const im = new Image(); im.src = image; await im.decode();
  const TW = im.naturalWidth, TH = im.naturalHeight;

  // ---------- Mesures (mm) ----------
  const BORD = 12.2, OUV = LARG - 2 * BORD, HV = (OUV * TH) / TW, HAUT = HV + 2 * BORD; // bord du cadre, ouverture, hauteur
  if (Math.abs(HAUT - hauteur) > 10) return null;
  const IMPR = 21.4 - 4 / 1.5, FOND = 5; // l'image vue au travers de 4 mm de verre paraît moins profonde ; fond en retrait

  // ---------- Cadre : quatre montants coupés en biais ----------
  // coupe, du dos vers l'avant : [vers l'intérieur, vers l'avant, rayon d'arrondi]
  const coins = [[9, 5.6, 0], [9, 0, 0.5], [0, 0, 0.7], [0, 25.2, 1.5], [6.5, 25.7, 0.4], [7.5, 28.3, 1.5], [12.2, 28.3, 2.7], [12.2, 21.4, 0.35], [5.6, 21.4, 0]], arrondi = [];
  coins.forEach(([a, z, r], i) => {
    if (!r) return arrondi.push([a, z]);
    const O = new THREE.Vector2(a, z), u = new THREE.Vector2(...coins[i - 1]).sub(O).normalize(), v = new THREE.Vector2(...coins[i + 1]).sub(O).normalize(), ang = Math.acos(THREE.MathUtils.clamp(u.dot(v), -1, 1)), t = r / Math.tan(ang / 2);
    const C = O.clone().addScaledVector(u.clone().add(v).normalize(), r / Math.sin(ang / 2)), a1 = O.clone().addScaledVector(u, t).sub(C).angle();
    let da = O.clone().addScaledVector(v, t).sub(C).angle() - a1; if (da > Math.PI) da -= tau; if (da < -Math.PI) da += tau;
    const n = Math.max(4, Math.round(Math.abs(da) * (r > 1 ? 7 : 4)));
    for (let k = 0; k <= n; k++) arrondi.push([C.x + r * Math.cos(a1 + (da * k) / n), C.y + r * Math.sin(a1 + (da * k) / n)]);
  });
  // points d'appui près des arêtes : les faces plates restent plates à l'éclairage
  const P = []; arrondi.forEach((q, i) => { P.push(q); const s = arrondi[i + 1], l = s && Math.hypot(s[0] - q[0], s[1] - q[1]); if (l > 1.2) for (const t of [0.12 / l, 1 - 0.12 / l]) P.push([q[0] + (s[0] - q[0]) * t, q[1] + (s[1] - q[1]) * t]); });
  const N = P.map((q, i) => { const s = [0, 0]; for (const [a, z] of [[P[i - 1], q], [q, P[i + 1]]]) if (a && z) { const l = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1; s[0] -= (z[1] - a[1]) / l; s[1] += (z[0] - a[0]) / l; } const l = Math.hypot(...s); return [s[0] / l, s[1] / l]; });
  const long = [0]; for (let i = 1; i < P.length; i++) long.push(long[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const geo = (pos, nor, uv, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos.map((v) => v * mm), 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); if (idx) g.setIndex(idx); return g; };
  const pos = [], nor = [], uv = [], idx = []; let suite = 0;
  // chaque montant : [direction vers l'intérieur, direction de la longueur, demi-longueur, demi-écart]
  for (const [ix, iy, ax, ay, L, E] of [[0, 1, 1, 0, LARG / 2, HAUT / 2], [-1, 0, 0, 1, HAUT / 2, LARG / 2], [0, -1, -1, 0, LARG / 2, HAUT / 2], [1, 0, 0, -1, HAUT / 2, LARG / 2]]) {
    const b0 = pos.length / 3;
    P.forEach(([a, z], i) => { const D = L - a, [na, nz] = N[i]; for (const [s, bout] of [[-D, -1], [-D + 0.45, 0], [D - 0.45, 0], [D, 1]]) { const n = new THREE.Vector3(ix * na + ax * bout * 0.4, iy * na + ay * bout * 0.4, nz).normalize(); pos.push(-ix * (E - a) + ax * s, -iy * (E - a) + ay * s, z); nor.push(n.x, n.y, n.z); uv.push((s + suite) / 250, long[i] / 62.5); } });
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 3; k++) { const a = b0 + i * 4 + k; idx.push(a, a + 1, a + 5, a, a + 5, a + 4); }
    suite += 97;
  }

  // ---------- Matières ----------
  const tex = (c, srgb, bord) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = bord ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 8; t.userData.mimeType = "image/jpeg"; return t; };
  // métal doré satiné : fines stries dans la longueur
  const MW = 1024, MH = 256, H = new Float32Array(MW * MH);
  for (let k = 0; k < 2600; k++) { const y = Math.floor(alea() * MH), a = Math.floor(alea() * MW), l = 90 + alea() * 760, v = gauss() * (0.35 + 0.65 * alea() ** 3); for (let q = 0; q < l; q++) H[y * MW + ((a + q) % MW)] += v * Math.sin((Math.PI * q) / l); }
  const ecart = Math.sqrt(H.reduce((s, v) => s + v * v, 0) / H.length), strie = (y, q) => THREE.MathUtils.clamp(H[((y + MH) % MH) * MW + q] / ecart, -2.5, 2.5);
  const [cN, xN] = toile(MW, MH), [cM, xM] = toile(MW, MH), iN = xN.createImageData(MW, MH), iM = xM.createImageData(MW, MH);
  for (let y = 0; y < MH; y++) for (let q = 0; q < MW; q++) { const o = (y * MW + q) * 4, dy = (strie(y + 1, q) - strie(y - 1, q)) * 0.35, l = Math.hypot(dy, 1); iN.data.set([128, 127.5 + (127.5 * dy) / l, 127.5 + 127.5 / l, 255], o); iM.data.set([255, 255 * THREE.MathUtils.clamp(0.2 + 0.007 * strie(y, q), 0.05, 1), 255, 255], o); }
  xN.putImageData(iN, 0, 0); xM.putImageData(iM, 0, 0);
  const tM = tex(cM), or = new THREE.MeshStandardMaterial({ name: "Metal_dore", color: new THREE.Color().setRGB(0.83, 0.59, 0.18, THREE.LinearSRGBColorSpace), metalness: 1, roughness: 1, roughnessMap: tM, metalnessMap: tM, normalMap: tex(cN), normalScale: new THREE.Vector2(0.012, 0.012) });
  // l'impression se prolonge en miroir sous le bord du cadre, pour les vues très de biais
  const mx = Math.round((6.4 / OUV) * TW), my = Math.round((6.4 / HV) * TH), [cX, xX] = toile(TW + 2 * mx, TH + 2 * my), pw = OUV / 2 + (mx * OUV) / TW, ph = HV / 2 + (my * HV) / TH;
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { xX.setTransform(i ? -1 : 1, 0, 0, j ? -1 : 1, mx + (i > 0 ? 2 * TW : 0), my + (j > 0 ? 2 * TH : 0)); xX.drawImage(im, 0, 0); }
  // ombre douce au pied du cadre, sur le verre
  const [cA, xA] = toile(361, 512), iA = xA.createImageData(361, 512);
  for (let y = 0; y < 512; y++) for (let q = 0; q < 361; q++) { const dx = (Math.min(q + 0.5, 360.5 - q) / 361) * 2 * pw - (pw - OUV / 2), dy = (Math.min(y + 0.5, 511.5 - y) / 512) * 2 * ph - (ph - HV / 2), o = (d) => Math.max(0.08, 1 - 0.66 * Math.exp(-d / 4.8)), v = 255 * o(dx) * o(dy); iA.data.set([v, v, v, 255], (y * 361 + q) * 4); }
  xA.putImageData(iA, 0, 0);
  // verre imprimé au verso, touche légèrement mate (choix du client, 23 décembre 2026) : reflet doux et large, noirs gardés
  const verre = new THREE.MeshPhysicalMaterial({ name: "verre-imprime", map: tex(cX, true, true), roughness: 0.32, metalness: 0, specularIntensity: 0.36, aoMap: tex(cA, false, true) });
  const [cD, xD] = toile(512, 512), iD = xD.createImageData(512, 512), fibres = new Float32Array(512 * 512);
  for (let k = 0; k < 5200; k++) { let q = alea() * 512, y = alea() * 512, a = alea() * tau; const v = gauss() * 5; for (let l = 0; l < 26; l++) { fibres[(Math.floor(y) & 511) * 512 + (Math.floor(q) & 511)] += v; a += gauss() * 0.12; q += Math.cos(a); y += Math.sin(a); } }
  fibres.forEach((f, i) => { const v = 38 + THREE.MathUtils.clamp(f, -14, 16) + gauss() * 2; iD.data.set([v, v * 0.97, v * 0.94, 255], i * 4); }); xD.putImageData(iD, 0, 0);
  const dos = new THREE.MeshStandardMaterial({ name: "Dos_noir", map: tex(cD, true), roughness: 0.93, metalness: 0 }), acier = new THREE.MeshStandardMaterial({ name: "Acier", color: 0xb9bcc0, metalness: 1, roughness: 0.34 }), gomme = new THREE.MeshStandardMaterial({ name: "Caoutchouc", color: 0x161616, metalness: 0, roughness: 0.85 });

  // ---------- Assemblage ----------
  const tableau = new THREE.Group(); tableau.name = "Tableau_encadre";
  const pose = (g, m, nom) => { const o = new THREE.Mesh(g, m); o.name = nom; tableau.add(o); };
  const plan = (w, h, z, avant, u, v) => geo([-w, h, z, w, h, z, w, -h, z, -w, -h, z], [0, 1, 2, 3].flatMap(() => [0, 0, avant ? 1 : -1]), [0, 0, u, 0, u, v, 0, v], avant ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3]);
  const bw = LARG / 2 - 8.6, bh = HAUT / 2 - 8.6;
  pose(geo(pos, nor, uv, idx), or, "Cadre_dore");
  pose(plan(pw, ph, IMPR, true, 1, 1), verre, "verre");
  pose(plan(bw, bh, FOND, false, bw / 100, bh / 100), dos, "Fond");
  // attaches : pattes et vis, deux anneaux, câble torsadé légèrement détendu, butées
  const plaque = (a, z, r, ep) => { const s = new THREE.Shape(), x = a / 2, y = z / 2, q = Math.PI / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -q, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, q); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, q, 2 * q); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, 2 * q, 3 * q); return new THREE.ExtrudeGeometry(s, { depth: ep, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 1, curveSegments: 4 }); };
  const pieces = [], croix = [], brut = (g) => (g.index ? g.toNonIndexed() : g.clone()), mets = (g, x, y, z, rot = 0) => pieces.push(brut(g).rotateZ(rot).translate(x, y, z));
  const gPatte = plaque(9, 25, 2.5, 0.6), gSangle = plaque(13, 34, 4, 0.9), gVis = new THREE.SphereGeometry(4.2, 20, 6, 0, tau, 0, 0.82).translate(0, -3, 0).rotateX(-Math.PI / 2), gAnneau = new THREE.TorusGeometry(8.5, 1.15, 8, 28);
  const vis = (x, y, z) => { mets(gVis, x, y, z); const r0 = alea() * 3; for (const k of [0, Math.PI / 2]) croix.push(brut(new THREE.BoxGeometry(3.2, 0.55, 0.3).rotateZ(r0 + k).translate(x, y, z - 1.13))); };
  const patte = (x, y, rot) => { mets(gPatte, x, y, FOND - 0.8, rot); vis(x + Math.sin(rot) * 6.5, y - Math.cos(rot) * 6.5, FOND - 0.95); };
  for (const s of [-1, 1]) { for (const t of [-0.66, 0, 0.66]) patte(s * (LARG / 2 - 20), t * (HAUT / 2), (-s * Math.PI) / 2); for (const t of [-0.5, 0.5]) patte(t * LARG * 0.62, s * (HAUT / 2 - 20), s > 0 ? 0 : Math.PI); }
  const yA = HAUT * 0.23, xA2 = LARG / 2 - 78, xC = xA2 - 14, creux = (t) => yA - 30 * (1 - t * t);
  for (const s of [-1, 1]) { mets(gSangle, s * (xA2 + 14), yA, FOND - 1.1, Math.PI / 2); vis(s * (xA2 + 22), yA, FOND - 1.25); mets(gAnneau, s * (xA2 - 6), yA, FOND - 2.3); mets(new THREE.CylinderGeometry(1.9, 1.9, 11, 16).rotateZ(Math.PI / 2), s * (xC - 14), creux((xC - 14) / xC), FOND - 2.1); }
  for (const depart of [0, Math.PI]) { const pts = []; for (let i = 0; i <= 420; i++) { const t = (i / 420) * 2 - 1, a = depart + i * 0.82; pts.push(new THREE.Vector3(t * xC, creux(t) + 0.62 * Math.cos(a), FOND - 2.1 + 0.62 * Math.sin(a))); } pieces.push(brut(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 420, 0.62, 5))); }
  const reunir = (l) => mergeVertices(geo(l.flatMap((g) => [...g.attributes.position.array]), l.flatMap((g) => [...g.attributes.normal.array])), 1e-6); // points communs partagés : fichier plus léger
  pose(reunir(pieces), acier, "Attaches"); pose(reunir(croix), gomme, "Empreintes_vis");
  for (const s of [-1, 1]) pose(new THREE.CylinderGeometry(3.6 * mm, 3.9 * mm, 1.6 * mm, 20).rotateX(Math.PI / 2).translate(s * (LARG / 2 - 4.7) * mm, (-HAUT / 2 + 40) * mm, -0.7 * mm), gomme, s < 0 ? "Butee_gauche" : "Butee_droite");

  // ---------- Fichiers ----------
  // JPEG : l'image imprimée en bonne qualité, les matières plus légères
  const brute = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob = function (f, type, q) { return brute.call(this, f, type, q ?? (this.height > 1000 ? 0.86 : 0.7)); };
  const scene = new THREE.Scene(); scene.add(tableau);
  const glb = new Uint8Array(await new GLTFExporter().parseAsync(scene, { binary: true }));
  HTMLCanvasElement.prototype.toBlob = brute;
  let b = ""; for (let i = 0; i < glb.length; i += 0x8000) b += String.fromCharCode.apply(null, glb.subarray(i, i + 0x8000));
  const [cV, xV] = toile(Math.round((1024 * TW) / TH), 1024); xV.imageSmoothingQuality = "high"; xV.drawImage(im, 0, 0, cV.width, 1024);
  let tri = 0; tableau.traverse((o) => { if (o.isMesh) tri += o.geometry.index.count / 3; });
  return { glb: btoa(b), vignette: cV.toDataURL("image/webp", 0.84).split(",")[1], mesures: `${(LARG / 10).toFixed(1)} × ${(HAUT / 10).toFixed(1)} cm, ${Math.round(tri)} triangles, image ${cX.width} × ${cX.height}` };
}
