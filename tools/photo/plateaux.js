// Plateaux du studio photo : chaque fonction dresse une pièce et place l'appareil.
// Repère : mur du fond en z = 0, la pièce avance vers +z, le sol en y = 0. Mètres.
import * as THREE from "three";
import { ShapedAreaLight } from "three-gpu-pathtracer";
import { applyLens } from "./engine.js";
import * as D from "./decor.js";

const { add, slab, soft, paint, plaster, linen, boucle, walnut, oak, ceramic, clay, metal, straw, rod } = D;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Lumières ----------
/** Surface lumineuse (ciel vu par une fenêtre, boîte à lumière) */
export function portal(scene, w, h, pos, look, color, power) {
  const l = new THREE.RectAreaLight(color, power, w, h);
  l.position.set(...pos); l.lookAt(...look);
  scene.add(l);
  return l;
}
/** Soleil : petit disque lointain, ombres nettes à bord doux */
export function sun(scene, dir, power = 62000, color = "#ffe6c4", size = 0.34) {
  const l = new ShapedAreaLight(color, power, size, size);
  l.isCircular = true;
  l.position.copy(V(...dir).normalize().multiplyScalar(24)); l.lookAt(0, 0, 0);
  scene.add(l);
  return l;
}

// ---------- Pièce ----------
/**
 * Pièce fermée. holes : { back, left, right } listes d'ouvertures ({ x | z, y, w, h, arch }).
 * Les murs ont 30 cm d'épaisseur : les fenêtres ont de vraies embrasures.
 */
export function room(scene, { w = 5, d = 5.2, h = 2.8, floor, floorPer = 1, walls = {}, holes = {}, ceiling = "#f7f4ee", skirting = true, thick = 0.3, wallPer = 3 }) {
  const base = walls.base || plaster(), per = (m) => (m.name && m.name.startsWith("carreaux") ? 0.8 : wallPer);
  const W = (m, geo, x, y, z, ry) => add(scene, geo(per(m)), m, x, y, z, 0, ry || 0, 0);
  const back = W(walls.back || base, (p) => D.wallPanel(w + thick * 2, h, thick, holes.back, p), 0, 0, 0);
  W(walls.left || base, (p) => D.wallPanel(d, h, thick, (holes.left || []).map((o) => ({ ...o, x: d / 2 - o.z })), p), -w / 2, 0, d / 2, Math.PI / 2);
  W(walls.right || base, (p) => D.wallPanel(d, h, thick, (holes.right || []).map((o) => ({ ...o, x: o.z - d / 2 })), p), w / 2, 0, d / 2, -Math.PI / 2);
  W(walls.front || plaster("#efe9df"), (p) => D.wallPanel(w + thick * 2, h, thick, [], p), 0, 0, d, Math.PI);
  add(scene, slab(w + 2, 0.02, d + 2, floorPer), floor, 0, -0.01, d / 2);
  add(scene, slab(w + 2, 0.02, d + 2, 3), plaster(ceiling, 0.4), 0, h + 0.01, d / 2);
  for (const o of (holes.back || []).filter((q) => !q.y)) add(scene, slab(o.w, 0.004, thick + 0.02, floorPer), floor, o.x, 0.001, -thick / 2); // le sol continue sous les passages
  if (skirting) {
    const m = paint(skirting === true ? "#f6f1e7" : skirting, 0.5), g = [], gaps = (holes.back || []).filter((o) => !o.y).map((o) => [o.x - o.w / 2 - (o.trim || 0), o.x + o.w / 2 + (o.trim || 0)]).sort((a, b) => a[0] - b[0]);
    let c = -w / 2;
    for (const [a, b] of [...gaps, [w / 2, w / 2]]) { if (a > c) g.push([c, a]); c = b; }
    for (const [a, b] of g) add(scene, new THREE.BoxGeometry(b - a, 0.07, 0.012), m, (a + b) / 2, 0.035, 0.006);
    for (const s of [-1, 1]) add(scene, new THREE.BoxGeometry(0.012, 0.07, d), m, s * (w / 2 - 0.006), 0.035, d / 2);
  }
  return { back, w, d, h, thick };
}
/** Fenêtre à petits bois dans le mur gauche (side = -1) ou droit (+1) ; lattice : panneau ajouré */
export function windowAt(scene, r, side, z, y, w, h, { color = "#f7f2e8", cols = 2, rows = 3, sky = "#e8f1fb", power = 10, depth = 0.2, lattice = 0 } = {}) {
  const m = paint(color, 0.45), x = side * (r.w / 2 + depth), g = new THREE.Group(), b = (bw, bh, px, py) => add(g, new THREE.BoxGeometry(0.05, bh, bw), m, 0, py, px);
  b(w, 0.055, 0, -h / 2 + 0.027); b(w, 0.055, 0, h / 2 - 0.027); b(0.055, h, -w / 2 + 0.027, 0); b(0.055, h, w / 2 - 0.027, 0);
  if (lattice) add(g, D.lattice(w - 0.08, h - 0.08, lattice), walnut(), 0, 0, 0, 0, Math.PI / 2, 0);
  else {
    for (let i = 1; i < cols; i++) b(i * 2 === cols ? 0.07 : 0.028, h, -w / 2 + (w * i) / cols, 0);
    for (let j = 1; j < rows; j++) b(w, 0.026, 0, -h / 2 + (h * j) / rows);
  }
  g.position.set(x, y + h / 2, z); scene.add(g);
  add(scene, slab(0.34, 0.035, w + 0.06, 1), paint("#efe9dd", 0.5), side * (r.w / 2 + 0.13), y - 0.0175, z);
  portal(scene, w, h, [side * (r.w / 2 + 0.31), y + h / 2, z], [0, y + h / 2, z], sky, power);
}
/** Boîte à lumière au plafond, assez près du mur du fond pour ne pas se refléter dans les tableaux ni les portes */
export const fill = (scene, r, power = 5, { w = 3.8, d = 1.6, z = 2.45, color = "#fffaf2" } = {}) => portal(scene, w, d, [0, r.h - 0.03, z], [0, 0, z - 0.25], color, power);
/** Passage en arc vers une pièce claire, derrière le mur du fond */
function beyond(scene, r, x, w, floor, floorPer, { wall = "#efe6d8", power = 9, depth = 1.5, side = 1, color = "#fffaf1" } = {}) {
  const W = w + 1.5, z0 = -r.thick;
  add(scene, D.wallPanel(W, r.h, 0.2), plaster(wall), x, 0, z0 - depth);
  add(scene, slab(W, 0.02, depth, floorPer), floor, x, -0.01, z0 - depth / 2);
  add(scene, slab(W, 0.1, depth, 3), plaster("#f4efe5"), x, r.h + 0.05, z0 - depth / 2);
  add(scene, slab(0.1, r.h, depth, 3), plaster("#efe7da"), x - side * (W / 2), r.h / 2, z0 - depth / 2);
  portal(scene, depth * 0.9, r.h * 0.75, [x + side * (W / 2 - 0.02), r.h * 0.5, z0 - depth / 2], [x - side, r.h * 0.45, z0 - depth / 2], color, power);
}

