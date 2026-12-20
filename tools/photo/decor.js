// Décor du studio photo : matières et objets d'une maison méditerranéenne (chaux, terre cuite, olivier, paille, lin).
// Tout est dessiné par le code, en mètres. Aucun modèle ni photo extérieurs.
import * as THREE from "three";

export const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---------- Bruit raccordable ----------
// Calculé une fois sur une grille, puis lu par interpolation : bien plus rapide que point par point.
const GRID = 1024;
function octave(out, seed, period, amp) {
  const r = rng(seed), g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const X0 = new Int32Array(GRID), X1 = new Int32Array(GRID), FX = new Float32Array(GRID);
  for (let x = 0; x < GRID; x++) { const p = (x / GRID) * period, i = Math.floor(p), f = p - i; X0[x] = i % period; X1[x] = (i + 1) % period; FX[x] = f * f * (3 - 2 * f); }
  for (let y = 0, k = 0; y < GRID; y++) {
    const a0 = X0[y] * period, a1 = X1[y] * period, v = FX[y];
    for (let x = 0; x < GRID; x++, k++) { const i = X0[x], j = X1[x], u = FX[x], p = g[a0 + i] + (g[a0 + j] - g[a0 + i]) * u, q = g[a1 + i] + (g[a1 + j] - g[a1 + i]) * u; out[k] += (p + (q - p) * v) * amp; }
  }
}
const grids = new Map();
function fbmTile(seed, base, oct) {
  const key = `${seed},${base},${oct}`;
  if (!grids.has(key)) {
    const g = new Float32Array(GRID * GRID); let a = 0.5, t = 0;
    for (let i = 0; i < oct; i++) { const p = Math.min(512, base * 2 ** i); octave(g, seed + i * 17, p, a); t += a; a *= 0.5; }
    for (let i = 0; i < g.length; i++) g[i] /= t;
    grids.set(key, g);
  }
  const g = grids.get(key), M = GRID - 1;
  return (u, v) => { const x = u * GRID, y = v * GRID, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; if (fx < 1e-4 && fy < 1e-4) return g[(j & M) * GRID + (i & M)]; const a = g[(j & M) * GRID + (i & M)], b = g[(j & M) * GRID + ((i + 1) & M)], c = g[((j + 1) & M) * GRID + (i & M)], d = g[((j + 1) & M) * GRID + ((i + 1) & M)]; return lerp(lerp(a, b, fx), lerp(c, d, fx), fy); };
}

// ---------- Textures ----------
const SIZE = 1024;
function canvas(w = SIZE, h = SIZE) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function asTexture(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function pixels(fn) {
  const c = canvas(), ctx = c.getContext("2d"), im = ctx.createImageData(SIZE, SIZE), d = im.data;
  for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i += 4) { const p = fn(x / SIZE, y / SIZE, x, y); d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = 255; }
  ctx.putImageData(im, 0, 0);
  return c;
}
function normalsFrom(height, strength) {
  return asTexture(pixels((u, v, x, y) => {
    const at = (i, j) => height[((j + SIZE) % SIZE) * SIZE + ((i + SIZE) % SIZE)];
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = 1 / Math.hypot(dx, dy, 1);
    return [(-dx * l * 0.5 + 0.5) * 255, (dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255];
  }), false);
}
const heightOf = (fn) => { const h = new Float32Array(SIZE * SIZE); for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) h[i] = fn(x / SIZE, y / SIZE, x, y); return h; };

const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

export const mat = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.8, metalness: 0, ...o });

/** Enduit à la chaux, légèrement nuagé. Répété tous les 3 m. */
export function plaster(color = "#efe8dc", soft = 1) {
  return once(`plaster${color}${soft}`, () => {
    const a = fbmTile(3, 4, 6), b = fbmTile(41, 16, 5), [r, g, bl] = hex(color);
    const map = asTexture(pixels((u, v) => { const k = 1 + ((a(u, v) - 0.5) * 0.05 + (b(u, v) - 0.5) * 0.025) * soft; return [r * k, g * k, bl * k]; }));
    const n = fbmTile(9, 24, 5), m = fbmTile(77, 6, 3);
    return mat({ map, normalMap: normalsFrom(heightOf((u, v) => n(u, v) + m(u, v) * 1.2), 1.1 * soft), roughness: 0.93, name: "chaux" });
  });
}

