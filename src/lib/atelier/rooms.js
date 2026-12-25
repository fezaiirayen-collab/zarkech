// Pièces de vie en 3D (salon, salle à manger, salle de bain, entrée) pour la visite VR
// et les images de mise en situation. Mètres, y vers le haut. Le visiteur se tient en (0, 0, 0)
// et regarde vers -z : c'est aussi le point de départ en VR.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const HEIGHT = 2.75;

// ---------- Textures dessinées ----------
function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function oakTexture() {
  // 2 m × 2 m de parquet chêne clair, lames de 18 cm
  return canvasTexture(1024, 1024, (ctx, W) => {
    const ppm = W / 2, lame = 0.18 * ppm;
    const tones = ["#cfa77a", "#c49b6c", "#d6b085", "#c8a072", "#bd9364"];
    for (let row = 0; row * lame < W; row++) {
      let x = -rand() * 1.2 * ppm;
      while (x < W) {
        const len = (0.8 + rand() * 1.0) * ppm;
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(x, row * lame, len, lame);
        ctx.strokeStyle = "rgba(90,55,25,0.13)"; ctx.lineWidth = 1;
        for (let k = 0; k < 9; k++) {
          const y = row * lame + rand() * lame;
          ctx.beginPath(); ctx.moveTo(x, y);
          ctx.bezierCurveTo(x + len * 0.3, y + (rand() - 0.5) * 6, x + len * 0.6, y + (rand() - 0.5) * 6, x + len, y + (rand() - 0.5) * 4);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(70,40,15,0.45)";
        ctx.fillRect(x, row * lame, 2, lame);
        x += len;
      }
      ctx.fillStyle = "rgba(70,40,15,0.35)";
      ctx.fillRect(0, row * lame, W, 1.5);
    }
  });
}

function tileTexture(base, grout, cols, rows, jitter = 6) {
  return canvasTexture(1024, 1024, (ctx, W, H) => {
    ctx.fillStyle = grout; ctx.fillRect(0, 0, W, H);
    const cw = W / cols, ch = H / rows, g = 3;
    const b = parseInt(base.slice(1), 16);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const d = Math.round((rand() - 0.5) * jitter);
      const r = Math.min(255, ((b >> 16) & 255) + d), gg = Math.min(255, ((b >> 8) & 255) + d), bb = Math.min(255, (b & 255) + d);
      ctx.fillStyle = `rgb(${r},${gg},${bb})`;
      ctx.fillRect(i * cw + g, j * ch + g, cw - 2 * g, ch - 2 * g);
    }
  });
}

/** Tomettes de 24 cm (1,2 m par répétition) et dalles de calcaire de 60 cm (2,4 m) : les sols des photos */
const terracottaTexture = () => tileTexture("#c07f5e", "#d2bea6", 5, 5, 22);
const limestoneTexture = () => tileTexture("#e2d9c9", "#cdc2b0", 4, 4, 9);

function rugTexture(field, border) {
  return canvasTexture(512, 512, (ctx, W, H) => {
    ctx.fillStyle = field; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = border; ctx.lineWidth = 14; ctx.strokeRect(26, 26, W - 52, H - 52);
    ctx.lineWidth = 4; ctx.strokeRect(52, 52, W - 104, H - 104);
    for (let k = 0; k < 4000; k++) {
      ctx.fillStyle = `rgba(0,0,0,${rand() * 0.05})`;
      ctx.fillRect(rand() * W, rand() * H, 2, 2);
    }
  });
}