export function camera(pos, look, fov, aspect, shift = [0, 0]) {
  const c = new THREE.PerspectiveCamera(fov, aspect, 0.02, 60);
  c.position.set(...pos); c.lookAt(...look); c.updateMatrixWorld(true);
  applyLens(c, aspect, shift);
  return c;
}
const place = (scene, model, x, y, z, ry = 0) => { const h = new THREE.Group(); h.add(model); h.position.set(x, y, z); h.rotation.y = ry; scene.add(h); return h; };
export const verres = (o) => { const l = []; o.traverse((m) => { if (m.isMesh && m.name === "verre") l.push(m); }); return l; };
const LOOK = { key: 0.84, contrast: 0.3, saturation: 1.05, balance: [0.93, 1, 1.1], vignette: 0.05 };

const rugStripes = () => D.wovenRug("rayures", "#e9e0d0", (x, S) => {
  x.fillStyle = "#b98a5e"; for (const p of [0.07, 0.93]) x.fillRect((p - 0.008) * S, 0, 0.016 * S, S);
  x.fillStyle = "#6b5a4a"; for (const p of [0.1, 0.9]) x.fillRect((p - 0.003) * S, 0, 0.006 * S, S);
  x.strokeStyle = "#b98a5e"; x.lineWidth = S * 0.004; for (const p of [0.135, 0.865]) { x.beginPath(); for (let i = 0; i <= 24; i++) x.lineTo((p + (i % 2 ? 0.014 : -0.014)) * S, (i / 24) * S); x.stroke(); }
});
const rugPlain = (key, field, band) => D.wovenRug(key, field, (x, S) => { x.fillStyle = band; for (const p of [0.05, 0.95]) x.fillRect((p - 0.012) * S, 0, 0.024 * S, S); for (const p of [0.085, 0.915]) x.fillRect((p - 0.003) * S, 0, 0.006 * S, S); });

// ---------- Salon ----------
const SALONS = {
  chaux: { wall: "#f2ede4", floor: () => [D.terracotta(), 1.1], fabric: () => boucle(), cushions: ["#b4633f", "#efe6d6", "#35566b"], rug: rugStripes },
  rouille: { wall: "#e8e2d4", floor: () => [D.limestone(), 1.8], fabric: () => linen("#a9613f", "rouille", { strength: 6 }), cushions: ["#e9dfcd", "#d9a35c", "#e9dfcd"], rug: () => rugPlain("creme", "#e8dfcf", "#b98a5e") },
  olive: { wall: "#f3efe8", floor: () => [D.planks("#c4a078"), 2], fabric: () => linen("#7f8464", "olive", { strength: 6 }), cushions: ["#e8dcc6", "#c07a4a", "#e8dcc6"], rug: () => rugPlain("ecru", "#e6ddcc", "#7f8464") },
  ivoire: { wall: "#efe8dc", floor: () => [D.planks("#b98f63"), 2], fabric: () => boucle("#ece5d8"), cushions: ["#2b2826", "#efe6d6", "#b98a3e"], rug: () => rugPlain("ecru", "#e6ddcc", "#b98a5e") },
  sable: { wall: "#e9dcc6", floor: () => [D.planks("#b98f63"), 2], fabric: () => boucle("#ece5d8"), cushions: ["#4f7a80", "#efe6d6", "#c98f5e"], rug: rugStripes },
};
/**
 * table, art : modèles de produits (facultatifs). look : variante de couleurs.
 * shot : large | table | art
 */