/** Carreaux : n×n par répétition, joint, variation de ton, relief. */
export function tiles({ key, n = 6, ny = n, color, grout, spread = 0.12, gap = 0.012, roughness = 0.55, tilt = 0, relief = 5, blotch = 0.14, draw }) {
  return once(`tiles${key}`, () => {
    const r = rng(21), f = fbmTile(5, 6, 6), [R, G, B] = hex(color), [gr, gg, gb] = hex(grout);
    const tone = Array.from({ length: n * ny }, () => [(r() - 0.5) * spread, (r() - 0.5) * tilt, (r() - 0.5) * tilt, r()]);
    const cell = (u, v) => { const X = u * n, Y = v * ny, i = Math.floor(X) % n, j = Math.floor(Y) % ny, x = X - Math.floor(X), y = Y - Math.floor(Y); return { t: tone[j * n + i], x, y, i, j, e: Math.min(x, 1 - x, (y * n) / ny, ((1 - y) * n) / ny) }; };
    const extra = draw ? draw() : null;
    const map = asTexture(pixels((u, v) => {
      const c = cell(u, v), s = clamp((c.e - gap) / 0.012), k = 1 + c.t[0] + (f(u, v) - 0.5) * blotch * 2;
      let base = [R, G, B];
      if (extra) { const q = (Math.floor(c.y * 255.99) * 256 + Math.floor(c.x * 255.99)) * 4; base = [extra[q], extra[q + 1], extra[q + 2]]; }
      return [lerp(gr, base[0] * k, s), lerp(gg, base[1] * k, s), lerp(gb, base[2] * k, s)];
    }));
    const h = heightOf((u, v) => { const c = cell(u, v), s = clamp((c.e - gap * 0.6) / 0.03); return Math.sqrt(s) * 0.9 + (c.x * c.t[1] + c.y * c.t[2]) * s + f(u, v) * 0.16; });
    const rough = asTexture(pixels((u, v) => { const c = cell(u, v), s = clamp((c.e - gap) / 0.012), k = lerp(0.95, roughness + c.t[3] * 0.08, s) * 255; return [0, k, 0]; }), false);
    return mat({ map, normalMap: normalsFrom(h, relief), roughness: 1, roughnessMap: rough, name: `carreaux-${key}` });
  });
}
export const terracotta = () => tiles({ key: "tomette", n: 5, color: "#b9795a", grout: "#c9b7a2", spread: 0.16, gap: 0.016, roughness: 0.6, relief: 4 }); // 1 m
export const limestone = () => tiles({ key: "calcaire", n: 3, color: "#d9cfbf", grout: "#c4b8a6", spread: 0.05, gap: 0.004, roughness: 0.5, relief: 3, blotch: 0.1 }); // 1,8 m
export const bejmat = (color = "#e9e4d8", key = "ecru") => tiles({ key: `bejmat-${key}`, n: 8, ny: 8, color, grout: "#d9d2c4", spread: 0.1, gap: 0.02, roughness: 0.14, tilt: 1.1, relief: 5, blotch: 0.08 }); // 0,8 m
export function cement() {
  return tiles({ key: "ciment", n: 5, color: "#e8e1d3", grout: "#bfb5a5", spread: 0.04, gap: 0.006, roughness: 0.6, relief: 2, blotch: 0.12, draw: () => {
    const c = canvas(256, 256), x = c.getContext("2d");
    x.fillStyle = "#e9e2d4"; x.fillRect(0, 0, 256, 256);
    x.translate(128, 128);
    const star = (R, r, n, rot, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, q = i % 2 ? r : R; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fill(); };
    star(124, 88, 8, 0, "#35556b"); star(92, 66, 8, Math.PI / 8, "#e9e2d4"); star(60, 34, 8, 0, "#b96f4b"); star(24, 15, 8, Math.PI / 8, "#e9e2d4");
    for (const [a, b] of [[-128, -128], [128, -128], [-128, 128], [128, 128]]) { x.save(); x.translate(a, b); star(52, 34, 8, 0, "#b96f4b"); star(26, 18, 8, Math.PI / 8, "#e9e2d4"); x.restore(); }
    return x.getImageData(0, 0, 256, 256).data;
  } }); // 1 m
}

/** Bois : veines dans le sens de U. */
export function wood(tone = "#8a5a37", key = "noyer", roughness = 0.5) {
  return once(`wood${key}`, () => {
    const a = fbmTile(13, 3, 5), b = fbmTile(51, 32, 3), [r, g, bl] = hex(tone);
    const ring = (u, v) => { const w = v * 9 + a(u * 0.18 + 0.2, v) * 2.4; const s = w - Math.floor(w); return Math.pow(s, 2.2); };
    const map = asTexture(pixels((u, v) => { const k = 1.06 - ring(u, v) * 0.13 - (b(u * 0.25, v * 4) - 0.5) * 0.2; return [r * k, g * k, bl * k]; }));
    return mat({ map, normalMap: normalsFrom(heightOf((u, v) => b(u * 0.25, v * 4) * 0.5 + ring(u, v) * 0.3), 1.6), roughness, name: `bois-${key}` });
  });
}
export const walnut = () => wood("#80563a", "noyer", 0.46);
export const oak = () => wood("#c39a6b", "chene", 0.52);
export const ash = () => wood("#d8bd95", "frene", 0.55);

/** Parquet à lames (2 m) */
export function planks(tone = "#c29b70") {
  return once(`planks${tone}`, () => {
    const r = rng(8), rows = 12, [R, G, B] = hex(tone), a = fbmTile(13, 3, 5), b = fbmTile(51, 48, 3);
    const cuts = Array.from({ length: rows }, () => [r(), 0.45 + r() * 0.1, r(), r(), r()]);
    const at = (u, v) => { const j = Math.floor(v * rows) % rows, c = cuts[j]; let x = u - c[0]; x -= Math.floor(x); const second = x > c[1]; const e = Math.min(x, Math.abs(x - c[1]), 1 - x) * 12, y = v * rows - Math.floor(v * rows); return { tone: (second ? c[2] : c[3]) - 0.5, off: second ? c[4] : c[2], edge: Math.min(e, y, 1 - y), y }; };
    const map = asTexture(pixels((u, v) => { const p = at(u, v), w = p.y * 2.4 + a(u + p.off, v * 0.8 + p.off) * 3.4, s = w - Math.floor(w); const k = (1.06 + p.tone * 0.2 - Math.pow(s, 2) * 0.16 - (b(u * 0.3 + p.off, v * 3) - 0.5) * 0.16) * lerp(0.5, 1, clamp(p.edge / 0.018)); return [R * k, G * k, B * k]; }));
    const h = heightOf((u, v) => { const p = at(u, v); return clamp(p.edge / 0.03) + b(u * 0.3 + p.off, v * 3) * 0.12; });
    return mat({ map, normalMap: normalsFrom(h, 3), roughness: 0.48, name: "parquet" });
  });
}

