// Modèles 3D des produits Zarkesh, construits à partir de leurs dimensions réelles (mètres).
// Le verre imprimé utilise le matériau nommé « verre-imprime » : le site le retrouve par ce nom
// pour appliquer l'image d'un client.
import * as THREE from "three";
import { FRAME } from "./print.js";

const M = (cm) => cm / 100;

export function printMaterial(texture) {
  return new THREE.MeshPhysicalMaterial({
    name: "verre-imprime",
    map: texture,
    roughness: 0.18,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
}

function edgeMaterial() {
  return new THREE.MeshPhysicalMaterial({ name: "chant-verre", color: 0xcfe2db, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 });
}

const FINISH = {
  chrome: () => new THREE.MeshStandardMaterial({ name: "metal-chrome", color: 0xe6e9ec, metalness: 1, roughness: 0.14 }),
  noir: () => new THREE.MeshStandardMaterial({ name: "metal-noir", color: 0x1e1e20, metalness: 0.5, roughness: 0.46 }),
  laiton: () => new THREE.MeshStandardMaterial({ name: "metal-laiton", color: 0xb8955a, metalness: 1, roughness: 0.3 }),
};

// ---------- Formes ----------
function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * Panneau de verre imprimé (dans le plan XY, épaisseur selon Z, centré).
 * uv : [u0, v0, u1, v1] portion de l'image imprimée sur ce panneau.
 */
export function glassPanel(w, h, t, mats, { uv = [0, 0, 1, 1], round = false, radius = 0.004 } = {}) {
  let shape;
  if (round) {
    shape = new THREE.Shape();
    shape.absarc(0, 0, w / 2, 0, Math.PI * 2, false);
  } else {
    shape = roundedRect(w, h, Math.min(radius, w / 4, h / 4));
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: round ? 96 : 4 });
  geo.translate(0, 0, -t / 2);
  const pos = geo.attributes.position, uvA = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + w / 2) / w, v = (pos.getY(i) + h / 2) / h;
    uvA.setXY(i, uv[0] + u * (uv[2] - uv[0]), uv[1] + v * (uv[3] - uv[1]));
  }
  const mesh = new THREE.Mesh(geo, [mats.print, mats.edge]);
  mesh.name = "verre";
  return mesh;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function cyl(r, h, mat, seg = 24) {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
}

// ---------- Tables ----------
function tableRect(g, s, t, mats) {
  const W = M(s.w), D = M(s.d), H = M(s.h);
  const top = glassPanel(W, D, t, mats);
  top.rotation.x = -Math.PI / 2;
  top.position.y = H - t / 2;
  g.add(top);
  const tube = 0.03, y1 = H - t;
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - 0.13);
    const zd = D / 2 - 0.07;
    for (const sz of [-1, 1]) g.add(box(tube, y1, tube, mats.metal, x, y1 / 2, sz * zd));
    g.add(box(tube, tube, zd * 2 + tube, mats.metal, x, y1 - tube / 2, 0));
    g.add(box(tube, tube, zd * 2 + tube, mats.metal, x, tube / 2, 0));
  }
}

function tableRound(g, s, t, mats) {
  const D = M(s.w), H = M(s.h);
  const top = glassPanel(D, D, t, mats, { round: true });
  top.rotation.x = -Math.PI / 2;
  top.position.y = H - t / 2;
  g.add(top);
  const y1 = H - t;
  const plate = cyl(0.15, 0.012, mats.metal, 48); plate.position.y = y1 - 0.006; g.add(plate);
  const col = cyl(0.038, y1 - 0.03, mats.metal, 32); col.position.y = (y1 - 0.03) / 2 + 0.015; g.add(col);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.016, 64), mats.metal);
  foot.position.y = 0.008; g.add(foot);
}