export function salon({ table, art, artY = 1.62, look = "chaux", shot = "large", aspect }) {
  const scene = new THREE.Scene(), L = SALONS[look], [floor, per] = L.floor();
  const r = room(scene, { w: 5, d: 5.6, h: 2.85, floor, floorPer: per, walls: { base: plaster(L.wall) }, holes: { left: [{ z: 1.75, y: 0.62, w: 1.5, h: 1.75 }], back: [{ x: 1.78, y: 0, w: 0.95, h: 2.2, arch: true }] } });
  windowAt(scene, r, -1, 1.75, 0.62, 1.5, 1.75);
  beyond(scene, r, 1.8, 0.95, floor, per);
  D.oliveTree(scene, 1.95, -0.98, { h: 1.85, seed: 8 });
  const [a, b, c] = L.cushions.map((q) => linen(q, `c${q}`));
  D.sofa(scene, -0.35, 0.62, 0, { w: 2.35, fabric: L.fabric(), pillows: [[-0.78, 0.05, 0.46, a, 0.06, 0.16], [-0.46, 0.14, 0.4, b, -0.1, 0.05], [0.8, 0.05, 0.46, c, -0.07, -0.18]] });
  D.rug(scene, -0.3, 1.95, 2.5, 1.75, L.rug());
  D.sideTable(scene, -1.92, 0.5, 0.23, 0.5);
  D.tableLamp(scene, -1.97, 0.5, 0.47, { body: ceramic("#d9cfbd", 0.3), h: 0.5, shade: 0.18 });
  D.basket(scene, 1.28, 0.42, 0.2, 0.34);
  const glass = [];
  if (table) { place(scene, table, shot === "table" ? -0.25 : -0.3, 0, 1.88); glass.push({ key: "table", meshes: verres(table) }); }
  if (art) { place(scene, art, -0.35, artY, 0.001); glass.push({ key: "art", meshes: verres(art) }); }
  sun(scene, [-5.2, 4.0, 2.2]);
  fill(scene, r);
  const cams = {
    large: [[0.1, 1.5, 5.2], [0.1, 1.5, 0], 34, [0, 0.225]],
    table: [[0.75, 1.5, 4.15], [-0.18, 0.5, 1.6], 33, [0, 0]],
    art: [[-0.2, 1.46, 3.9], [-0.2, 1.46, 0], 35, [0, 0.03]],
  }[shot];
  return { scene, camera: camera(cams[0], cams[1], cams[2], aspect, cams[3]), glass, room: r, look: LOOK };
}

// ---------- Salle à manger ----------
export function manger({ table, art, aspect }) {
  const scene = new THREE.Scene(), floor = D.limestone();
  const r = room(scene, { w: 5.4, d: 6.4, h: 2.9, floor, floorPer: 1.8, walls: { base: plaster("#f3eee5") }, holes: { right: [{ z: 2.3, y: 0.5, w: 1.9, h: 1.9 }], back: [{ x: -1.75, y: 0, w: 1.15, h: 2.35, arch: true }] } });
  windowAt(scene, r, 1, 2.3, 0.5, 1.9, 1.9, { cols: 3, rows: 3 });
  beyond(scene, r, -1.75, 1.15, floor, 1.8, { side: -1, wall: "#c98a63", power: 10 });
  D.oliveTree(scene, -1.55, -1.0, { h: 1.95, seed: 21, pot: "#e3dccd" });
  // buffet
  const sb = new THREE.Group(), w = walnut();
  add(sb, soft(1.7, 0.6, 0.42, 0.012, 0, 6, 0.9), w, 0, 0.46, 0);
  for (const x of [-0.425, 0, 0.425]) add(sb, new THREE.BoxGeometry(0.004, 0.54, 0.004), paint("#3c2818", 0.7), x, 0.46, 0.211);
  for (const x of [-0.5, -0.36, 0.36, 0.5]) add(sb, new THREE.SphereGeometry(0.012, 20, 14), metal("#b8935a", 0.3), x, 0.5, 0.222);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(sb, rod(0.018, 0.013, 0.17, 14), w, sx * 0.75, 0.085, sz * 0.15);
  sb.position.set(1.1, 0, 0.24); scene.add(sb);
  D.vase(scene, "jarre", 0.55, 0.76, 0.24, clay("#c17a52"), 0.9); D.oliveBranches(scene, 0.55, 0.76, 0.24, { len: 0.55, neck: 0.3, seed: 12 });
  D.vase(scene, "boule", 0.86, 0.76, 0.2, ceramic("#e9e2d4", 0.3), 0.9);
  D.books(scene, 1.6, 0.76, 0.24, 0.2, [[0.24, 0.18, 0.03, "#8c4a30"], [0.22, 0.17, 0.024, "#d8cbb2"], [0.2, 0.15, 0.028, "#3d5a66"]]);
  D.vase(scene, "bouteille", 1.62, 0.842, 0.24, ceramic("#3f6470", 0.2), 0.62);
  const z = 2.35, glass = [], W = table.s.w / 100, dd = table.s.d / 100, n = W >= 1.8 ? 3 : 2, wo = oak();
  place(scene, table.object, 0, 0, z); glass.push({ key: "table", meshes: verres(table.object) });
  for (let i = 0; i < n; i++) { const x = -W / 2 + (W / n) * (i + 0.5); D.chair(scene, x, z - dd / 2 - 0.16, 0, wo); D.chair(scene, x + (i === 1 ? 0.02 : 0), z + dd / 2 + (i === 2 ? 0.3 : 0.18), Math.PI + (i === 2 ? 0.25 : 0), wo); }
  D.pendant(scene, -0.1, 1.72, z, r.h, { r: 0.42, h: 0.34 });
  D.bowl(scene, -0.12, 0.756, z - 0.04, 0.15, ceramic("#f1ebdf", 0.3), "#e08a2c");
  if (art) { place(scene, art, 1.1, 1.72, 0.001); glass.push({ key: "art", meshes: verres(art) }); }
  sun(scene, [4.6, 3.9, 3.3]);
  fill(scene, r, 4.5, { z: 3.2, d: 2 });
  return { scene, camera: camera([-0.95, 1.9, 6.1], [0.02, 1.02, 2.1], 34, aspect, [0, 0]), glass, room: r, look: LOOK };
}

