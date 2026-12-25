// Page du studio photo, pilotée par tools/photos.mjs. Expose window.zk.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { drawMotif } from "/src/lib/atelier/motifs.js";
import { buildModel, printSize, canvasTexture } from "/src/lib/atelier/models.js";
import { renderer, expose, print, preview, release, project } from "./engine.js";
import * as S from "./plateaux.js";

const catalogue = await (await fetch("/public/data/catalogue.json", { cache: "no-store" })).json();
const product = (id) => catalogue.products.find((p) => p.id === id);
const sizeOf = (p, id) => p.sizes.find((s) => s.id === id) || p.sizes.find((s) => s.id === p.defaultSize);

// Tableaux encadrés vendus avec une seule image : on photographie leur fichier 3D (tools/cadre.mjs)
const encadres = {};
for (const p of catalogue.products.filter((x) => x.model.type === "wall-frame" && x.motifs.length === 1 && catalogue.motifs.find((m) => m.id === x.motifs[0])?.unique)) {
  const object = (await new GLTFLoader().loadAsync(`/public/assets/models/${p.id}/${p.defaultSize}--${p.defaultMotif}.glb`)).scene, e = (encadres[p.id] = { object });
  object.traverse(({ isMesh, material: m }) => {
    if (!isMesh) return;
    if (m.name === "verre-imprime") { e.image = m.map; m.aoMap = null; } // l'ombre du cadre vient du calcul de lumière
    if (m.name === "Metal_dore") { m.roughnessMap = m.metalnessMap = null; m.roughness = 0.2; }
  });
}

const texCache = new Map();
/** Image imprimée sur un produit (gardée en mémoire) */
function texture(p, size, motif, maxPx = 2048) {
  if (encadres[p.id]) return encadres[p.id].image;
  const k = `${p.id}|${size.id}|${motif}|${maxPx}`;
  if (!texCache.has(k)) texCache.set(k, canvasTexture(drawMotif(motif, { ...printSize(p, size), maxPx })));
  return texCache.get(k);
}
const model = (id, sizeId, motif) => { const p = product(id), s = sizeOf(p, sizeId); return encadres[id] ? { p, s, object: encadres[id].object.clone() } : { p, s, object: buildModel(p, s, texture(p, s, motif || p.defaultMotif, 1024)) }; };

async function save(path, canvas, type = "image/webp", q = 0.86) {
  const blob = await new Promise((r) => canvas.toBlob(r, type, q)), buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return window.zkSave(path, btoa(s));
}
function resize(src, w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, w, h); return c; }

// ---------- Mises en situation ----------
// Chaque entrée renvoie le plateau et « prints(motif) », l'image à poser sur chaque verre.
const one = (key, m) => (motif) => ({ [key]: texture(m.p, m.s, motif) });
const SCENES = {
  "table-basse-carthage": (a) => { const m = model("table-basse-carthage", "110x60"); return { ...S.salon({ table: m.object, shot: "table", look: "chaux", aspect: a }), prints: one("table", m) }; },
  "table-basse-medina": (a) => { const m = model("table-basse-medina", "d80"); return { ...S.salon({ table: m.object, shot: "table", look: "rouille", aspect: a }), prints: one("table", m) }; },
  "table-hammamet": (a) => { const m = model("table-hammamet", "180x90"), b = model("tableau-carre", "90x90"); return { ...S.manger({ table: m, art: b.object, aspect: a }), prints: (q) => ({ table: texture(m.p, m.s, q), art: texture(b.p, b.s, "sahara") }) }; },
  "paroi-walk-in": (a) => { const m = model("paroi-walk-in", "100x200"); return { ...S.bain({ shower: m, kind: "fixe", aspect: a }), prints: one("verre", m) }; },
  "porte-douche-coulissante": (a) => { const m = model("porte-douche-coulissante", "140x195"); return { ...S.bain({ shower: m, kind: "coulissante", aspect: a }), prints: one("verre", m) }; },
  "porte-battante": (a) => { const m = model("porte-battante", "83x204"); return { ...S.entree({ door: m, aspect: a }), prints: one("verre", m) }; },
  "porte-coulissante-applique": (a) => { const m = model("porte-coulissante-applique", "100x215"); return { ...S.chambre({ door: m, aspect: a }), prints: one("verre", m) }; },
  "tableau-paysage": (a) => { const m = model("tableau-paysage", "120x80"); return { ...S.salon({ art: m.object, artY: 1.6, shot: "art", look: "olive", aspect: a }), prints: one("art", m) }; },
  "tableau-portrait": (a) => { const m = model("tableau-portrait", "60x90"); return { ...S.bureau({ art: m.object, artY: 1.62, kind: "bureau", aspect: a }), prints: one("verre", m) }; },
  "tableau-carre": (a) => { const m = model("tableau-carre", "90x90"); return { ...S.bureau({ art: m.object, artY: 1.68, kind: "console", aspect: a }), prints: one("verre", m) }; },
  "tableau-turban-dore": (a) => { const m = model("tableau-turban-dore", "70x98"); return { ...S.salon({ art: m.object, artY: 1.67, shot: "art", look: "ivoire", aspect: a }), prints: one("art", m) }; },
  triptyque: (a) => { const m = model("triptyque", "40x100"); return { ...S.salon({ art: m.object, artY: 1.66, shot: "art", look: "sable", aspect: a }), prints: one("art", m) }; },
  "echiquier-verre": (a) => { const m = model("echiquier-verre", "40x40"); return { ...S.jeu({ board: m, pieces: false, aspect: a }), prints: one("verre", m) }; },
  "jeu-echecs-medina": (a) => { const m = model("jeu-echecs-medina", "40x40"); return { ...S.jeu({ board: m, pieces: true, aspect: a }), prints: one("verre", m) }; },
  // grande image de l'accueil : table et triptyque impriment ensemble
  accueil: (a) => { const t = model("table-basse-carthage", "120x65"), b = model("triptyque", "40x100"); return { ...S.salon({ table: t.object, art: b.object, artY: 1.66, shot: "large", look: "chaux", aspect: a }), prints: (m) => ({ table: texture(t.p, t.s, m.table), art: texture(b.p, b.s, m.art) }) }; },
};