function tableDining(g, s, t, mats) {
  const W = M(s.w), D = M(s.d), H = M(s.h);
  const top = glassPanel(W, D, t, mats);
  top.rotation.x = -Math.PI / 2;
  top.position.y = H - t / 2;
  g.add(top);
  const y1 = H - t, leg = 0.055, ix = W / 2 - 0.12, iz = D / 2 - 0.1;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(leg, y1, leg, mats.metal, sx * ix, y1 / 2, sz * iz));
  const ap = 0.08, th = 0.022;
  for (const sz of [-1, 1]) g.add(box(ix * 2, ap, th, mats.metal, 0, y1 - ap / 2, sz * (iz + leg / 2 - th / 2)));
  for (const sx of [-1, 1]) g.add(box(th, ap, iz * 2, mats.metal, sx * (ix + leg / 2 - th / 2), y1 - ap / 2, 0));
}

// ---------- Douche ----------
function showerFixed(g, s, t, mats) {
  const W = M(s.w), H = M(s.h);
  const panel = glassPanel(W, H, t, mats);
  panel.position.y = H / 2 + 0.01;
  g.add(panel);
  // profilé mural sur le bord gauche
  g.add(box(0.022, H, t + 0.022, mats.metal, -W / 2 - 0.006, H / 2 + 0.01, 0));
  // barre de stabilisation : du haut du verre vers le mur d'en face
  const L = 0.8, bx = -W / 2 + W * 0.62, by = H - 0.02;
  const bar = cyl(0.009, L, mats.metal, 20);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(bx, by, -L / 2 - t / 2 - 0.01);
  g.add(bar);
  g.add(box(0.05, 0.035, t + 0.03, mats.metal, bx, by, 0));
  const plate = cyl(0.026, 0.01, mats.metal, 32);
  plate.rotation.x = Math.PI / 2;
  plate.position.set(bx, by, -L - t / 2 - 0.01);
  g.add(plate);
}

function showerSliding(g, s, t, mats) {
  const W = M(s.w), H = M(s.h);
  const half = W / 2 + 0.03;
  const fixed = glassPanel(half, H, t, mats, { uv: [0, 0, half / W, 1] });
  fixed.position.set(-W / 2 + half / 2, H / 2 + 0.01, -0.02);
  g.add(fixed);
  const slide = glassPanel(half, H, t, mats, { uv: [1 - half / W, 0, 1, 1] });
  slide.position.set(W / 2 - half / 2, H / 2 + 0.01, 0.02);
  g.add(slide);
  const rail = cyl(0.013, W + 0.04, mats.metal, 24);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, H + 0.06, 0.02);
  g.add(rail);
  for (const sx of [-1, 1]) g.add(box(0.03, 0.05, 0.07, mats.metal, sx * (W / 2 + 0.02), H + 0.06, -0.005));
  for (const k of [0.15, 0.85]) {
    const x = W / 2 - half + half * k;
    g.add(box(0.035, 0.07, 0.02, mats.metal, x, H + 0.025, 0.02));
    const wheel = cyl(0.022, 0.012, mats.metal, 24);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, H + 0.06, 0.035);
    g.add(wheel);
  }
  for (const sz of [-1, 1]) {
    const h = cyl(0.01, 0.32, mats.metal, 16);
    h.position.set(W / 2 - 0.09, 1.05, 0.02 + sz * (t / 2 + 0.03));
    g.add(h);
    for (const dy of [-0.13, 0.13]) {
      const st = cyl(0.006, 0.03, mats.metal, 12);
      st.rotation.x = Math.PI / 2;
      st.position.set(W / 2 - 0.09, 1.05 + dy, 0.02 + sz * (t / 2 + 0.015));
      g.add(st);
    }
  }
}

// ---------- Portes ----------
function doorHinged(g, s, t, mats) {
  const W = M(s.w), H = M(s.h);
  const panel = glassPanel(W, H, t, mats);
  panel.position.y = H / 2 + 0.008;
  g.add(panel);
  for (const y of [0.25, H - 0.22]) g.add(box(0.1, 0.065, t + 0.024, mats.metal, -W / 2 + 0.05, y, 0));
  for (const sz of [-1, 1]) {
    const rose = cyl(0.026, 0.012, mats.metal, 32);
    rose.rotation.x = Math.PI / 2;
    rose.position.set(W / 2 - 0.07, 1.05, sz * (t / 2 + 0.006));
    g.add(rose);
    const neck = cyl(0.009, 0.05, mats.metal, 16);
    neck.rotation.x = Math.PI / 2;
    neck.position.set(W / 2 - 0.07, 1.05, sz * (t / 2 + 0.035));
    g.add(neck);
    g.add(box(0.13, 0.018, 0.02, mats.metal, W / 2 - 0.07 - 0.06, 1.05, sz * (t / 2 + 0.06)));
  }
  g.add(box(0.15, 0.07, t + 0.024, mats.metal, W / 2 - 0.09, 0.09, 0));
}