/** Tissu tissé. Répété tous les 25 cm. */
export function linen(color = "#d8cdbb", key = color, { coarse = 64, strength = 5, sheen = 0.5 } = {}) {
  return once(`linen${key}`, () => {
    const [r, g, b] = hex(color), f = fbmTile(31, 8, 5), q = fbmTile(63, 64, 2);
    const weave = (u, v) => { const a = Math.sin(u * Math.PI * 2 * coarse), c = Math.sin(v * Math.PI * 2 * coarse); const over = (Math.floor(u * coarse * 2) + Math.floor(v * coarse * 2)) % 2; return (over ? Math.abs(a) : Math.abs(c)) * 0.8 + q(u, v) * 0.5; };
    const map = asTexture(pixels((u, v) => { const k = 0.9 + weave(u, v) * 0.12 + (f(u, v) - 0.5) * 0.12; return [r * k, g * k, b * k]; }));
    return mat({ map, normalMap: normalsFrom(heightOf(weave), strength), roughness: 0.95, sheen, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.4), side: THREE.DoubleSide, name: "tissu" });
  });
}
/** Laine bouclée. Répétée tous les 40 cm. */
export function boucle(color = "#e8e0d2") {
  return once(`boucle${color}`, () => {
    const r = rng(17), h = new Float32Array(SIZE * SIZE), [R, G, B] = hex(color);
    for (let k = 0; k < 9000; k++) {
      const x = r() * SIZE, y = r() * SIZE, q = 7 + r() * 7, z = 0.4 + r() * 0.6;
      for (let j = -q | 0; j <= q; j++) for (let i = -q | 0; i <= q; i++) {
        const d = (i * i + j * j) / (q * q);
        if (d < 1) { const p = ((((y + j) | 0) + SIZE) % SIZE) * SIZE + ((((x + i) | 0) + SIZE) % SIZE); h[p] = Math.max(h[p], z * Math.sqrt(1 - d)); }
      }
    }
    const map = asTexture(pixels((u, v, x, y) => { const k = 0.93 + h[y * SIZE + x] * 0.08; return [R * k, G * k, B * k]; }));
    return mat({ map, normalMap: normalsFrom(h, 2.2), roughness: 1, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color("#fff8ec"), name: "bouclette" });
  });
}
/** Paille tressée. Répétée tous les 20 cm. */
export function straw(color = "#cda971") {
  return once(`straw${color}`, () => {
    const [r, g, b] = hex(color), f = fbmTile(71, 32, 3), n = 14;
    const w = (u, v) => { const X = u * n, Y = v * n, over = (Math.floor(X) + Math.floor(Y)) % 2, x = X - Math.floor(X), y = Y - Math.floor(Y); return { h: over ? Math.sin(x * Math.PI) * (0.7 + 0.3 * Math.sin(y * Math.PI)) : Math.sin(y * Math.PI) * (0.7 + 0.3 * Math.sin(x * Math.PI)), s: over ? y : x }; };
    const map = asTexture(pixels((u, v) => { const q = w(u, v), k = 0.55 + q.h * 0.5 + (f(u, v) - 0.5) * 0.35 + Math.sin(q.s * 40) * 0.04; return [r * k, g * k, b * k]; }));
    return mat({ map, normalMap: normalsFrom(heightOf((u, v) => w(u, v).h + f(u, v) * 0.2), 9), roughness: 0.75, side: THREE.DoubleSide, name: "paille" });
  });
}
export const ceramic = (color, roughness = 0.2) => once(`ceram${color}${roughness}`, () => mat({ color, roughness: Math.max(roughness, 0.28), clearcoat: 1, clearcoatRoughness: roughness * 0.5, side: THREE.DoubleSide, name: "ceramique" }));
export const clay = (color = "#b46a48") => once(`clay${color}`, () => {
  const a = fbmTile(19, 8, 6), [r, g, b] = hex(color);
  return mat({ map: asTexture(pixels((u, v) => { const k = 0.86 + a(u, v) * 0.28; return [r * k, g * k, b * k]; })), roughness: 0.9, side: THREE.DoubleSide, name: "terre-cuite" });
});
export const metal = (color = "#c79f5c", roughness = 0.28) => once(`metal${color}${roughness}`, () => mat({ color, metalness: 1, roughness, side: THREE.DoubleSide, name: "metal" }));
export const paint = (color, roughness = 0.6) => once(`paint${color}${roughness}`, () => mat({ color, roughness, name: "peinture" }));
const leafMat = (color) => once(`leaf${color}`, () => mat({ color, roughness: 0.5, side: THREE.DoubleSide, name: "feuille" }));

// ---------- Géométries ----------
export function add(parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
/** Coordonnées de texture en mètres selon la face */
export function worldUV(geo, per = 1, swap = false) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let a, b;
    if (ay >= ax && ay >= az) { a = p.getX(i); b = -p.getZ(i); } else if (ax >= az) { a = p.getZ(i); b = p.getY(i); } else { a = p.getX(i); b = p.getY(i); }
    if (swap) [a, b] = [b, a];
    uv[i * 2] = a / per; uv[i * 2 + 1] = b / per;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}