// ---------- Vues studio et détails ----------
const BACKDROP = "#eef1f1";
const dirFrom = (az, el) => { const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el); return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); };
/** Recule l'appareil jusqu'à ce que l'objet occupe « fill » du cadre */
function frame(object, dir, fov, fill, lift = 0) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object), c = box.getCenter(new THREE.Vector3()), cam = new THREE.PerspectiveCamera(fov, 1, 0.01, 100), pts = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z));
  let d = box.getSize(new THREE.Vector3()).length() * 1.4;
  for (let k = 0; k < 8; k++) { cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(true); let m = 0; for (const p of pts) { const v = p.clone().project(cam); m = Math.max(m, Math.abs(v.x), Math.abs(v.y)); } d *= m / fill; }
  return { pos: c.clone().addScaledVector(dir, d).toArray(), look: [c.x, c.y + lift, c.z], fov };
}
function studioView(p) {
  const t = p.model.type;
  if (t === "table-rect" || t === "table-dining") return [30, 27, 0.8];
  if (t === "table-round") return [26, 30, 0.74];
  if (t === "chessboard") return [22, 36, 0.8];
  if (t === "wall-panel") return [-20, 4, 0.66];
  if (t === "wall-frame") return [-24, 4, 0.72];
  if (t === "wall-triptych") return [-18, 4, 0.74];
  if (t === "door-barn") return [20, 4, 0.84];
  return [24, 5, 0.84];
}
function detailView(p, size) {
  const W = (size.w || 0) / 100, H = (size.h || 0) / 100, Z = (size.d || 0) / 100;
  switch (p.model.type) {
    case "table-rect": case "table-dining": return { target: [W / 2 - 0.16, H - 0.03, Z / 2 - 0.1], dir: [0.5, 0.36, 0.8], dist: 0.8 };
    case "table-round": return { target: [W * 0.26, H - 0.04, W * 0.26], dir: [0.6, 0.42, 0.7], dist: 0.8 };
    case "chessboard": return p.model.pieces ? { target: [0.03, 0.035, W / 2 - W * 0.2], dir: [0.3, 0.42, 0.9], dist: 0.42 } : { target: [W / 2 - 0.08, 0.01, W / 2 - 0.08], dir: [0.45, 0.6, 0.7], dist: 0.42 };
    case "wall-panel": return { target: [W / 2 - 0.11, H / 2 - 0.1, 0.02], dir: [0.5, 0.2, 0.84], dist: 0.5 };
    case "wall-frame": return { target: [W / 2 - 0.075, H / 2 - 0.07, 0.02], dir: [0.62, 0.3, 0.72], dist: 0.42 };
    case "wall-triptych": return { target: [W / 2 + 0.02, H / 2 - 0.12, 0.02], dir: [0.42, 0.18, 0.88], dist: 0.62 };
    case "shower-fixed": return { target: [-W / 2 + W * 0.6, H - 0.12, 0], dir: [0.5, 0.12, 0.86], dist: 0.85 };
    case "shower-sliding": return { target: [W / 2 - 0.16, 1.05, 0.03], dir: [-0.42, 0.12, 0.9], dist: 0.85 };
    case "door-hinged": return { target: [W / 2 - 0.16, 1.06, 0.02], dir: [-0.42, 0.12, 0.9], dist: 0.8 };
    case "door-barn": return { target: [W / 2 - 0.18, H - 0.06, 0], dir: [-0.4, 0.04, 0.92], dist: 1.0 };
    default: return { target: [0, 0.5, 0], dir: [0.5, 0.3, 0.8], dist: 1 };
  }
}
/** Vue à plat : le motif tel qu'il sera imprimé, avec le chant du verre */
function flat(p, s, art) {
  const S0 = 1200, c = document.createElement("canvas"); c.width = c.height = S0;
  const x = c.getContext("2d"), ps = printSize(p, s), type = p.model.type, round = type === "table-round", n = type === "wall-triptych" ? 3 : 1, gap = n > 1 ? p.model.gap || 4 : 0;
  x.fillStyle = BACKDROP; x.fillRect(0, 0, S0, S0);
  const k = Math.min(960 / ps.cmW, 960 / ps.cmH), w = ps.cmW * k, h = ps.cmH * k, x0 = (S0 - w) / 2, y0 = (S0 - h) / 2, pw = (ps.cmW - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const px = x0 + i * (pw + gap) * k, ww = pw * k, shape = () => { x.beginPath(); if (round) x.arc(S0 / 2, S0 / 2, w / 2, 0, Math.PI * 2); else x.roundRect(px, y0, ww, h, 4); };
    for (const [blur, dy, al] of [[70, 34, 0.16], [18, 8, 0.12]]) { x.save(); x.shadowColor = `rgba(20,25,28,${al})`; x.shadowBlur = blur; x.shadowOffsetY = dy; shape(); x.fillStyle = "#c3d4d4"; x.fill(); x.restore(); }
    x.save(); shape(); x.clip(); x.drawImage(art, ((i * (pw + gap)) / ps.cmW) * art.width, 0, (pw / ps.cmW) * art.width, art.height, px, y0, ww, h);
    const g = x.createLinearGradient(px, y0, px + ww, y0 + h); g.addColorStop(0, "rgba(255,255,255,0.13)"); g.addColorStop(0.45, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,0.05)"); x.fillStyle = g; x.fillRect(px, y0, ww, h); x.restore();
    shape(); x.lineWidth = 4; x.strokeStyle = "rgba(160,200,204,0.95)"; x.stroke(); shape(); x.lineWidth = 1.2; x.strokeStyle = "rgba(255,255,255,0.75)"; x.stroke();
  }
  return c;
}