function doorBarn(g, s, t, mats) {
  const W = M(s.w), H = M(s.h);
  const panel = glassPanel(W, H, t, mats);
  panel.position.y = H / 2 + 0.012;
  g.add(panel);
  const railY = H + 0.09, railZ = -t / 2 - 0.035;
  const x0 = -W * 1.5 - 0.06, x1 = W / 2 + 0.06;
  g.add(box(x1 - x0, 0.042, 0.008, mats.metal, (x0 + x1) / 2, railY, railZ));
  for (const x of [x0 + 0.08, (x0 + x1) / 2, x1 - 0.08]) {
    const sp = cyl(0.012, 0.03, mats.metal, 16);
    sp.rotation.x = Math.PI / 2;
    sp.position.set(x, railY, railZ - 0.019);
    g.add(sp);
  }
  for (const x of [-W / 2 + 0.14, W / 2 - 0.14]) {
    g.add(box(0.03, 0.19, 0.006, mats.metal, x, H + 0.012 + 0.04, -t / 2 - 0.004));
    const wheel = cyl(0.042, 0.014, mats.metal, 32);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, railY + 0.04, railZ + 0.012);
    g.add(wheel);
  }
  const handle = cyl(0.015, 0.8, mats.metal, 24);
  handle.position.set(W / 2 - 0.1, 1.0, t / 2 + 0.05);
  g.add(handle);
  for (const dy of [-0.32, 0.32]) {
    const st = cyl(0.008, 0.05, mats.metal, 12);
    st.rotation.x = Math.PI / 2;
    st.position.set(W / 2 - 0.1, 1.0 + dy, t / 2 + 0.025);
    g.add(st);
  }
}

// ---------- Tableaux ----------
function standoffs(g, W, H, mats, x0 = 0) {
  const inset = Math.min(0.045, W * 0.12, H * 0.12);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const x = x0 + sx * (W / 2 - inset), y = sy * (H / 2 - inset);
    const barrel = cyl(0.0095, 0.02, mats.metal, 20);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(x, y, 0.01); g.add(barrel);
    const cap = cyl(0.011, 0.011, mats.metal, 24);
    cap.rotation.x = Math.PI / 2; cap.position.set(x, y, 0.02 + 0.005 + 0.0055); g.add(cap);
  }
}

function wallPanel(g, s, t, mats) {
  const W = M(s.w), H = M(s.h);
  const panel = glassPanel(W, H, t, mats);
  panel.position.z = 0.02 + t / 2;
  g.add(panel);
  standoffs(g, W, H, mats);
}

/** Tableau encadré : cadre doré fin, image au verso du verre, surface légèrement mate. Le fichier du site vient de tools/cadre.mjs ; cette forme simple sert aux tailles ajoutées dans l'administration. */
function wallFrame(g, s, mats) {
  const W = M(s.w), H = M(s.h), b = FRAME, r = 0.0015, w = W - 2 * b, h = H - 2 * b;
  const rect = (T, a, c) => { const q = new T(); q.moveTo(-a / 2, -c / 2); q.lineTo(a / 2, -c / 2); q.lineTo(a / 2, c / 2); q.lineTo(-a / 2, c / 2); q.closePath(); return q; };
  const outline = rect(THREE.Shape, W - 2 * r, H - 2 * r);
  outline.holes.push(rect(THREE.Path, w + 2 * r, h + 2 * r));
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.028 - 2 * r, bevelThickness: r, bevelSize: r, bevelSegments: 4 }), mats.metal);
  frame.position.z = r;
  Object.assign(mats.print, { roughness: 0.32, clearcoat: 0, specularIntensity: 0.36 });
  const print = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.print);
  print.name = "verre"; print.position.z = 0.0187;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), new THREE.MeshStandardMaterial({ name: "dos", color: 0x262423, roughness: 0.93 }));
  back.position.z = 0.005;
  g.add(frame, print, back);
}