// ---------- Matériaux ----------
// les pièces reçoivent peu de lumière d'ambiance (sinon les murs blancs brûlent) ; le verre et le métal gardent tous leurs reflets
const std = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.3, ...extra });
const MAT = () => ({
  wall: std(0xf7f1e6, 0.95),
  ceiling: new THREE.MeshBasicMaterial({ color: 0xf8f5ee }),
  trim: std(0xffffff, 0.6),
  wood: std(0x9a6b45, 0.55),
  woodDark: std(0x5a3b25, 0.5),
  black: std(0x1c1c1e, 0.5, { metalness: 0.4 }),
  chrome: std(0xe6e9ec, 0.12, { metalness: 1, envMapIntensity: 1 }),
  white: std(0xf7f7f5, 0.35),
  ceramic: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, clearcoat: 1, envMapIntensity: 0.5 }),
  mirror: std(0xdfe6ea, 0.02, { metalness: 1, envMapIntensity: 1 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x2f5d3a, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.3 }),
  leaf2: new THREE.MeshStandardMaterial({ color: 0x3f7348, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.3 }),
  pot: std(0xb86a48, 0.8),
});

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat, x, y, z);
const cyl = (r1, r2, h, mat, x, y, z, seg = 32) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y, z);

// ---------- Murs avec ouvertures ----------
// Mur le long d'un axe : de a0 à a1, trous {a, y, w, h} (a = centre le long du mur)
function wall(g, mat, axis, fixed, a0, a1, holes = [], thick = 0.1) {
  const parts = [];
  let cursor = a0;
  const sorted = [...holes].sort((p, q) => p.a - q.a);
  for (const h of sorted) {
    const h0 = h.a - h.w / 2, h1 = h.a + h.w / 2;
    if (h0 > cursor) parts.push([cursor, h0, 0, HEIGHT]);
    if (h.y > 0) parts.push([h0, h1, 0, h.y]);
    if (h.y + h.h < HEIGHT) parts.push([h0, h1, h.y + h.h, HEIGHT]);
    cursor = h1;
  }
  if (cursor < a1) parts.push([cursor, a1, 0, HEIGHT]);
  for (const [p0, p1, y0, y1] of parts) {
    const len = p1 - p0, mid = (p0 + p1) / 2, hy = (y0 + y1) / 2;
    const m = axis === "x"
      ? box(len, y1 - y0, thick, mat, mid, hy, fixed)
      : box(thick, y1 - y0, len, mat, fixed, hy, mid);
    g.add(m);
  }
}

function shell(g, mats, o) {
  const w = o.x1 - o.x0, d = o.zFront - o.zBack;
  const tex = o.floorTex || terracottaTexture(), scale = o.floorScale || 1.2;
  tex.repeat.set(w / scale, d / scale);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), std(0xffffff, o.floorRough ?? 0.55, { map: tex }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((o.x0 + o.x1) / 2, 0, (o.zBack + o.zFront) / 2);
  floor.receiveShadow = true;
  g.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.ceiling);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set((o.x0 + o.x1) / 2, HEIGHT, (o.zBack + o.zFront) / 2);
  g.add(ceil);
  const wm = o.wallMat || mats.wall;
  wall(g, o.backMat || wm, "x", o.zBack - 0.05, o.x0, o.x1, o.backHoles);
  if (!o.noFront) wall(g, wm, "x", o.zFront + 0.05, o.x0, o.x1);
  wall(g, wm, "z", o.x0 - 0.05, o.zBack, o.zFront, o.leftHoles);
  wall(g, wm, "z", o.x1 + 0.05, o.zBack, o.zFront, o.rightHoles);
  // plinthes
  if (!o.noSkirting) {
    g.add(box(w, 0.08, 0.012, mats.trim, (o.x0 + o.x1) / 2, 0.04, o.zBack + 0.006));
    g.add(box(0.012, 0.08, d, mats.trim, o.x0 + 0.006, 0.04, (o.zBack + o.zFront) / 2));
    g.add(box(0.012, 0.08, d, mats.trim, o.x1 - 0.006, 0.04, (o.zBack + o.zFront) / 2));
  }
}