// ---------- Séries ----------
const dir = (id, m) => `assets/products/${id}/${m}`;
/** Refuse une photo vide : la carte graphique peut s'arrêter pendant le calcul (mise en veille, pilote) sans que rien d'autre ne le signale */
function verifier(path, canvas) {
  const d = resize(canvas, 24, 24).getContext("2d").getImageData(0, 0, 24, 24).data; let lo = 255, hi = 0;
  for (let i = 0; i < d.length; i++) if (i % 4 < 3) { lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); }
  if (renderer.getContext().isContextLost() || hi - lo < 3) throw new Error(`photo vide (${path}) : la carte graphique s'est arrêtée, relancez la commande sans mettre l'ordinateur en veille`);
}
async function pair(path, canvas, small, w, h, q = 0.84) { verifier(path, canvas); await save(`${path}.webp`, canvas, "image/webp", q); await save(`${path}-${small}.webp`, resize(canvas, w, h), "image/webp", 0.82); }
/** Mise en situation d'un produit dans tous ses motifs ; renvoie la place des verres dans l'image */
async function scene(id, { W = 1600, H = 1200, scale = 0.5, spp = 110, sppGlass = 36, motifs } = {}) {
  const set = SCENES[id](W / H), L = await expose({ scene: set.scene, camera: set.camera, w: W, h: H, scale, spp, sppGlass, glass: set.glass });
  const spots = {};
  for (const g of set.glass) { const b = new THREE.Box3(); g.meshes.forEach((m) => b.expandByObject(m)); spots[g.key] = project(L, b.getCenter(new THREE.Vector3()).toArray()).map((v) => +v.toFixed(4)); }
  for (const m of motifs || product(id).motifs) await pair(`${dir(id, m)}/scene`, print(L, set.prints(m), set.look), 800, 800, 600);
  const ms = L.ms; release(L);
  return { ms, spots };
}
async function accueil({ W = 1600, H = 1200, scale = 0.5, spp = 130, sppGlass = 40, pairs }) {
  const set = SCENES.accueil(W / H), L = await expose({ scene: set.scene, camera: set.camera, w: W, h: H, scale, spp, sppGlass, glass: set.glass }), spots = {};
  for (const g of set.glass) { const b = new THREE.Box3(); g.meshes.forEach((m) => b.expandByObject(m)); spots[g.key] = project(L, b.getCenter(new THREE.Vector3()).toArray()).map((v) => +v.toFixed(4)); }
  for (const [table, art] of pairs) { const im = print(L, set.prints({ table, art }), set.look), f = `assets/accueil/${table}--${art}`; await pair(f, im, 800, 800, 600); await save(`${f}-1200.webp`, resize(im, 1200, 900), "image/webp", 0.8); }
  const ms = L.ms; release(L);
  return { ms, spots };
}
/** Vue studio, détail et vue à plat, dans tous les motifs */
async function clair(id, { S1 = 1200, scale, spp = 150, sppGlass = 50, motifs, only = ["studio", "detail", "face"] } = {}) {
  const p = product(id), list = motifs || p.motifs, out = {}, cadre = !!encadres[id]; // encadré : la vue de face est une photo, avec son cadre
  scale ??= cadre ? 1 : 0.6; // les moulures fines d'un cadre demandent un calcul en pleine taille
  for (const shot of only.filter((o) => o !== "face" || cadre)) {
    const m = model(id, p.defaultSize);
    let cam;
    if (shot !== "detail") { const [az, el, f] = shot === "face" ? [0, 0, 0.8] : studioView(p); cam = frame(m.object, dirFrom(az, el), 24, f); }
    else { const d = detailView(p, m.s), T = new THREE.Vector3(...d.target), N = new THREE.Vector3(...d.dir).normalize(); cam = { pos: T.clone().addScaledVector(N, d.dist).toArray(), look: d.target, fov: 32 }; }
    const set = S.studio(m, { ...cam, aspect: 1, backdrop: BACKDROP });
    const L = await expose({ scene: set.scene, camera: set.camera, w: S1, h: S1, scale, spp, sppGlass, glass: set.glass, plate: set.plate });
    for (const q of list) { const im = print(L, { verre: texture(p, m.s, q) }, set.look); await pair(`${dir(id, q)}/${shot}`, im, 600, 600, 600); if (shot === "studio") await save(`${dir(id, q)}/studio-200.webp`, resize(im, 200, 200), "image/webp", 0.8); }
    out[shot] = L.ms; release(L);
  }
  if (only.includes("face") && !cadre) { const s = sizeOf(p, p.defaultSize); for (const q of list) await pair(`${dir(id, q)}/face`, flat(p, s, texture(p, s, q).image), 600, 600, 600, 0.88); }
  return out;
}