// ---------- Salle de bain ----------
/** kind : fixe (paroi walk-in) ou coulissante (porte de niche) */
export function bain({ shower, kind = "fixe", aspect }) {
  const scene = new THREE.Scene(), slide = kind === "coulissante", W = shower.s.w / 100;
  const floor = slide ? D.limestone() : D.terracotta(), per = slide ? 1.8 : 1, tile = slide ? D.bejmat("#dfe3d6", "sauge") : D.bejmat();
  const w = slide ? 4.2 : 3.9, x0 = -w / 2, zP = slide ? 0.92 : 0.8 + shower.p.model.thickness / 2000 + 0.01;
  const r = room(scene, { w, d: 5.2, h: 2.75, floor, floorPer: per, walls: { base: plaster("#f4f0e8") }, holes: { right: [{ z: 1.9, y: 0.95, w: 1.1, h: 1.35 }] }, skirting: false });
  windowAt(scene, r, 1, 1.9, 0.95, 1.1, 1.35, { cols: 2, rows: 2, power: 12 });
  // zone de douche carrelée
  const zone = slide ? W : 1.55, side = zP + (slide ? 0.06 : 0.35), tray = slide ? zP : zP + 0.02;
  add(scene, D.wallPanel(zone, 2.75, 0.02, [], 0.8), tile, x0 + zone / 2, 0, 0.02);
  add(scene, D.wallPanel(side, 2.75, 0.02, [], 0.8), tile, x0 + 0.02, 0, side / 2, 0, Math.PI / 2);
  if (slide) { add(scene, slab(0.12, 2.75, zP + 0.1, 3), plaster("#f4f0e8"), x0 + W + 0.07, 1.375, (zP + 0.1) / 2); add(scene, D.wallPanel(zP, 2.75, 0.01, [], 0.8), tile, x0 + W, 0, zP / 2, 0, -Math.PI / 2); }
  add(scene, slab(zone, 0.012, tray, 0.6), D.bejmat("#e4ddcf", "bac"), x0 + zone / 2, 0.006, tray / 2);
  // pomme de douche et mitigeur
  const chrome = metal("#e4e7ea", 0.1), sx = x0 + (slide ? W * 0.5 : 1.12);
  add(scene, rod(0.01, 0.01, 0.36, 16), chrome, sx, 2.18, 0.2, Math.PI / 2); add(scene, rod(0.125, 0.125, 0.012, 64), chrome, sx, 2.15, 0.36);
  add(scene, rod(0.008, 0.008, 1.05, 14), chrome, sx, 1.66, 0.045); add(scene, soft(0.28, 0.05, 0.055, 0.02, 0, 8, 1), chrome, sx, 1.1, 0.05); add(scene, rod(0.022, 0.022, 0.03, 28), chrome, sx, 2.18, 0.03, Math.PI / 2);
  // meuble vasque
  const vx = slide ? 1.05 : 0.95, vw = slide ? 1.2 : 1.3, g = new THREE.Group(), wd = oak();
  add(g, soft(vw, 0.05, 0.5, 0.012, 0, 6, 0.9), wd, 0, 0.8, 0); add(g, soft(vw, 0.03, 0.46, 0.01, 0, 6, 0.9), wd, 0, 0.28, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) add(g, rod(0.022, 0.018, 0.8, 18), wd, a * (vw / 2 - 0.06), 0.4, b * 0.18);
  add(g, D.lathe([[0.001, 0], [0.11, 0], [0.15, 0.02], [0.2, 0.09], [0.215, 0.14], [0.207, 0.14], [0.19, 0.09], [0.14, 0.03], [0.001, 0.02]]), ceramic("#f7f5f0", 0.16), 0.05, 0.825, 0.02);
  add(g, rod(0.012, 0.012, 0.16, 18), chrome, 0.05, 1.12, -0.18, Math.PI / 2); add(g, rod(0.011, 0.011, 0.06, 18), chrome, 0.05, 1.09, -0.1);
  D.towels(g, -0.3, 0.295, 0.02, [[0.38, 0.28, "#efe8da"], [0.37, 0.28, "#c88a63"], [0.36, 0.27, "#efe8da"]]);
  const before = g.children.length; D.basket(g, 0.36, 0, 0.14, 0.2); g.children.slice(before).forEach((m) => { m.position.y = 0.295; });
  D.vase(g, "pichet", -0.46, 0.825, 0.02, ceramic("#e8e0d0", 0.35), 0.8); D.oliveBranches(g, -0.46, 0.825, 0.02, { len: 0.34, neck: 0.24, seed: 9, n: 4 });
  g.position.set(vx, 0, 0.28); scene.add(g);
  add(scene, D.lathe([[0.001, 0], [0.33, 0], [0.33, 0.012], [0.001, 0.012]], 96, false), new THREE.MeshPhysicalMaterial({ color: "#eef2f3", metalness: 1, roughness: 0.01, side: THREE.DoubleSide }), vx + 0.05, 1.62, 0.02, Math.PI / 2);
  add(scene, new THREE.TorusGeometry(0.335, 0.012, 16, 96), walnut(), vx + 0.05, 1.62, 0.028);
  const tx = slide ? 0.1 : -0.12, tz = slide ? 1.75 : 1.65;
  D.stool(scene, tx, tz, 0.45); D.towels(scene, tx, 0.45, tz, [[0.26, 0.22, "#efe8da"]]);
  D.rug(scene, slide ? -0.9 : 0.9, slide ? 1.65 : 1.35, 1.0, 0.62, rugPlain("bain", "#ebe3d5", "#b98a5e"));
  if (slide) place(scene, shower.object, x0 + W / 2, 0, zP); else { place(scene, shower.object, x0 + W / 2 + 0.035, 0.012, zP); D.bigLeaf(scene, 1.62, 1.25, { h: 1.35, n: 8, seed: 5 }); }
  sun(scene, [4.4, 3.6, 2.6], 56000);
  fill(scene, r, 4.4, { w: 3 });
  const c = slide ? [[-0.35, 1.4, 5.0], [-0.78, 1.4, 0], 33] : [[-0.3, 1.4, 4.95], [-0.72, 1.4, 0], 32];
  return { scene, camera: camera(c[0], c[1], c[2], aspect, [0, 0.13]), glass: [{ key: "verre", meshes: verres(shower.object) }], room: r, look: LOOK };
}