// ---------- Meubles ----------
function sofa(g, x, z, color = 0xece5d8) {
  const fab = std(color, 0.95);
  const s = new THREE.Group();
  s.add(rbox(2.2, 0.24, 0.92, 0.05, fab, 0, 0.17, 0));
  s.add(rbox(1.04, 0.16, 0.72, 0.06, fab, -0.53, 0.36, 0.08));
  s.add(rbox(1.04, 0.16, 0.72, 0.06, fab, 0.53, 0.36, 0.08));
  const b1 = rbox(1.04, 0.44, 0.2, 0.07, fab, -0.53, 0.6, -0.33); b1.rotation.x = -0.12; s.add(b1);
  const b2 = rbox(1.04, 0.44, 0.2, 0.07, fab, 0.53, 0.6, -0.33); b2.rotation.x = -0.12; s.add(b2);
  s.add(rbox(0.17, 0.6, 0.92, 0.06, fab, -1.015, 0.35, 0));
  s.add(rbox(0.17, 0.6, 0.92, 0.06, fab, 1.015, 0.35, 0));
  const accent = rbox(0.42, 0.38, 0.13, 0.06, std(0xb8613f, 0.95), -0.68, 0.6, -0.15); accent.rotation.set(-0.2, 0.25, 0.08); s.add(accent);
  const accent2 = rbox(0.4, 0.36, 0.13, 0.06, std(0x2f4f6f, 0.95), 0.72, 0.6, -0.15); accent2.rotation.set(-0.2, -0.2, -0.06); s.add(accent2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) s.add(cyl(0.02, 0.016, 0.05, std(0x2a2a2a, 0.5), sx * 1.0, 0.025, sz * 0.38, 12));
  s.position.set(x, 0, z);
  g.add(s);
}

function plant(g, x, z, h = 1.5, mats) {
  const p = new THREE.Group();
  p.add(cyl(0.2, 0.15, 0.36, mats.pot, 0, 0.18, 0));
  p.add(cyl(0.18, 0.18, 0.02, std(0x3b2a1d, 1), 0, 0.35, 0));
  p.add(cyl(0.018, 0.022, h - 0.3, std(0x6b5a45, 0.9), 0, 0.36 + (h - 0.3) / 2, 0, 8));
  const leaf = new THREE.Shape();
  leaf.moveTo(0, 0); leaf.bezierCurveTo(0.13, 0.05, 0.13, 0.25, 0, 0.32); leaf.bezierCurveTo(-0.13, 0.25, -0.13, 0.05, 0, 0);
  const geo = new THREE.ShapeGeometry(leaf, 8);
  for (let k = 0; k < 34; k++) {
    const t = k / 34;
    const m = new THREE.Mesh(geo, k % 3 ? mats.leaf : mats.leaf2);
    m.castShadow = true;
    const a = k * 2.4;
    m.position.set(Math.cos(a) * 0.05, 0.55 + t * (h - 0.55), Math.sin(a) * 0.05);
    m.rotation.set(-0.9 + rand() * 0.6, -a + Math.PI / 2, (rand() - 0.5) * 0.5);
    const sc = 0.8 + (1 - Math.abs(t - 0.55)) * 0.5;
    m.scale.setScalar(sc);
    p.add(m);
  }
  p.position.set(x, 0, z);
  g.add(p);
}

function floorLamp(g, x, z, mats) {
  const l = new THREE.Group();
  l.add(cyl(0.16, 0.16, 0.02, mats.black, 0, 0.01, 0));
  l.add(cyl(0.012, 0.012, 1.5, mats.black, 0, 0.76, 0, 12));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.3, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xf5efe3, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffe2b0, emissiveIntensity: 0.25 }));
  shade.position.y = 1.55; l.add(shade);
  const light = new THREE.PointLight(0xffd9a0, 1.2, 4, 2);
  light.position.y = 1.5; l.add(light);
  l.position.set(x, 0, z);
  g.add(l);
}

function rug(g, x, z, w, d, field, border) {
  const r = new THREE.Mesh(new RoundedBoxGeometry(w, 0.012, d, 2, 0.005), std(0xffffff, 1, { map: rugTexture(field, border) }));
  r.position.set(x, 0.006, z);
  r.receiveShadow = true;
  g.add(r);
}