function wallTriptych(g, s, t, mats, gapCm) {
  const W = M(s.w), H = M(s.h), G = M(gapCm || 4);
  const total = 3 * W + 2 * G;
  for (let i = 0; i < 3; i++) {
    const x = -total / 2 + W / 2 + i * (W + G);
    const u0 = (i * (W + G)) / total, u1 = (i * (W + G) + W) / total;
    const panel = glassPanel(W, H, t, mats, { uv: [u0, 0, u1, 1] });
    panel.position.set(x, 0, 0.02 + t / 2);
    g.add(panel);
    standoffs(g, W, H, mats, x);
  }
}

// ---------- Échiquier et pièces ----------
function sphereProfile(cy, r, from = -90, to = 90, step = 15) {
  const pts = [];
  for (let a = from; a <= to; a += step) {
    const t = (a * Math.PI) / 180;
    pts.push([Math.max(0.0001, Math.cos(t) * r), cy + Math.sin(t) * r]);
  }
  return pts;
}

const BASE = [[0, 0], [0.37, 0], [0.38, 0.03], [0.37, 0.07], [0.33, 0.09], [0.34, 0.12], [0.28, 0.14], [0.24, 0.16]];
const PROFILES = {
  pion: [...BASE, [0.2, 0.22], [0.16, 0.34], [0.13, 0.48], [0.21, 0.52], [0.21, 0.56], [0.13, 0.58], ...sphereProfile(0.74, 0.17, -70, 90)],
  tour: [...BASE, [0.26, 0.22], [0.25, 0.5], [0.25, 0.74], [0.32, 0.8], [0.33, 0.96], [0.24, 0.96], [0.24, 0.9], [0.0001, 0.9]],
  fou: [...BASE, [0.2, 0.24], [0.15, 0.5], [0.13, 0.68], [0.22, 0.72], [0.22, 0.76], [0.14, 0.79], [0.17, 0.86], [0.2, 0.96], [0.19, 1.06], [0.15, 1.15], [0.09, 1.22], [0.04, 1.26], ...sphereProfile(1.31, 0.06, -60, 90)],
  dame: [...BASE, [0.22, 0.26], [0.16, 0.6], [0.14, 0.86], [0.24, 0.92], [0.24, 0.96], [0.16, 0.99], [0.2, 1.1], [0.27, 1.28], [0.27, 1.32], [0.2, 1.34], [0.14, 1.4], ...sphereProfile(1.48, 0.08, -50, 90)],
  roi: [...BASE, [0.22, 0.26], [0.16, 0.62], [0.15, 0.92], [0.25, 0.98], [0.25, 1.02], [0.17, 1.05], [0.21, 1.18], [0.26, 1.36], [0.22, 1.42], [0.12, 1.47], [0.0001, 1.49]],
  "cavalier-socle": [...BASE, [0.24, 0.22], [0.0001, 0.22]],
};

const geoCache = new Map();
function pieceGeometry(kind) {
  if (geoCache.has(kind)) return geoCache.get(kind);
  const pts = PROFILES[kind].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  geoCache.set(kind, geo);
  return geo;
}

function knightHead() {
  if (geoCache.has("cavalier-tete")) return geoCache.get("cavalier-tete");
  const s = new THREE.Shape();
  const P = [[-0.26, 0.18], [-0.3, 0.5], [-0.24, 0.82], [-0.12, 1.02], [-0.02, 1.14], [0.04, 1.08], [0.1, 1.06], [0.24, 0.94], [0.36, 0.8], [0.38, 0.7], [0.3, 0.64], [0.18, 0.66], [0.1, 0.6], [0.16, 0.44], [0.22, 0.18]];
  s.moveTo(P[0][0], P[0][1]);
  s.splineThru(P.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2, curveSegments: 10 });
  geo.translate(0, 0, -0.1);
  geoCache.set("cavalier-tete", geo);
  return geo;
}