// ---------- Entrée ----------
export function entree({ door, aspect }) {
  const scene = new THREE.Scene(), floor = D.cement(), W = door.s.w / 100, H = door.s.h / 100, hw = W + 0.012, hh = H + 0.016, hx = 0.1;
  const r = room(scene, { w: 4.4, d: 5.2, h: 2.8, floor, floorPer: 1, walls: { base: plaster("#f5f1e9") }, holes: { left: [{ z: 1.35, y: 1.0, w: 1.1, h: 1.35 }], back: [{ x: hx, y: 0, w: hw, h: hh, trim: 0.07 }] } });
  windowAt(scene, r, -1, 1.35, 1.0, 1.1, 1.35, { lattice: 0.11, power: 12 });
  const m = paint("#f8f4ec", 0.4);
  for (const s of [-1, 1]) add(scene, soft(0.07, hh + 0.07, 0.05, 0.008, 0, 4, 1), m, hx + s * (hw / 2 + 0.035), (hh + 0.07) / 2, 0.02);
  add(scene, soft(hw + 0.14, 0.07, 0.05, 0.008, 0, 4, 1), m, hx, hh + 0.035, 0.02);
  add(scene, slab(hw, hh, 0.02, 1), paint("#1d2224", 0.9), hx, hh / 2, -0.28);
  place(scene, door.object, hx, 0, -0.04);
  // banc, coussin, patères, chapeau, panier
  const wd = walnut(), bx = -1.32;
  add(scene, soft(1.0, 0.05, 0.36, 0.015, 0, 6, 0.9), wd, bx, 0.44, 0.3);
  for (const a of [-1, 1]) for (const b of [-1, 1]) add(scene, rod(0.02, 0.015, 0.42, 16), wd, bx + a * 0.42, 0.21, 0.3 + b * 0.12);
  add(scene, soft(0.94, 0.06, 0.34, 0.028, 0.008, 12, 0.25), linen("#e6dac4", "banc"), bx, 0.495, 0.3);
  add(scene, D.pillow(0.42, 0.42, 0.15, 5), linen("#35566b", "indigo"), bx - 0.2, 0.71, 0.2, -0.28, 0.12, 0.04);
  D.basket(scene, bx + 0.18, 0.34, 0.15, 0.26);
  for (const x of [-0.28, 0.02, 0.32]) add(scene, rod(0.013, 0.013, 0.07, 16), wd, bx + x, 1.55, 0.035, Math.PI / 2);
  add(scene, D.worldUV(D.lathe([[0.001, 0.1], [0.06, 0.1], [0.085, 0.085], [0.092, 0.03], [0.1, 0.012], [0.2, 0], [0.2, 0.006], [0.1, 0.02], [0.001, 0.11]], 72), 0.2), straw("#d3b27a"), bx + 0.02, 1.47, 0.045, Math.PI / 2 - 0.12);
  D.oliveTree(scene, 1.45, 0.62, { h: 1.95, seed: 34 });
  D.rug(scene, 0.1, 1.75, 0.95, 2.3, rugPlain("couloir", "#e4d8c3", "#a35a3a"));
  sun(scene, [-3.1, 1.75, 3.0], 90000); // soleil rasant : le claustra dessine le mur
  fill(scene, r, 5.5, { w: 3.2 });
  return { scene, camera: camera([0.28, 1.4, 5.0], [0.07, 1.4, 0], 33, aspect, [0, 0.1]), glass: [{ key: "verre", meshes: verres(door.object) }], room: r, look: LOOK };
}