export const slab = (w, h, d, per = 1, swap) => worldUV(new THREE.BoxGeometry(w, h, d), per, swap);
function weldNormals(g) {
  const p = g.attributes.position, n = g.attributes.normal, map = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 5e3)},${Math.round(p.getY(i) * 5e3)},${Math.round(p.getZ(i) * 5e3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = map.get(k) || V(0, 0, 0); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); map.set(k, v); }
  for (let i = 0; i < p.count; i++) { const v = map.get(key(i)), l = v.length() || 1; n.setXYZ(i, v.x / l, v.y / l, v.z / l); }
}
/** Boîte aux arêtes arrondies, faces légèrement bombées */
export function soft(w, h, d, r = 0.03, puff = 0, seg = 10, per = 0.25) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, half = V(w / 2, h / 2, d / 2);
  r = Math.min(r, half.x, half.y, half.z);
  for (let i = 0; i < p.count; i++) {
    const q = V(p.getX(i), p.getY(i), p.getZ(i));
    // points resserrés vers les bords pour des arrondis réguliers
    for (const k of ["x", "y", "z"]) { const t = clamp(q[k] / half[k], -1, 1); q[k] = Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.6)) * half[k]; }
    const inner = V(clamp(q.x, -half.x + r, half.x - r), clamp(q.y, -half.y + r, half.y - r), clamp(q.z, -half.z + r, half.z - r));
    const dir = q.clone().sub(inner), l = dir.length();
    if (l > 1e-6) q.copy(inner).addScaledVector(dir, r / l);
    if (puff) {
      const u = 1 - (q.x / half.x) ** 2, v = 1 - (q.y / half.y) ** 2, k = 1 - (q.z / half.z) ** 2;
      const edge = (a, b) => (Math.abs(a) > b - 1e-3 ? Math.sign(a) : 0);
      const nx = edge(q.x, half.x), ny = edge(q.y, half.y), nz = edge(q.z, half.z);
      q.x += nx * puff * Math.sqrt(Math.max(0, v * k)); q.y += ny * puff * Math.sqrt(Math.max(0, u * k)); q.z += nz * puff * Math.sqrt(Math.max(0, u * v));
    }
    p.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeVertexNormals(); weldNormals(g);
  return worldUV(g, per);
}
/** Coussin gonflé aux coins pincés */
export function pillow(w, h, t, seed = 1, seg = 36) {
  const pos = [], idx = [], uv = [], r = rng(seed), ph = [r() * 6, r() * 6, r() * 6];
  for (const side of [1, -1]) for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
    const u = (i / seg) * 2 - 1, v = (j / seg) * 2 - 1;
    const e = Math.pow(Math.max(0, (1 - Math.pow(Math.abs(u), 3.2)) * (1 - Math.pow(Math.abs(v), 3.2))), 0.46);
    const x = (w / 2) * u * (1 - 0.07 * (1 - v * v)), y = (h / 2) * v * (1 - 0.07 * (1 - u * u));
    const fold = (Math.sin(u * 5 + ph[0]) * Math.sin(v * 4 + ph[1]) * 0.05 + Math.sin((u + v) * 9 + ph[2]) * 0.018) * e;
    pos.push(x, y, side * (t / 2) * e * (1 + fold * 2)); uv.push(x / 0.25, y / 0.25);
  }
  const n = (seg + 1) * (seg + 1);
  for (let s = 0; s < 2; s++) for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = s * n + j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
    if (s === 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); weldNormals(g);
  return g;
}
/** Surface libre (drap, plaid, rideau) : fn(u,v) → [x,y,z] */
export function cloth(fn, nu, nv, per = 0.25, size = [1, 1]) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = fn(u, v); pos.push(...p); uv.push((u * size[0]) / per, (v * size[1]) / per); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function lathe(points, seg = 72, smooth = true) {
  let pts = points.map(([r, y]) => new THREE.Vector2(r, y));
  if (smooth) pts = new THREE.SplineCurve(pts).getPoints(points.length * 8).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const g = new THREE.LatheGeometry(pts, seg); g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let j = 0; j < pts.length; j++) { const a = j, b = seg * pts.length + j; const v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
export const tube = (pts, r, seg = 24, rad = 10, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed), seg, r, rad, closed);
/** Tige : le fil du bois suit la longueur */
export function rod(r1, r2, h, seg = 24) {
  const g = new THREE.CylinderGeometry(r1, r2, h, seg), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * (h / 0.9), uv.getX(i) * 0.07);
  return g;
}
export function join(list) {
  let count = 0;
  const parts = list.map((g) => { const q = g.index ? g.toNonIndexed() : g; count += q.attributes.position.count; return q; });
  const P = new Float32Array(count * 3), N = new Float32Array(count * 3), U = new Float32Array(count * 2);
  let o = 0;
  for (const g of parts) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2));
  return g;
}
const placed = (g, m) => { const q = g.clone(); q.applyMatrix4(m); return q; };
const matrix = (p, dir, roll = 0, s = 1) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), roll)); return new THREE.Matrix4().compose(p, q, V(s, s, s)); };

// ---------- Murs ----------
/** Mur vertical dans le plan XY (face avant vers +Z), avec ouvertures rectangulaires ou en arc. */
export function wallPanel(w, h, t, holes = [], per = 3) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  for (const o of holes) {
    const p = new THREE.Path(), x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y0 = o.y || 0.0005, y1 = (o.y || 0) + o.h;
    if (o.arch) { const r = o.w / 2, ys = y1 - r; p.moveTo(x0, y0); p.lineTo(x0, ys); p.absarc(o.x, ys, r, Math.PI, 0, true); p.lineTo(x1, y0); p.closePath(); }
    else { p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.closePath(); }
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 48 });
  g.translate(0, 0, -t);
  return worldUV(g, per);
}