function woodTable(g, x, z, w, d, h, mats) {
  const t = new THREE.Group();
  t.add(rbox(w, 0.04, d, 0.012, mats.woodDark, 0, h - 0.02, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.add(box(0.04, h - 0.04, 0.04, mats.woodDark, sx * (w / 2 - 0.06), (h - 0.04) / 2, sz * (d / 2 - 0.06)));
  t.position.set(x, 0, z);
  g.add(t);
  return h;
}

function vase(g, x, y, z, color = 0x2f4f6f) {
  const pts = [[0, 0], [0.06, 0], [0.09, 0.06], [0.1, 0.14], [0.07, 0.24], [0.045, 0.3], [0.05, 0.33], [0.042, 0.33]].map(([a, b]) => new THREE.Vector2(a, b));
  g.add(mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide }), x, y, z));
}

function chair(g, x, z, rotY, mats) {
  const c = new THREE.Group();
  const seat = std(0x2f2f33, 0.8);
  c.add(rbox(0.46, 0.05, 0.46, 0.02, seat, 0, 0.46, 0));
  const back = rbox(0.44, 0.34, 0.04, 0.02, seat, 0, 0.72, -0.2); back.rotation.x = -0.08; c.add(back);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = cyl(0.013, 0.011, 0.45, mats.woodDark, sx * 0.19, 0.225, sz * 0.19, 10);
    c.add(leg);
  }
  c.position.set(x, 0, z);
  c.rotation.y = rotY;
  g.add(c);
}

function pendant(g, x, y, z, mats) {
  g.add(cyl(0.004, 0.004, HEIGHT - y, mats.black, x, (HEIGHT + y) / 2, z, 6));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.5, side: THREE.DoubleSide }));
  dome.position.set(x, y, z); g.add(dome);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe4b5, emissiveIntensity: 2 }));
  bulb.position.set(x, y - 0.02, z); g.add(bulb);
  const light = new THREE.PointLight(0xffdcae, 1.4, 5, 2);
  light.position.set(x, y - 0.1, z); g.add(light);
}

function windowFrame(g, axisFixed, zc, y0, w, h, mats) {
  // fenêtre dans le mur gauche (x = axisFixed), centrée en z = zc
  const t = 0.06;
  g.add(box(0.12, t, w + t, mats.trim, axisFixed, y0, zc));
  g.add(box(0.12, t, w + t, mats.trim, axisFixed, y0 + h, zc));
  g.add(box(0.12, h, t, mats.trim, axisFixed, y0 + h / 2, zc - w / 2));
  g.add(box(0.12, h, t, mats.trim, axisFixed, y0 + h / 2, zc + w / 2));
  g.add(box(0.08, h, 0.04, mats.trim, axisFixed, y0 + h / 2, zc));
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xf4f8fb }));
  sky.rotation.y = Math.PI / 2;
  sky.position.set(axisFixed - 0.12, y0 + h / 2, zc);
  g.add(sky);
}