// ---------- Chambre (porte en applique) ----------
export function chambre({ door, aspect }) {
  const scene = new THREE.Scene(), floor = D.planks("#c09a6c"), W = door.s.w / 100, H = door.s.h / 100, hx = 0.35, t = door.p.model.thickness / 1000;
  const r = room(scene, { w: 5, d: 5.6, h: 2.85, floor, floorPer: 2, walls: { base: plaster("#f1ece2"), back: plaster("#e6cfb0") }, holes: { left: [{ z: 2.0, y: 0.6, w: 1.4, h: 1.7 }], back: [{ x: hx, y: 0, w: W - 0.06, h: H - 0.04 }] } });
  windowAt(scene, r, -1, 2.0, 0.6, 1.4, 1.7);
  add(scene, slab(W, H, 0.02, 1), paint("#2a2622", 0.9), hx, H / 2, -0.28);
  place(scene, door.object, hx, 0, t / 2 + 0.035 + 0.034);
  // lit
  const g = new THREE.Group(), white = linen("#f3eee4", "drap", { coarse: 80, strength: 3 }), sand = linen("#c9a27a", "plaid", { strength: 8 });
  add(g, soft(1.5, 0.2, 2.0, 0.03, 0, 8, 0.9), walnut(), 0, 0.2, 0); add(g, soft(1.46, 0.24, 1.96, 0.08, 0.01, 16, 0.25), white, 0, 0.41, 0);
  add(g, D.cloth((u, v) => { const a = (u - 0.5) * 2, x = a * 0.86, over = Math.max(0, Math.abs(x) - 0.74); return [Math.sign(a) * Math.min(Math.abs(x), 0.745 + over * 0.1), 0.565 - over * 2.6 + 0.016 * Math.sin(v * 13 + a * 3) + 0.012 * Math.sin(a * 11 + v * 5) + 0.02 * (1 - Math.abs(a)), -0.45 + v * 1.45]; }, 60, 50, 0.25, [1.6, 1.45]), white);
  add(g, D.cloth((u, v) => { const a = (u - 0.5) * 2, x = a * 0.95, over = Math.max(0, Math.abs(x) - 0.755); return [Math.sign(a) * Math.min(Math.abs(x), 0.765 + over * 0.08), 0.6 - over * 2.1 + 0.01 * Math.sin(v * 17 + a * 4), 0.35 + v * 0.6 + 0.01 * Math.sin(a * 9)]; }, 60, 26, 0.25, [1.7, 0.6]), sand);
  for (const s of [-1, 1]) { add(g, D.pillow(0.66, 0.46, 0.2, 11 + s), white, s * 0.36, 0.72, -0.78, -0.5, s * 0.05); add(g, D.pillow(0.44, 0.44, 0.16, 15 + s), linen(s > 0 ? "#b4633f" : "#e6dac4", s > 0 ? "c#b4633f" : "banc"), s * 0.3, 0.72, -0.56, -0.5, -s * 0.12, s * 0.06); }
  add(g, soft(1.6, 0.95, 0.07, 0.03, 0, 8, 0.2), straw("#c7a06a"), 0, 0.6, -1.03);
  g.position.set(1.98, 0, 1.12); scene.add(g);
  D.sideTable(scene, -1.62, 0.36, 0.2, 0.48); D.vase(scene, "jarre", -1.62, 0.48, 0.36, ceramic("#efe8da", 0.35), 0.85); D.oliveBranches(scene, -1.62, 0.48, 0.36, { len: 0.6, neck: 0.28, seed: 31 });
  D.rug(scene, 0.1, 2.15, 2.3, 1.5, rugStripes());
  D.basket(scene, -1.98, 0.95, 0.2, 0.36);
  sun(scene, [-5, 3.7, 2.6], 60000);
  fill(scene, r, 4.6);
  return { scene, camera: camera([-0.35, 1.42, 5.35], [0.05, 1.42, 0], 33, aspect, [0, 0.12]), glass: [{ key: "verre", meshes: verres(door.object) }], room: r, look: LOOK };
}