function piece(kind, mat, sq) {
  const grp = new THREE.Group();
  if (kind === "cavalier") {
    grp.add(new THREE.Mesh(pieceGeometry("cavalier-socle"), mat));
    const head = new THREE.Mesh(knightHead(), mat);
    grp.add(head);
  } else {
    grp.add(new THREE.Mesh(pieceGeometry(kind), mat));
    if (kind === "tour") {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), mat);
        m.position.set(Math.cos(a) * 0.27, 1.0, Math.sin(a) * 0.27);
        m.rotation.y = -a;
        grp.add(m);
      }
    }
    if (kind === "dame") {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), mat);
        b.position.set(Math.cos(a) * 0.25, 1.33, Math.sin(a) * 0.25);
        grp.add(b);
      }
    }
    if (kind === "roi") {
      grp.add(box(0.06, 0.26, 0.06, mat, 0, 1.6, 0));
      grp.add(box(0.18, 0.06, 0.06, mat, 0, 1.64, 0));
    }
  }
  grp.scale.setScalar(sq);
  return grp;
}

function chessboard(g, s, t, mats, withPieces) {
  const W = M(s.w);
  const feet = 0.003;
  const board = glassPanel(W, W, t, mats);
  board.rotation.x = -Math.PI / 2;
  board.position.y = feet + t / 2;
  g.add(board);
  const rubber = new THREE.MeshStandardMaterial({ name: "patin", color: 0xdfe7e9, roughness: 0.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = cyl(0.009, feet, rubber, 16);
    f.position.set(sx * (W / 2 - 0.035), feet / 2, sz * (W / 2 - 0.035));
    g.add(f);
  }
  if (!withPieces) return;
  const b = W * 0.075, sq = (W - 2 * b) / 8, y0 = feet + t;
  const white = new THREE.MeshPhysicalMaterial({ name: "verre-givre", color: 0xe8eeed, roughness: 0.34, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const black = new THREE.MeshPhysicalMaterial({ name: "verre-fume", color: 0x1f2024, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 });
  const back = ["tour", "cavalier", "fou", "dame", "roi", "fou", "cavalier", "tour"];
  const place = (kind, mat, f, r, faceZ) => {
    const p = piece(kind, mat, sq);
    p.position.set(-W / 2 + b + (f + 0.5) * sq, y0, W / 2 - b - (r + 0.5) * sq);
    if (kind === "cavalier") p.rotation.y = faceZ < 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(p);
  };
  for (let f = 0; f < 8; f++) {
    place(back[f], white, f, 0, -1);
    place("pion", white, f, 1, -1);
    place("pion", black, f, 6, 1);
    place(back[f], black, f, 7, 1);
  }
}

export { printSize } from "./print.js";

/**
 * Construit le modèle 3D d'un produit.
 * @param {object} product  produit du catalogue
 * @param {object} size     taille choisie (w, h, d en cm)
 * @param {THREE.Texture} texture  image imprimée sur le verre
 */
export function buildModel(product, size, texture) {
  const mats = { print: printMaterial(texture), edge: edgeMaterial(), metal: (FINISH[product.model.finish] || FINISH.chrome)() };
  const t = M(product.model.thickness || 8) / 10; // épaisseur saisie en mm
  const g = new THREE.Group();
  g.name = product.id;
  switch (product.model.type) {
    case "table-rect": tableRect(g, size, t, mats); break;
    case "table-round": tableRound(g, size, t, mats); break;
    case "table-dining": tableDining(g, size, t, mats); break;
    case "shower-fixed": showerFixed(g, size, t, mats); break;
    case "shower-sliding": showerSliding(g, size, t, mats); break;
    case "door-hinged": doorHinged(g, size, t, mats); break;
    case "door-barn": doorBarn(g, size, t, mats); break;
    case "wall-panel": wallPanel(g, size, t, mats); break;
    case "wall-frame": wallFrame(g, size, mats); break;
    case "wall-triptych": wallTriptych(g, size, t, mats, product.model.gap); break;
    case "chessboard": chessboard(g, size, t, mats, !!product.model.pieces); break;
    default: wallPanel(g, size, t, mats);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** Texture three.js à partir d'un canvas de motif */
export function canvasTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.mimeType = "image/jpeg";
  return tex;
}