function lights(g, sunPos, target = new THREE.Vector3(0, 0, -1.5)) {
  g.add(new THREE.HemisphereLight(0xffffff, 0xcdbfa9, 0.55));
  const sun = new THREE.DirectionalLight(0xfff1de, 2.4);
  sun.position.copy(sunPos);
  sun.target.position.copy(target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  g.add(sun, sun.target);
}

// ---------- Pièces ----------
function salon(g, mats, { wallArt } = {}) {
  shell(g, mats, { x0: -3, x1: 3, zBack: -3.1, zFront: 1.8, leftHoles: [{ a: -1.55, y: 0.55, w: 1.6, h: 1.8 }] });
  windowFrame(g, -3.05, -1.55, 0.55, 1.6, 1.8, mats);
  sofa(g, 0, -3.1 + 0.5);
  rug(g, 0, -1.65, 2.4, 1.7, "#ebe3d5", "#b98a5e");
  plant(g, 1.75, -2.75, 1.55, mats);
  floorLamp(g, -1.65, -2.8, mats);
  woodTable(g, 1.62, -2.0, 0.42, 0.42, 0.52, mats);
  vase(g, 1.62, 0.52, -2.0, 0x1d4f91);
  if (!wallArt) {
    // petit cadre au mur pour habiter la pièce
    g.add(box(0.5, 0.36, 0.02, mats.woodDark, 2.2, 1.55, -3.09));
    g.add(box(0.44, 0.3, 0.005, std(0xd9cbb5, 1), 2.2, 1.55, -3.078));
  }
  lights(g, new THREE.Vector3(-7, 4.5, -1.2), new THREE.Vector3(0, 0, -1.6));
  return { x0: -3, x1: 3, z0: -3.1, z1: 1.8 };
}

function sejour(g, mats) {
  shell(g, mats, { x0: -3.2, x1: 3.2, zBack: -3.6, zFront: 1.6, floorTex: limestoneTexture(), floorScale: 2.4, leftHoles: [{ a: -2.0, y: 0.55, w: 1.6, h: 1.8 }] });
  windowFrame(g, -3.25, -2.0, 0.55, 1.6, 1.8, mats);
  const sb = new THREE.Group();
  sb.add(rbox(1.8, 0.6, 0.45, 0.01, mats.wood, 0, 0.42, 0));
  for (const sx of [-1, 1]) sb.add(box(0.04, 0.12, 0.04, mats.black, sx * 0.8, 0.06, 0));
  sb.position.set(0.6, 0, -3.6 + 0.26);
  g.add(sb);
  vase(g, 1.2, 0.72, -3.32, 0xb8613f);
  vase(g, 0.1, 0.72, -3.36, 0xf1ede4);
  g.add(box(0.9, 0.62, 0.02, mats.woodDark, 0.6, 1.6, -3.59));
  g.add(box(0.84, 0.56, 0.005, std(0x7a8f6a, 1), 0.6, 1.6, -3.577));
  plant(g, -2.4, -3.1, 1.7, mats);
  lights(g, new THREE.Vector3(-7, 4.5, -2), new THREE.Vector3(0, 0, -2));
  return { x0: -3.2, x1: 3.2, z0: -3.6, z1: 1.6 };
}

function bain(g, mats, o = {}) {
  const floorTex = tileTexture("#cfcdc8", "#b9b6b0", 4, 4, 8);
  const wallTex = tileTexture("#eeece8", "#d8d5cf", 4, 8, 5);
  const wallMat = std(0xffffff, 0.3, { map: wallTex });
  wallTex.repeat.set(3, 1.4);
  shell(g, mats, { x0: -2.4, x1: 2.4, zBack: -3.0, zFront: 1.6, floorTex, floorScale: 1.2, floorRough: 0.35, wallMat, noSkirting: true });
  // vasque et miroir sur le mur gauche
  const v = new THREE.Group();
  v.add(rbox(0.5, 0.5, 1.0, 0.01, mats.wood, 0, 0.55, 0));
  v.add(rbox(0.52, 0.04, 1.04, 0.01, mats.white, 0, 0.82, 0));
  v.add(rbox(0.38, 0.12, 0.5, 0.04, mats.ceramic, 0.02, 0.9, 0));
  v.add(cyl(0.012, 0.012, 0.22, mats.chrome, -0.2, 0.95, 0, 12));
  v.position.set(-2.4 + 0.26, 0, -1.3);
  g.add(v);
  g.add(box(0.02, 0.9, 0.7, mats.mirror, -2.39, 1.55, -1.3));
  // serviette
  g.add(cyl(0.01, 0.01, 0.6, mats.chrome, -2.35, 1.2, -0.4, 10).rotateX(Math.PI / 2));
  g.add(rbox(0.06, 0.5, 0.5, 0.02, std(0xe9e2d6, 1), -2.33, 0.98, -0.4));
  plant(g, -1.9, -2.6, 1.1, mats);
  rug(g, -1.2, -1.3, 0.9, 0.6, "#efe9df", "#c9bfae");
  if (o.showerX !== undefined) {
    // pomme de douche et mitigeur sur le mur du fond
    const sx = o.showerX;
    g.add(cyl(0.01, 0.01, 0.4, mats.chrome, sx, 2.2, -3.0 + 0.2).rotateX(Math.PI / 2));
    g.add(cyl(0.13, 0.13, 0.015, mats.chrome, sx, 2.19, -3.0 + 0.4, 48));
    g.add(cyl(0.008, 0.008, 1.1, mats.chrome, sx, 1.64, -2.985, 10));
    g.add(rbox(0.3, 0.07, 0.06, 0.02, mats.chrome, sx, 1.1, -2.97));
    g.add(box(0.6, 0.004, 0.06, mats.chrome, sx, 0.002, -2.2));
  }
  lights(g, new THREE.Vector3(-3, 6, 3), new THREE.Vector3(0, 0, -2));
  return { bounds: { x0: -2.4, x1: 2.4, z0: -3.0, z1: 1.6 }, wallMat };
}

function entree(g, mats, holeW, holeH, o = {}) {
  shell(g, mats, { x0: -2.6, x1: 2.6, zBack: -2.6, zFront: 1.6, backHoles: [{ a: o.holeX || 0, y: 0, w: holeW, h: holeH }] });
  // couloir derrière la porte
  const back = new THREE.Group();
  shell(back, mats, { x0: -2.6, x1: 2.6, zBack: -4.4, zFront: -2.7, noSkirting: true, noFront: true });
  g.add(back);
  // chambranle
  if (o.trim !== false) {
    const hx = o.holeX || 0;
    g.add(box(0.06, holeH + 0.06, 0.13, mats.trim, hx - holeW / 2 - 0.03, (holeH + 0.06) / 2, -2.6));
    g.add(box(0.06, holeH + 0.06, 0.13, mats.trim, hx + holeW / 2 + 0.03, (holeH + 0.06) / 2, -2.6));
    g.add(box(holeW + 0.12, 0.06, 0.13, mats.trim, hx, holeH + 0.03, -2.6));
  }
  // console, lampe et miroir sur le mur gauche
  const c = new THREE.Group();
  c.add(rbox(0.36, 0.035, 1.1, 0.01, mats.wood, 0, 0.8, 0));
  for (const sz of [-1, 1]) c.add(box(0.03, 0.78, 0.03, mats.black, 0.12, 0.39, sz * 0.5));
  c.position.set(-2.6 + 0.2, 0, -1.2);
  g.add(c);
  vase(g, -2.42, 0.82, -1.55, 0x1d4f91);
  g.add(cyl(0.32, 0.32, 0.02, mats.mirror, -2.58, 1.45, -1.2, 48).rotateZ(Math.PI / 2));
  plant(g, 2.05, -2.2, 1.4, mats);
  rug(g, 0, -1.0, 1.0, 2.6, "#e6ded0", "#2f4f6f");
  lights(g, new THREE.Vector3(3, 6, 3), new THREE.Vector3(0, 0, -2));
  return { x0: -2.6, x1: 2.6, z0: -2.6, z1: 1.6 };
}

/**
 * Construit la pièce adaptée au produit et y place le modèle.
 * @returns {{group, product: THREE.Object3D, focus: THREE.Vector3, shot: {position, target, fov}, bounds}}
 */
export function buildRoom(product, size, model) {
  seed = 7;
  const mats = MAT();
  const g = new THREE.Group();
  const type = product.model.type;
  const holder = new THREE.Group();
  holder.add(model);
  let bounds, shot;
  const W = (size.w || 0) / 100, H = (size.h || 0) / 100;
  switch (type) {
    case "table-rect":
    case "table-verre":
    case "table-round":
      bounds = salon(g, mats);
      holder.position.set(0, 0, -1.65);
      shot = { position: [1.05, 1.12, -0.25], target: [0, 0.3, -1.8], fov: 46 };
      break;
    case "table-dining": {
      bounds = sejour(g, mats);
      holder.position.set(0, 0, -1.9);
      const D = size.d / 100, n = W >= 1.8 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const x = -W / 2 + (W / n) * (i + 0.5);
        chair(g, x, -1.9 - D / 2 - 0.2, 0, mats);
        chair(g, x, -1.9 + D / 2 + 0.2, Math.PI, mats);
      }
      pendant(g, -0.35, 1.75, -1.9, mats);
      pendant(g, 0.35, 1.75, -1.9, mats);
      shot = { position: [1.7, 1.6, 0.45], target: [0, 0.62, -2.0], fov: 44 };
      break;
    }
    case "chessboard": {
      bounds = salon(g, mats);
      const h = woodTable(g, 0, -1.65, 1.1, 0.6, 0.4, mats);
      holder.position.set(-0.12, h, -1.65);
      holder.rotation.y = -0.12;
      shot = { position: [0.55, 0.98, -0.92], target: [-0.1, 0.42, -1.68], fov: 40 };
      break;
    }
    case "wall-panel":
    case "wall-frame":
    case "wall-triptych": {
      bounds = salon(g, mats, { wallArt: true });
      woodTable(g, 0, -1.65, 1.1, 0.6, 0.4, mats);
      vase(g, 0.3, 0.4, -1.65, 0xd69a2d);
      const cy = Math.max(1.5, 1.02 + H / 2);
      holder.position.set(0, cy, -3.1 + 0.001);
      shot = { position: [0.32, 1.36, -1.15], target: [0, cy - 0.06, -3.1], fov: 52 };
      break;
    }
    case "shower-fixed": {
      // paroi perpendiculaire au mur du fond ; la barre de stabilisation rejoint le mur latéral de la douche
      const px = 0.7, t = (product.model.thickness || 8) / 1000;
      const xs = px + 0.8 + t / 2 + 0.01;
      const b = bain(g, mats, { showerX: (px + xs) / 2 });
      bounds = b.bounds;
      const depth = Math.max(1.1, 0.62 * W + 0.25);
      g.add(box(0.1, HEIGHT, depth, b.wallMat, xs + 0.05, HEIGHT / 2, -3.0 + depth / 2));
      holder.rotation.y = -Math.PI / 2;
      holder.position.set(px, 0, -3.0 + W / 2);
      shot = { position: [-0.95, 1.5, -0.35], target: [px, 1.0, -3.0 + W / 2], fov: 48 };
      break;
    }
    case "shower-sliding": {
      const b = bain(g, mats, { showerX: 0 });
      bounds = b.bounds;
      const z = -1.85;
      for (const sx of [-1, 1]) g.add(box(0.12, HEIGHT, 3.0 + z, b.wallMat, sx * (W / 2 + 0.06), HEIGHT / 2, (z - 3.0) / 2));
      holder.position.set(0, 0, z);
      shot = { position: [0.95, 1.5, 0.75], target: [0, 1.0, z], fov: 46 };
      break;
    }
    case "door-hinged":
      bounds = entree(g, mats, W + 0.012, H + 0.016);
      holder.position.set(0, 0, -2.65);
      shot = { position: [1.05, 1.45, 0.65], target: [0, 1.05, -2.6], fov: 46 };
      break;
    case "door-barn": {
      bounds = entree(g, mats, W - 0.06, H - 0.04, { holeX: 0, trim: false });
      const t = (product.model.thickness || 10) / 1000;
      // le dos des entretoises du rail touche le mur (face avant du mur en z = -2.6)
      holder.position.set(0, 0, -2.6 + t / 2 + 0.035 + 0.034);
      shot = { position: [1.25, 1.45, 0.75], target: [-0.2, 1.1, -2.6], fov: 48 };
      break;
    }
    default:
      bounds = salon(g, mats);
      holder.position.set(0, 0, -1.65);
      shot = { position: [1.35, 1.3, 0.35], target: [0, 0.4, -1.8], fov: 44 };
  }
  g.add(holder);
  holder.updateMatrixWorld(true);
  const box3 = new THREE.Box3().setFromObject(holder);
  const focus = box3.getCenter(new THREE.Vector3());
  return { group: g, product: holder, focus, box: box3, shot, bounds };
}

/** Éclairage d'ambiance commun (reflets du verre) */
export function environment(renderer) {
  return import("three/addons/environments/RoomEnvironment.js").then(({ RoomEnvironment }) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    pmrem.dispose();
    return env;
  });
}

// Outils réutilisés par le showroom
export { oakTexture, limestoneTexture, tileTexture, rugTexture, MAT, box, rbox, cyl, plant, woodTable, vase, rug, sofa, wall, HEIGHT, std };