// ---------- Bureau / console ----------
/** kind : bureau (tableau portrait) ou console (tableau carré) */
export function bureau({ art, artY = 1.62, kind = "bureau", aspect }) {
  const scene = new THREE.Scene(), cons = kind === "console", floor = cons ? D.terracotta() : D.planks("#c9a67c");
  const r = room(scene, { w: 4.4, d: 5, h: 2.8, floor, floorPer: cons ? 1 : 2, walls: { base: plaster("#f3efe7"), back: plaster(cons ? "#d9b394" : "#dfe3dd") }, holes: { left: [{ z: 1.6, y: 0.7, w: 1.4, h: 1.6 }] } });
  windowAt(scene, r, -1, 1.6, 0.7, 1.4, 1.6);
  const wd = cons ? walnut() : oak(), g = new THREE.Group(), top = cons ? 0.82 : 0.75, tw = cons ? 1.5 : 1.55, td = cons ? 0.36 : 0.62;
  add(g, soft(tw, 0.035, td, 0.01, 0, 6, 0.9), wd, 0, top - 0.0175, 0);
  for (const s of [-1, 1]) for (const k of [-1, 1]) add(g, rod(0.021, 0.016, top - 0.03, 18), wd, s * (tw / 2 - 0.1), (top - 0.03) / 2, k * (td / 2 - 0.07), k * 0.06, 0, -s * 0.06);
  add(g, soft(tw - 0.22, 0.07, 0.018, 0.005, 0, 4, 0.9), wd, 0, top - 0.07, -td / 2 + 0.07);
  g.position.set(0, 0, td / 2 + 0.03); scene.add(g);
  if (cons) {
    D.tableLamp(scene, -0.52, top, 0.22, { body: ceramic("#efe7d8", 0.3), h: 0.52, shade: 0.17 });
    D.vase(scene, "jarre", 0.48, top, 0.2, ceramic("#2f5a63", 0.22), 0.85); D.oliveBranches(scene, 0.48, top, 0.2, { len: 0.5, neck: 0.28, seed: 44, n: 5 });
    D.bowl(scene, 0.02, top, 0.2, 0.12, clay("#e9e1d2"), "#d9772f");
    D.basket(scene, -0.42, 0.22, 0.17, 0.3); D.books(scene, 0.34, 0.0, 0.22, 0.1, [[0.3, 0.22, 0.04, "#a35a3a"], [0.28, 0.2, 0.035, "#e2d6c0"], [0.26, 0.2, 0.03, "#54655a"], [0.24, 0.18, 0.03, "#d3b07a"]]);
    D.bigLeaf(scene, 1.45, 0.5, { h: 1.6, n: 9, seed: 12 });
  } else {
    D.tableLamp(scene, -0.6, top, 0.24, { body: ceramic("#b4633f", 0.3), h: 0.48, shade: 0.16 });
    D.books(scene, 0.5, top, 0.2, 0.15, [[0.26, 0.19, 0.032, "#2f5a63"], [0.24, 0.18, 0.026, "#e2d6c0"], [0.22, 0.17, 0.03, "#b98a5e"]]);
    D.vase(scene, "pichet", 0.5, top + 0.088, 0.2, ceramic("#f1ebdf", 0.35), 0.6);
    add(scene, soft(0.3, 0.012, 0.21, 0.004, 0, 4, 1), paint("#e9dfcb", 0.9), -0.05, top + 0.006, 0.42, 0, 0.12); add(scene, rod(0.0035, 0.0035, 0.15, 10), paint("#8a5a37", 0.5), 0.06, top + 0.016, 0.42, 0, 0.6, Math.PI / 2);
    D.vase(scene, "boule", -0.28, top, 0.16, clay("#c98a63"), 0.5);
    D.chair(scene, -0.02, 0.98, Math.PI + 0.35, oak());
    D.oliveTree(scene, 1.45, 0.55, { h: 1.8, seed: 52, pot: "#e3dccd" });
    D.basket(scene, -1.2, 0.4, 0.18, 0.32);
  }
  D.rug(scene, 0, 1.7, 1.9, 1.3, cons ? rugPlain("creme", "#e8dfcf", "#b98a5e") : rugPlain("ecru", "#e6ddcc", "#7f8464"));
  place(scene, art, 0, artY, 0.001);
  sun(scene, [-4.8, 3.9, 2.4], 56000);
  fill(scene, r, 4.4, { w: 3.2 });
  return { scene, camera: camera([0.22, 1.42, 4.7], [0.06, 1.42, 0], 27, aspect, [0, 0.02]), glass: [{ key: "verre", meshes: verres(art) }], room: r, look: LOOK };
}