// ---------- Végétaux ----------
const oliveLeaf = () => once("oliveLeaf", () => {
  const L = 0.052, W = 0.0075, pos = [], idx = [], n = 4;
  for (let i = 0; i <= n; i++) { const t = i / n, w = W * Math.sin(Math.PI * Math.min(0.98, t * 0.94 + 0.04)), y = L * t, z = -0.006 * t * t; pos.push(-w, y, z + 0.0016, 0, y, z, w, y, z + 0.0016); }
  for (let i = 0; i < n; i++) { const a = i * 3; idx.push(a, a + 1, a + 4, a, a + 4, a + 3, a + 1, a + 2, a + 5, a + 1, a + 5, a + 4); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((n + 1) * 6).fill(0), 2)); g.setIndex(idx); g.computeVertexNormals();
  return g.toNonIndexed();
});
function sprig(R, p, dir, len, leaves, woods, r0 = 0.0035, scale = 1, dens = 1) {
  const pts = [p.clone()], d = dir.clone().normalize(), n = 7; let q = p.clone();
  for (let i = 0; i < n; i++) { d.add(V((R() - 0.5) * 0.32, (R() - 0.35) * 0.18, (R() - 0.5) * 0.32)).normalize(); q = q.clone().addScaledVector(d, len / n); pts.push(q); }
  const curve = new THREE.CatmullRomCurve3(pts);
  woods.push(new THREE.TubeGeometry(curve, 10, r0, 5, false));
  const count = Math.round((len / 0.021) * dens);
  for (let i = 2; i < count; i++) for (const s of [1, -1]) {
    if (R() < 0.1) continue;
    const t = i / count, c = curve.getPoint(t), tan = curve.getTangent(t), side = V(R() - 0.5, R() - 0.5, R() - 0.5).cross(tan).normalize().multiplyScalar(s);
    const ld = tan.clone().multiplyScalar(0.75).add(side).normalize();
    leaves[R() < 0.36 ? 1 : 0].push(placed(oliveLeaf(), matrix(c, ld, R() * 6.28, scale * (0.8 + R() * 0.5) * (1.1 - t * 0.35))));
  }
}
/** Olivier en pot */
export function oliveTree(parent, x, z, { h = 1.9, seed = 3, pot = "#b46a48", potH = 0.42 } = {}) {
  const R = rng(seed), g = new THREE.Group(), leaves = [[], []], woods = [];
  add(g, lathe([[0.001, 0], [0.15, 0], [0.165, 0.02], [0.2, potH * 0.55], [0.225, potH * 0.9], [0.245, potH * 0.92], [0.25, potH], [0.225, potH], [0.21, potH * 0.9], [0.001, potH * 0.88]], 72, false), clay(pot));
  add(g, rod(0.21, 0.21, 0.01), mat({ color: "#3d2f24", roughness: 1 }), 0, potH * 0.9, 0);
  const base = V(0, potH * 0.88, 0), top = h - potH, trunk = [base.clone()], d = V(0.06, 1, 0.03);
  let p = base.clone();
  for (let i = 0; i < 6; i++) { d.add(V((R() - 0.5) * 0.45, 0.1, (R() - 0.5) * 0.45)).normalize(); p = p.clone().addScaledVector(d, (top * 0.5) / 6); trunk.push(p); }
  const tc = new THREE.CatmullRomCurve3(trunk);
  for (let i = 0; i < 12; i++) { const a = tc.getPoint(i / 12), b = tc.getPoint((i + 1) / 12), r1 = lerp(0.034, 0.018, i / 12), r2 = lerp(0.034, 0.018, (i + 1) / 12), dd = b.clone().sub(a); woods.push(placed(rod(r2, r1, dd.length() * 1.08, 12), matrix(a.clone().add(b).multiplyScalar(0.5), dd))); }
  for (let k = 0; k < 13; k++) {
    const t = 0.55 + 0.45 * (k / 12), s = tc.getPoint(t), a = k * 2.4 + R(), up = 0.55 + R() * 0.6, bd = V(Math.cos(a), up, Math.sin(a)).normalize(), L = top * (0.32 + R() * 0.16);
    const mid = s.clone().addScaledVector(bd, L * 0.55).add(V((R() - 0.5) * 0.06, 0, (R() - 0.5) * 0.06)), end = s.clone().addScaledVector(bd, L).add(V(0, L * 0.12, 0));
    const bc = new THREE.CatmullRomCurve3([s, mid, end]);
    woods.push(new THREE.TubeGeometry(bc, 10, 0.0085, 6, false));
    for (let q = 0; q < 8; q++) { const u = 0.25 + (q / 8) * 0.75, o = bc.getPoint(u), tn = bc.getTangent(u); sprig(R, o, tn.add(V((R() - 0.5) * 1.7, R() * 0.6, (R() - 0.5) * 1.7)), 0.16 + R() * 0.16, leaves, woods, 0.0028, 1.1); }
  }
  add(g, join(woods), mat({ color: "#7d6c58", roughness: 0.95 }));
  add(g, join(leaves[0]), leafMat("#5d6f48")); add(g, join(leaves[1]), leafMat("#9aa585"));
  g.position.set(x, 0, z); parent.add(g);
  return g;
}
/** Branches d'olivier dans un vase posé en (x, y, z) ; neck = hauteur du col */
export function oliveBranches(parent, x, y, z, { seed = 5, n = 5, len = 0.5, neck = 0.28, spread = 0.5 } = {}) {
  const R = rng(seed), leaves = [[], []], woods = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + R(), d = V(Math.cos(a) * spread, 1, Math.sin(a) * spread), p = V(Math.cos(a) * 0.012, neck * 0.5, Math.sin(a) * 0.012), L = len * (0.7 + R() * 0.5);
    const e = p.clone().addScaledVector(d.clone().normalize(), L * 0.62), c = new THREE.CatmullRomCurve3([p, p.clone().lerp(e, 0.5).add(V((R() - 0.5) * 0.04, 0.02, (R() - 0.5) * 0.04)), e]);
    woods.push(new THREE.TubeGeometry(c, 10, 0.003, 5, false));
    for (let q = 0; q < 6; q++) { const t = 0.45 + (q / 6) * 0.55; sprig(R, c.getPoint(t), c.getTangent(t).add(V((R() - 0.5) * 1.3, R() * 0.4, (R() - 0.5) * 1.3)), 0.11 + R() * 0.12, leaves, woods, 0.0018, 1); }
  }
  const g = new THREE.Group();
  add(g, join(woods), mat({ color: "#7a6b50", roughness: 0.9 }));
  add(g, join(leaves[0]), leafMat("#61744c")); add(g, join(leaves[1]), leafMat("#a3ae8e"));
  g.position.set(x, y, z); parent.add(g);
  return g;
}
/** Grande plante à feuilles larges */
export function bigLeaf(parent, x, z, { h = 1.7, n = 9, seed = 2, pot = "#e7e0d3" } = {}) {
  const R = rng(seed), g = new THREE.Group(), leaves = [[], []], stems = [];
  add(g, lathe([[0.001, 0], [0.17, 0], [0.2, 0.05], [0.215, 0.2], [0.2, 0.36], [0.205, 0.38], [0.185, 0.38], [0.18, 0.33], [0.001, 0.32]], 72, false), clay(pot));
  add(g, rod(0.18, 0.18, 0.01), mat({ color: "#3d2f24", roughness: 1 }), 0, 0.33, 0);
  for (let k = 0; k < n; k++) {
    const a = k * 2.39996 + R() * 0.5, lean = 0.16 + (k / n) * 0.5, H = h * (0.95 - (k / n) * 0.36), L = 0.52 + R() * 0.2, W = 0.12 + R() * 0.04;
    const p0 = V(0, 0.32, 0), out = V(Math.cos(a), 0, Math.sin(a)), p1 = p0.clone().add(V(0, (H - 0.32) * 0.62, 0)).addScaledVector(out, lean * 0.3), dir = V(0, 1, 0).addScaledVector(out, lean * 1.25).normalize();
    stems.push(tube([p0.toArray(), p0.clone().lerp(p1, 0.5).addScaledVector(out, lean * 0.04).toArray(), p1.toArray()], 0.009, 14, 7));
    const side = V(0, 1, 0).cross(out).normalize();
    leaves[k % 2].push(cloth((u, v) => {
      const t = v, w = W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.62) * (1 - t * 0.15), s = (u - 0.5) * 2, bend = t * t * 0.34 * (0.6 + lean);
      const c = p1.clone().addScaledVector(dir, L * t * (1 - bend * 0.35)).addScaledVector(out, L * bend * 0.9).add(V(0, -L * bend * 0.85, 0));
      c.addScaledVector(side, s * w); c.add(V(0, Math.abs(s) * w * 0.34 + Math.sin(t * 26 + s * 2) * 0.0035 * Math.abs(s), 0));
      return c.toArray();
    }, 8, 22, 1));
  }
  add(g, join(stems), leafMat("#6f8a4d")); add(g, join(leaves[0]), leafMat("#3f6139")); add(g, join(leaves[1]), leafMat("#54774a"));
  g.position.set(x, 0, z); parent.add(g);
  return g;
}