/** Place des verres dans chaque photo, sans calculer la lumière : repères des pièces et cadrages du site */
function spots(id, aspect = 4 / 3) {
  const set = SCENES[id](aspect), out = {};
  set.scene.updateMatrixWorld(true);
  for (const g of set.glass) { const b = new THREE.Box3(); g.meshes.forEach((m) => b.expandByObject(m)); out[g.key] = project({ camera: set.camera }, b.getCenter(new THREE.Vector3()).toArray()).map((v) => +v.toFixed(4)); }
  return out;
}
/** « Votre image sur verre » : tableau carré imprimé avec le logo */
async function votreImage({ W = 1600, H = 1200, scale = 0.5, spp = 110, sppGlass = 36 } = {}) {
  const im = new Image(); im.src = URL.createObjectURL(new Blob([await (await fetch("/public/assets/logo/logo-clair.svg")).text()], { type: "image/svg+xml" })); await im.decode();
  const c = document.createElement("canvas"); c.width = c.height = 2048;
  const x = c.getContext("2d"); x.fillStyle = "#0c5f70"; x.fillRect(0, 0, 2048, 2048);
  const h = 1240, w = (h * im.naturalWidth) / im.naturalHeight; x.drawImage(im, (2048 - w) / 2, (2048 - h) / 2, w, h);
  const set = SCENES["tableau-carre"](W / H), L = await expose({ scene: set.scene, camera: set.camera, w: W, h: H, scale, spp, sppGlass, glass: set.glass });
  await pair("assets/votre-image", print(L, { verre: canvasTexture(c) }, set.look), 800, 800, 600);
  release(L);
}
/** Motif à plat en grand, pour la page des motifs */
async function grand(id) { const c = drawMotif(id, id.startsWith("echecs-") ? { cmW: 40, cmH: 40, maxPx: 960 } : { cmW: 60, cmH: 60, maxPx: 960 }); return save(`assets/motifs/grand/${id}.webp`, resize(c, 480, 480), "image/webp", 0.84); }

window.zk = { spots, votreImage, grand, scene, accueil, clair, frame, studioView, detailView, flat, THREE, S, SCENES, model, texture, expose, print, preview, release, project, save, resize, catalogue, product, sizeOf };
window.ready = "ok";