// ---------- Coin jeu ----------
export function jeu({ board, pieces, aspect }) {
  const scene = new THREE.Scene(), floor = D.terracotta(), w = walnut(), R = 0.46, h = 0.4, cz = 1.6;
  const r = room(scene, { w: 4.6, d: 5, h: 2.8, floor, floorPer: 1.1, walls: { base: plaster("#f1ebe0") }, holes: { left: [{ z: 1.5, y: 0.5, w: 1.6, h: 1.8 }] } });
  windowAt(scene, r, -1, 1.5, 0.5, 1.6, 1.8, { cols: 3, rows: 3, power: 11 });
  D.rug(scene, 0, 1.6, 2.6, 2.0, rugStripes());
  add(scene, D.worldUV(D.lathe([[0.001, h - 0.04], [R * 0.97, h - 0.04], [R, h - 0.028], [R, h - 0.01], [R * 0.985, h], [0.001, h]], 96, false), 1.5), w, 0, 0, cz);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283 + 0.3; add(scene, rod(0.03, 0.022, h - 0.03, 20), w, Math.cos(a) * 0.3, (h - 0.04) / 2, cz + Math.sin(a) * 0.3, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); }
  place(scene, board.object, -0.08, h, cz + 0.02, -0.16);
  D.teaSet(scene, 0.31, h, cz - 0.16, { ry: 0.5, glasses: 2 });
  const pouf = (x, z, m, q = 0.3) => add(scene, D.worldUV(D.lathe([[0.001, 0], [q * 0.82, 0.004], [q, 0.07], [q * 1.04, 0.16], [q * 0.98, 0.27], [q * 0.8, 0.325], [q * 0.4, 0.338], [0.001, 0.335]]), 0.25), m, x, 0.012, z);
  pouf(-0.86, cz - 0.28, linen("#a9613f", "rouille", { strength: 6 })); pouf(0.82, cz + 0.42, linen("#35566b", "indigo"));
  D.oliveTree(scene, 1.3, 0.6, { h: 1.7, seed: 61 });
  D.sofa(scene, -0.5, 0.46, 0, { w: 2.1, d: 0.85, fabric: boucle(), pillows: [[-0.66, 0.02, 0.42, linen("#e6dac4", "banc"), 0.05, 0.15], [0.66, 0.02, 0.44, linen("#b4633f", "c#b4633f"), -0.05, -0.15]] });
  sun(scene, [-4.6, 3.4, 1.4], 60000);
  fill(scene, r, 4.4, { w: 3.2 });
  const c = pieces ? [[0.4, 1.0, 2.85], [-0.05, 0.45, cz], 25] : [[0.46, 1.18, 2.85], [-0.03, 0.42, cz], 26];
  return { scene, camera: camera(c[0], c[1], c[2], aspect), glass: [{ key: "verre", meshes: verres(board.object) }], room: r, look: LOOK };
}

// ---------- Studio clair (vignettes et détails) ----------
/** Murs du studio, vus seulement dans les reflets : sans eux, le chrome reflète du noir */
let walls = null;
function studioWalls() {
  if (walls) return walls;
  const W = 64, H = 64, d = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = y / (H - 1), band = Math.exp(-(((v - 0.47) / 0.035) ** 2)), side = 0.85 + 0.15 * Math.cos((x / W) * Math.PI * 4), g = (0.55 + 0.6 * v) * side * (1 - 0.72 * band); // v = 0 : sol, 1 : plafond
    d.set([g * 0.98, g, g * 1.02, 1], (y * W + x) * 4);
  }
  walls = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType);
  walls.mapping = THREE.EquirectangularReflectionMapping; walls.magFilter = walls.minFilter = THREE.LinearFilter; walls.needsUpdate = true;
  return walls;
}
/** Fond gris très clair, grandes boîtes à lumière. */
export function studio({ p, object }, { pos, look, fov, aspect = 1, shift, backdrop = "#eef0f0" }) {
  const scene = new THREE.Scene(), wall = p.placement === "wall", bg = new THREE.MeshPhysicalMaterial({ color: backdrop, roughness: 1 });
  let held;
  scene.environment = studioWalls();
  if (wall) { add(scene, new THREE.PlaneGeometry(16, 10), bg); held = place(scene, object, 0, 0, 0.0005); }
  else {
    // sol et mur reliés par une courbe, sans ligne d'horizon
    const R = 1.6, zb = -2.6, prof = [[9, 0]];
    for (let i = 0; i <= 24; i++) { const a = ((i / 24) * Math.PI) / 2; prof.push([zb - Math.sin(a) * R, R - Math.cos(a) * R]); }
    prof.push([zb - R, 9]);
    bg.side = THREE.DoubleSide;
    add(scene, D.cloth((u, v) => { const k = Math.min(prof.length - 1, Math.round(v * (prof.length - 1))); return [(u - 0.5) * -22, prof[k][1], prof[k][0]]; }, 1, prof.length - 1, 1), bg);
    held = place(scene, object, 0, 0.0005, 0);
  }
  portal(scene, 3.2, 3.2, [-3.6, 4.0, 3.2], [0, wall ? 0 : 0.5, 0], "#ffffff", 7.5);
  portal(scene, 2.2, 3.4, [4.2, 2.6, 2.4], [0, wall ? 0 : 0.6, 0], "#f4f8ff", 2.6);
  portal(scene, 4.5, 2.4, [0, 4.6, -0.4], [0, 0, 0.2], "#ffffff", 3.2);
  return { scene, camera: camera(pos, look, fov, aspect, shift), glass: [{ key: "verre", meshes: verres(object) }], plate: held, look: { contrast: 0.14, saturation: 1.04, vignette: 0, backdrop: 0.942 } };
}