// ---------- Objets ----------
export const VASES = {
  jarre: [[0.001, 0], [0.07, 0], [0.1, 0.05], [0.125, 0.15], [0.11, 0.25], [0.06, 0.31], [0.045, 0.34], [0.058, 0.37], [0.05, 0.37], [0.036, 0.34], [0.001, 0.33]],
  bouteille: [[0.001, 0], [0.06, 0], [0.075, 0.03], [0.078, 0.12], [0.055, 0.2], [0.02, 0.25], [0.018, 0.33], [0.026, 0.345], [0.02, 0.345], [0.013, 0.33], [0.001, 0.3]],
  boule: [[0.001, 0], [0.05, 0], [0.09, 0.03], [0.11, 0.09], [0.095, 0.16], [0.05, 0.195], [0.036, 0.21], [0.042, 0.225], [0.034, 0.225], [0.027, 0.21], [0.001, 0.2]],
  pichet: [[0.001, 0], [0.065, 0], [0.085, 0.05], [0.088, 0.12], [0.07, 0.19], [0.05, 0.24], [0.052, 0.28], [0.06, 0.3], [0.053, 0.3], [0.044, 0.27], [0.001, 0.25]],
};
export function vase(parent, kind, x, y, z, material, s = 1) { const m = add(parent, lathe(VASES[kind]), material, x, y, z); m.scale.setScalar(s); return m; }
export function bowl(parent, x, y, z, r, material, fruit) {
  const h = r * 0.5;
  add(parent, lathe([[0.001, 0], [r * 0.4, 0], [r * 0.44, 0.008], [r * 0.8, h * 0.5], [r, h], [r * 0.97, h * 1.01], [r * 0.76, h * 0.54], [r * 0.36, 0.02], [0.001, 0.016]]), material, x, y, z);
  if (!fruit) return;
  const R = rng(4), q = r * 0.3, geo = lathe([[0.001, -q * 1.06], [q * 0.3, -q * 0.98], [q * 0.8, -q * 0.55], [q, 0], [q * 0.8, q * 0.55], [q * 0.3, q * 0.98], [0.001, q * 1.1]], 28), peel = mat({ color: fruit, roughness: 0.42 });
  for (const [a, d, hh] of [[0, 0.46, 0.36], [1.5, 0.48, 0.36], [3.1, 0.45, 0.36], [4.7, 0.47, 0.36], [0.9, 0.16, 0.98]]) add(parent, geo, peel, x + Math.cos(a) * r * d, y + h * hh + q * 0.75, z + Math.sin(a) * r * d, R() * 3, R() * 3, R() * 3);
}
export function books(parent, x, y, z, ry, list) {
  const g = new THREE.Group(), R = rng(list.length * 7 + 3);
  let h = 0;
  for (const [w, d, t, c] of list) {
    const b = new THREE.Group(), cov = paint(c, 0.7);
    add(b, new THREE.BoxGeometry(w, 0.003, d), cov, 0, 0.0015, 0); add(b, new THREE.BoxGeometry(w, 0.003, d), cov, 0, t - 0.0015, 0); add(b, new THREE.BoxGeometry(0.004, t, d), cov, -w / 2 + 0.002, t / 2, 0);
    add(b, new THREE.BoxGeometry(w - 0.012, t - 0.006, d - 0.01), paint("#efe9db", 0.95), 0.001, t / 2, 0);
    b.position.y = h; b.rotation.y = (R() - 0.5) * 0.3; g.add(b); h += t;
  }
  g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  return h;
}
export function basket(parent, x, z, r = 0.2, h = 0.32, color = "#c49c62") {
  const pts = [[0.001, 0], [r * 0.82, 0]], n = 16;
  for (let i = 0; i <= n; i++) { const t = i / n, q = r * (0.82 + 0.2 * Math.sin(t * 2.2)); pts.push([q + 0.006, h * t + (h / n) * 0.25], [q - 0.001, h * t + (h / n) * 0.75]); }
  pts.push([r * 0.96, h * 1.02], [r * 0.9, h * 0.98], [r * 0.78, 0.02], [0.001, 0.02]);
  add(parent, worldUV(lathe(pts, 72, false), 0.2), straw(color), x, 0, z);
  for (const s of [1, -1]) add(parent, tube([[s * r * 0.96, h * 0.92, -0.06], [s * r * 1.12, h * 1.12, -0.03], [s * r * 1.12, h * 1.12, 0.03], [s * r * 0.96, h * 0.92, 0.06]], 0.009, 20, 8), straw(color), x, 0, z);
}
/** Suspension en paille : anneaux et côtes */
export function pendant(parent, x, y, z, ceil, { r = 0.26, h = 0.24, color = "#c79d63", on = 3 } = {}) {
  const parts = [], n = 26, ribs = 40, prof = (t) => r * Math.pow(Math.sin(Math.min(1, t * 1.02) * Math.PI * 0.5), 0.62);
  for (let i = 1; i <= n; i++) { const t = i / n, g = new THREE.TorusGeometry(prof(t), 0.0032, 5, 64); g.rotateX(Math.PI / 2); g.translate(0, h * (1 - t), 0); parts.push(g); }
  for (let k = 0; k < ribs; k++) { const a = (k / ribs) * Math.PI * 2, pts = []; for (let i = 1; i <= 9; i++) { const t = i / 9; pts.push([Math.cos(a) * prof(t), h * (1 - t), Math.sin(a) * prof(t)]); } parts.push(tube(pts, 0.0022, 14, 4)); }
  add(parent, join(parts), straw(color), x, y, z);
  add(parent, rod(0.003, 0.003, ceil - y - h, 8), paint("#2a2623"), x, (ceil + y + h) / 2, z);
  add(parent, rod(0.018, 0.022, 0.06), paint("#2a2623"), x, y + h * 0.82, z);
  add(parent, new THREE.SphereGeometry(0.045, 24, 16), new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffd9a6", emissiveIntensity: on }), x, y + h * 0.55, z);
}
/** Chaise rustique à dossier en échelle, assise paillée */
export function chair(parent, x, z, ry, w = oak()) {
  const g = new THREE.Group(), both = once(`both${w.name}`, () => Object.assign(w.clone(), { side: THREE.DoubleSide }));
  for (const s of [-1, 1]) { add(g, rod(0.016, 0.013, 0.44, 14), w, s * 0.2, 0.22, 0.19); add(g, rod(0.014, 0.0165, 0.9, 14), w, s * 0.185, 0.45, -0.205, -0.07); }
  for (const y of [0.16, 0.24]) add(g, rod(0.009, 0.009, 0.4, 10), w, 0, y, 0.19, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) add(g, rod(0.009, 0.009, 0.39, 10), w, s * 0.195, 0.2, -0.005, Math.PI / 2);
  [0.58, 0.7, 0.82].forEach((y, k) => {
    for (const off of [0, 0.011]) add(g, cloth((u, v) => { const a = (u - 0.5) * 2; return [a * 0.185, y + (v - 0.5) * (0.055 + k * 0.004) * (1 + 0.16 * (1 - a * a)), -0.205 - (y - 0.45) * 0.07 - 0.03 * (1 - a * a) + off]; }, 14, 2, 1, [0.4, 0.06]), both);
  });
  add(g, soft(0.44, 0.045, 0.42, 0.02, 0.006, 8, 0.2), straw("#cfae78"), 0, 0.445, 0);
  g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  return g;
}
/** Canapé bas. pillows : [x, z, taille, matière, rz, ry, inclinaison] */
export function sofa(parent, x, z, ry = 0, { w = 2.3, d = 0.95, fabric = boucle(), pillows = [] } = {}) {
  const g = new THREE.Group(), arm = 0.2, n = 2, cw = (w - arm * 2) / n;
  add(g, soft(w, 0.24, d, 0.05, 0.008, 12, 0.4), fabric, 0, 0.2, 0);
  for (let i = 0; i < n; i++) { const cx = -w / 2 + arm + cw * (i + 0.5); add(g, soft(cw - 0.006, 0.17, d - 0.24, 0.06, 0.028, 16, 0.4), fabric, cx, 0.405, 0.09); add(g, soft(cw - 0.01, 0.46, 0.2, 0.09, 0.04, 16, 0.4), fabric, cx, 0.66, -d / 2 + 0.2, -0.16); }
  for (const s of [-1, 1]) add(g, soft(arm, 0.5, d, 0.08, 0.012, 14, 0.4), fabric, s * (w / 2 - arm / 2), 0.37, 0);
  add(g, soft(w, 0.5, 0.16, 0.07, 0.01, 14, 0.4), fabric, 0, 0.5, -d / 2 + 0.08);
  add(g, soft(0.16, 0.36, 0.14, 0.04, 0, 6, 0.4), fabric, 0, 0.4, -d / 2 + 0.2); // comble le creux entre les coussins
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, rod(0.022, 0.016, 0.09, 16), walnut(), sx * (w / 2 - 0.12), 0.045, sz * (d / 2 - 0.12));
  for (const [px, pz, sz, m, rz = 0, ryy = 0, lean = -0.34] of pillows) add(g, pillow(sz, sz, 0.17, Math.round(px * 100) + 400), m, px, 0.49 + sz * 0.46, pz, lean, ryy, rz);
  g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  return g;
}
/** Tapis avec franges */
export function rug(parent, x, z, w, d, material, { fringe = true, ry = 0 } = {}) {
  const g = new THREE.Group(), geo = soft(w, 0.016, d, 0.007, 0, 8, 1), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getZ(i) / d + 0.5);
  add(g, geo, material, 0, 0.008, 0);
  if (fringe) {
    const parts = [], R = rng(6), n = Math.round(d / 0.014);
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const c = rod(0.0016, 0.0022, 0.07, 4); c.rotateZ(Math.PI / 2 + (R() - 0.5) * 0.1); c.rotateY((R() - 0.5) * 0.5); c.translate(s * (w / 2 + 0.032), 0.004, -d / 2 + (i + 0.5) * (d / n)); parts.push(c); }
    add(g, join(parts), paint("#e6dccb", 1));
  }
  g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  return g;
}
export function wovenRug(key, field, draw) {
  return once(`rug${key}`, () => {
    const c = canvas(), x = c.getContext("2d");
    x.fillStyle = field; x.fillRect(0, 0, SIZE, SIZE); draw(x, SIZE);
    const f = fbmTile(91, 64, 3), im = x.getImageData(0, 0, SIZE, SIZE), d = im.data;
    for (let j = 0, i = 0; j < SIZE; j++) for (let k = 0; k < SIZE; k++, i += 4) { const q = 0.88 + (f(k / SIZE, j / SIZE) - 0.5) * 0.3 + ((j >> 1) % 2 ? 0.06 : 0); d[i] *= q; d[i + 1] *= q; d[i + 2] *= q; }
    x.putImageData(im, 0, 0);
    return mat({ map: asTexture(c), normalMap: normalsFrom(heightOf((u, v) => Math.abs(Math.sin(v * Math.PI * 220)) * 0.6 + f(u, v) * 0.8), 2.4), roughness: 1, sheen: 0.4, sheenRoughness: 0.8, name: "tapis" });
  });
}
/** Table d'appoint en bois tourné */
export function sideTable(parent, x, z, r = 0.22, h = 0.46, w = walnut()) {
  add(parent, worldUV(lathe([[0.001, h - 0.035], [r * 0.96, h - 0.035], [r, h - 0.025], [r, h - 0.008], [r * 0.985, h], [0.001, h]], 72, false), 0.5), w, x, 0, z);
  add(parent, lathe([[0.05, 0], [0.085, 0.01], [0.07, 0.05], [0.035, h * 0.35], [0.032, h * 0.6], [0.055, h * 0.85], [0.1, h - 0.035]], 40), w, x, 0, z);
  add(parent, rod(r * 0.62, r * 0.66, 0.022, 64), w, x, 0.011, z);
  return h;
}
export function tableLamp(parent, x, y, z, { h = 0.46, shade = 0.17, body = ceramic("#2f5f74", 0.25), on = 1.6 } = {}) {
  add(parent, lathe([[0.001, 0], [0.055, 0], [0.085, 0.04], [0.095, 0.1], [0.07, 0.17], [0.025, 0.21], [0.016, 0.24], [0.001, 0.24]]), body, x, y, z);
  add(parent, rod(0.006, 0.006, h - 0.3, 10), metal(), x, y + 0.24 + (h - 0.3) / 2 - 0.02, z);
  add(parent, worldUV(new THREE.CylinderGeometry(shade * 0.72, shade, 0.2, 64, 1, true), 0.25), mat({ color: "#f1e7d4", roughness: 1, side: THREE.DoubleSide, emissive: "#ffcf96", emissiveIntensity: on * 0.35 }), x, y + h - 0.02, z);
}
export function floorLamp(parent, x, z, { h = 1.6, on = 1.6 } = {}) {
  const b = metal("#a98850", 0.34);
  add(parent, lathe([[0.001, 0], [0.15, 0], [0.15, 0.012], [0.03, 0.022], [0.012, 0.04]], 64, false), b, x, 0, z);
  add(parent, rod(0.008, 0.009, h - 0.2, 16), b, x, (h - 0.2) / 2 + 0.02, z);
  add(parent, worldUV(new THREE.CylinderGeometry(0.15, 0.21, 0.27, 72, 1, true), 0.25), mat({ color: "#f3ead9", roughness: 1, side: THREE.DoubleSide, emissive: "#ffcf96", emissiveIntensity: on * 0.35 }), x, h, z);
}
/** Plateau à thé : théière et verres */
export function teaSet(parent, x, y, z, { ry = 0, glasses = 3, tray = true } = {}) {
  const g = new THREE.Group(), brass = metal("#c8a05a", 0.22), steel = metal("#d4d6d8", 0.16), base = tray ? 0.012 : 0;
  if (tray) add(g, lathe([[0.001, 0.004], [0.15, 0.004], [0.165, 0.008], [0.172, 0.022], [0.177, 0.022], [0.17, 0.002], [0.15, 0], [0.001, 0]], 96, false), brass);
  const pot = new THREE.Group();
  add(pot, lathe([[0.001, 0], [0.035, 0], [0.038, 0.006], [0.052, 0.03], [0.055, 0.06], [0.042, 0.095], [0.03, 0.108], [0.032, 0.114], [0.001, 0.114]]), steel);
  add(pot, lathe([[0.033, 0.114], [0.026, 0.13], [0.008, 0.142], [0.005, 0.152], [0.009, 0.162], [0.001, 0.17]]), steel);
  add(pot, tube([[0.045, 0.045, 0], [0.078, 0.062, 0], [0.085, 0.095, 0], [0.104, 0.112, 0]], 0.007, 24, 12), steel);
  add(pot, tube([[-0.04, 0.098, 0], [-0.075, 0.1, 0], [-0.082, 0.06, 0], [-0.052, 0.035, 0]], 0.005, 24, 10), steel);
  pot.position.set(-0.055, base, -0.03); pot.rotation.y = -0.5; g.add(pot);
  const gm = mat({ color: "#ffffff", roughness: 0.02, transmission: 1, ior: 1.45, thickness: 0.01, name: "verre-clair" }), tea = mat({ color: "#b9782a", roughness: 0.05, transmission: 0.55, ior: 1.33, name: "the" });
  [[0.07, -0.05], [0.085, 0.04], [0.0, 0.085]].slice(0, glasses).forEach(([a, b]) => {
    add(g, lathe([[0.001, 0], [0.018, 0], [0.019, 0.004], [0.0205, 0.03], [0.0245, 0.072], [0.0235, 0.072], [0.0192, 0.03], [0.017, 0.007], [0.001, 0.006]], 48, false), gm, a, base, b);
    add(g, lathe([[0.001, 0.0065], [0.0166, 0.0075], [0.0188, 0.03], [0.0214, 0.052], [0.001, 0.052]], 48, false), tea, a, base, b);
  });
  g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  return g;
}
/** Claustra : panneau ajouré qui découpe la lumière */
export function lattice(w, h, step = 0.085, bar = 0.016, t = 0.03) {
  const parts = [], b = (x, y, L, a) => { const g = new THREE.BoxGeometry(L, bar, t); g.rotateZ(a); g.translate(x, y, 0); parts.push(g); };
  for (let x = -w / 2; x <= w / 2 + 1e-6; x += step) b(x, 0, h, Math.PI / 2);
  for (let y = -h / 2; y <= h / 2 + 1e-6; y += step) b(0, y, w, 0);
  for (let x = -w / 2 + step / 2; x < w / 2; x += step) for (let y = -h / 2 + step / 2; y < h / 2; y += step) {
    const g = new THREE.CylinderGeometry(step * 0.27, step * 0.27, t * 1.1, 8); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 8); g.translate(x, y, 0); parts.push(g);
    for (const a of [Math.PI / 4, -Math.PI / 4]) { const q = new THREE.BoxGeometry(step * 1.36, bar * 0.7, t * 0.8); q.rotateZ(a); q.translate(x, y, 0); parts.push(q); }
  }
  return worldUV(join(parts), 0.5);
}
export function stool(parent, x, z, h = 0.45, w = oak()) {
  add(parent, worldUV(lathe([[0.001, h - 0.04], [0.15, h - 0.04], [0.17, h - 0.03], [0.17, h - 0.01], [0.16, h], [0.001, h - 0.004]], 64, false), 0.5), w, x, 0, z);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283 + 0.5; add(parent, rod(0.016, 0.012, h - 0.02, 14), w, x + Math.cos(a) * 0.125, (h - 0.04) / 2, z + Math.sin(a) * 0.125, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); }
  return h;
}
export function towels(parent, x, y, z, list) {
  let h = y;
  for (const [w, d, c] of list) { add(parent, soft(w, 0.055, d, 0.026, 0.004, 12, 0.12), linen(c, `serv${c}`, { coarse: 40, strength: 8 }), x, h + 0.027, z); h += 0.053; }
  return h;
}
