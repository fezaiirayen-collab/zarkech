// Motifs d'impression Zarkech, dessinés par le code sur un canvas.
// Toutes les mesures sont en centimètres : un motif garde la même échelle réelle
// sur une petite table ou sur une grande porte (un carreau de zellige fait 12 cm partout).

// ---------- Hasard reproductible et bruit ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function perlin(seed) {
  const r = rng(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const GX = [1, -1, 1, -1, 1.414, -1.414, 0, 0];
  const GY = [1, 1, -1, -1, 0, 0, 1.414, -1.414];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    let X = Math.floor(x), Y = Math.floor(y);
    x -= X; y -= Y; X &= 255; Y &= 255;
    const u = fade(x), v = fade(y);
    const a = perm[X + perm[Y]] & 7, b = perm[X + 1 + perm[Y]] & 7;
    const c = perm[X + perm[Y + 1]] & 7, d = perm[X + 1 + perm[Y + 1]] & 7;
    const n00 = GX[a] * x + GY[a] * y, n10 = GX[b] * (x - 1) + GY[b] * y;
    const n01 = GX[c] * x + GY[c] * (y - 1), n11 = GX[d] * (x - 1) + GY[d] * (y - 1);
    const nx0 = n00 + u * (n10 - n00), nx1 = n01 + u * (n11 - n01);
    return (nx0 + v * (nx1 - nx0)) * 0.75;
  };
}

function fbm(n, x, y, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f); f *= 2.03; a *= 0.5; }
  return s;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (c1, c2, t) => [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];

// ---------- Canvas ----------
function makeCanvas(w, h) {
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }
  return new OffscreenCanvas(w, h);
}

// Remplit chaque pixel avec fn(X, Y) en centimètres → [r, g, b]
function pixels(ctx, W, H, ppc, fn) {
  const img = ctx.createImageData(W, H);
  const d = img.data;
  let i = 0;
  for (let y = 0; y < H; y++) {
    const Y = (y + 0.5) / ppc;
    for (let x = 0; x < W; x++) {
      const c = fn((x + 0.5) / ppc, Y);
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      i += 4;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// ---------- Marbres ----------
function marble(ctx, W, H, ppc, seed, kind) {
  const n1 = perlin(seed), n2 = perlin(seed + 11), n3 = perlin(seed + 23), n4 = perlin(seed + 37);
  const P = {
    carrare: { base: hex("#f3f2ee"), cloud: hex("#dcdcd8"), vein: hex("#6f7178"), vein2: hex("#a9abb1"), gold: null },
    noir: { base: hex("#151519"), cloud: hex("#26262d"), vein: hex("#e9e6df"), vein2: hex("#8d8a86"), gold: hex("#c9a45c") },
    vert: { base: hex("#0f3a2c"), cloud: hex("#1d5c45"), vein: hex("#d7ebe0"), vein2: hex("#5f9a80"), gold: null },
  }[kind];
  pixels(ctx, W, H, ppc, (X, Y) => {
    const qx = fbm(n1, X * 0.011, Y * 0.011, 4);
    const qy = fbm(n1, X * 0.011 + 5.2, Y * 0.011 + 1.3, 4);
    const r = fbm(n2, X * 0.02 + 3.2 * qx, Y * 0.02 + 3.2 * qy, 5);
    const cloud = fbm(n3, X * 0.035 + qx, Y * 0.035 + qy, 4) * 0.5 + 0.5;
    let c = mix(P.base, P.cloud, smooth(0.3, 0.85, cloud) * 0.9);
    if (kind === "vert") {
      // vert profond nuageux, veines claires fines et quelques veines sombres
      const dark = fbm(n4, X * 0.05 + qy, Y * 0.05 + qx, 3) * 0.5 + 0.5;
      c = mix(c, [7, 30, 22], smooth(0.55, 0.9, dark) * 0.6);
      const web = 1 - Math.abs(fbm(n4, X * 0.028 + r * 1.4, Y * 0.028 + qx * 1.4, 4)) * 3.4;
      const web2 = 1 - Math.abs(fbm(n2, X * 0.06 + 9, Y * 0.06 + r, 3)) * 4.2;
      c = mix(c, P.vein2, Math.pow(clamp01(web2), 16) * 0.35);
      c = mix(c, P.vein, Math.pow(clamp01(web), 24) * 0.7);
      return c;
    }
    // veines longues et orientées, peu de boucles ; halo doux autour d'un cœur fin
    const t = X * 0.011 + Y * 0.021 + r * 1.9 + qx * 1.3;
    const s = 1 - Math.abs(Math.sin(t * Math.PI));
    const t2 = X * 0.031 - Y * 0.012 + r * 2.8 + qy * 1.5;
    const s2 = 1 - Math.abs(Math.sin(t2 * Math.PI));
    const fine = 1 - Math.abs(fbm(n4, X * 0.06 + r * 1.2, Y * 0.06 + qx * 1.2, 3)) * 5;
    c = mix(c, P.vein2, Math.pow(clamp01(fine), 30) * 0.18);
    c = mix(c, P.vein2, Math.pow(s2, 9) * 0.18 + Math.pow(s2, 80) * 0.3);
    if (P.gold) {
      const tg = X * 0.012 - Y * 0.026 + r * 3.1 + 0.37;
      const sg = 1 - Math.abs(Math.sin(tg * Math.PI));
      c = mix(c, P.gold, Math.pow(sg, 8) * 0.25 + Math.pow(sg, 40) * 0.7);
    }
    c = mix(c, P.vein, Math.pow(s, 6) * 0.32 + Math.pow(s, 36) * 0.62);
    return c;
  });
}

// ---------- Bois ----------
function wood(ctx, W, H, ppc, seed, kind, x0 = 0, y0 = 0) {
  const n1 = perlin(seed), n2 = perlin(seed + 5), n3 = perlin(seed + 9);
  const dark = kind === "erable" ? hex("#c9a77a") : hex("#5a3822");
  const light = kind === "erable" ? hex("#ead3ab") : hex("#a8774f");
  const plank = 18;
  const r = rng(seed + 77);
  const shifts = Array.from({ length: 64 }, () => [r() * 400, r() * 0.25 - 0.12]);
  pixels(ctx, W, H, ppc, (X, Y) => {
    X += x0; Y += y0;
    const k = Math.floor(Y / plank) & 63;
    const [off, tone] = shifts[k];
    const Xp = X + off;
    const w = fbm(n1, Xp * 0.004, Y * 0.025, 3);
    const rings = Math.sin((Y * 1.15 + w * 32 + fbm(n2, Xp * 0.012, Y * 0.06, 2) * 6)) * 0.5 + 0.5;
    const fine = fbm(n3, Xp * 0.015, Y * 1.6, 2) * 0.5 + 0.5;
    let t = clamp01(0.55 * Math.pow(rings, 1.6) + 0.4 * fine + tone);
    let c = mix(dark, light, t);
    const edge = Y - Math.floor(Y / plank) * plank;
    if (edge < 0.12 || edge > plank - 0.06) c = mix(c, [30, 18, 10], 0.35);
    return c;
  });
}

// ---------- Eau, brume, couleurs unies ----------
function lagon(ctx, W, H, ppc, seed, cmH) {
  const n1 = perlin(seed), n2 = perlin(seed + 3);
  const top = hex("#86dcd8"), bottom = hex("#0a5c77"), light = hex("#e2fbf6");
  pixels(ctx, W, H, ppc, (X, Y) => {
    const v = Y / cmH;
    let c = mix(top, bottom, smooth(0, 1, v * 0.95 + fbm(n1, X * 0.01, Y * 0.01, 2) * 0.25));
    const c1 = 1 - Math.abs(fbm(n1, X * 0.085 + fbm(n2, X * 0.03, Y * 0.03, 2) * 2, Y * 0.085, 3)) * 3.2;
    const c2 = 1 - Math.abs(fbm(n2, X * 0.12 + 7, Y * 0.12 + 3, 3)) * 3.4;
    const caustic = Math.pow(clamp01(Math.min(c1, c2)), 5);
    c = mix(c, light, caustic * (0.85 - 0.45 * v));
    return c;
  });
}

function brume(ctx, W, H, ppc, seed, cmH) {
  const n1 = perlin(seed);
  const r = rng(seed);
  const white = hex("#fcfcfb"), grey = hex("#cdd3d8");
  pixels(ctx, W, H, ppc, (X, Y) => {
    const v = Y / cmH;
    const g = smooth(0.15, 0.95, 1 - v);
    const cloud = fbm(n1, X * 0.018, Y * 0.035, 5) * 0.5 + 0.5;
    const t = clamp01(g * (0.35 + 0.65 * cloud));
    const c = mix(white, grey, t);
    const grain = (r() - 0.5) * 3;
    return [c[0] + grain, c[1] + grain, c[2] + grain];
  });
}

function solid(ctx, W, H, ppc, seed, color) {
  const r = rng(seed);
  const base = hex(color);
  pixels(ctx, W, H, ppc, () => {
    const g = (r() - 0.5) * 2.4;
    return [base[0] + g, base[1] + g, base[2] + g];
  });
}

// ---------- Zellige (étoile et croix) ----------
function star8(ctx, cx, cy, R) {
  ctx.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8 - Math.PI / 2;
    const rad = k % 2 === 0 ? R : R * 0.7654;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function zellige(ctx, cmW, cmH, seed) {
  const T = 12;
  const ox = ((cmW / 2) % T) - T, oy = ((cmH / 2) % T) - T;
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(0, 0, cmW, cmH);
  const r = rng(seed);
  for (let j = -1; j * T + oy < cmH + T; j++) {
    for (let i = -1; i * T + ox < cmW + T; i++) {
      const cx = i * T + ox + T / 2, cy = j * T + oy + T / 2;
      // croix : petite étoile verte au coin des cellules
      star8(ctx, cx + T / 2, cy + T / 2, T * 0.13);
      ctx.fillStyle = "#2f7d5b"; ctx.fill();
      // grande étoile
      star8(ctx, cx, cy, T / 2 - 0.35);
      ctx.fillStyle = (i + j) % 2 === 0 ? "#1d4f91" : "#1b5d9c";
      ctx.fill();
      ctx.lineWidth = 0.32; ctx.strokeStyle = "#0e2a52"; ctx.stroke();
      // étoile intérieure ocre
      star8(ctx, cx, cy, T * 0.22);
      ctx.fillStyle = r() > 0.5 ? "#d69a2d" : "#dca23a"; ctx.fill();
      ctx.lineWidth = 0.25; ctx.strokeStyle = "#f4f1e8"; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, T * 0.05, 0, Math.PI * 2);
      ctx.fillStyle = "#f4f1e8"; ctx.fill();
    }
  }
  // léger relief d'émail : quelques reflets irréguliers
  for (let k = 0; k < (cmW * cmH) / 40; k++) {
    ctx.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.05})`;
    ctx.beginPath();
    ctx.ellipse(r() * cmW, r() * cmH, 0.3 + r() * 1.2, 0.2 + r() * 0.6, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- Sidi Bou Saïd (porte bleue cloutée) ----------
function sampleAlong(points, spacing) {
  const out = [];
  let carry = 0;
  for (let k = 0; k < points.length - 1; k++) {
    const [x1, y1] = points[k], [x2, y2] = points[k + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    let d = carry;
    while (d <= len) {
      out.push([x1 + ((x2 - x1) * d) / len, y1 + ((y2 - y1) * d) / len]);
      d += spacing;
    }
    carry = d - len;
  }
  return out;
}

function archPath(x0, y0, x1, y1, arched) {
  // rectangle (x0,y0)-(x1,y1) ; arc en plein cintre en haut si « arched »
  const pts = [];
  const w = x1 - x0, r = w / 2;
  if (arched) {
    pts.push([x0, y1], [x0, y0 + r]);
    for (let a = 180; a <= 360; a += 4) {
      const t = (a * Math.PI) / 180;
      pts.push([x0 + r + Math.cos(t) * r, y0 + r + Math.sin(t) * r]);
    }
    pts.push([x1, y1], [x0, y1]);
  } else {
    pts.push([x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]);
  }
  return pts;
}

function stud(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x + r * 0.12, y + r * 0.16, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#121212"; ctx.fill();
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.42)"; ctx.fill();
}

function sidiBou(ctx, cmW, cmH, seed) {
  const r = rng(seed);
  ctx.fillStyle = "#1c5fae";
  ctx.fillRect(0, 0, cmW, cmH);
  // planches peintes : fines variations verticales
  for (let x = 0; x < cmW; x += 0.35) {
    ctx.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.035})` : `rgba(0,0,0,${r() * 0.05})`;
    ctx.fillRect(x, 0, 0.35, cmH);
  }
  for (let x = 13; x < cmW; x += 13) {
    ctx.fillStyle = "rgba(0,20,50,0.16)";
    ctx.fillRect(x, 0, 0.18, cmH);
  }
  const arched = cmH > cmW * 1.35;
  // cadre ocre
  const m = Math.min(4.5, cmW * 0.06);
  ctx.lineWidth = 0.9; ctx.strokeStyle = "#e0b23c";
  ctx.beginPath();
  archPath(m, m, cmW - m, cmH - m, arched).forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  const sr = Math.max(0.55, Math.min(0.85, cmW * 0.009));
  const sp = sr * 7.2;
  const insets = [m + 3.2, m + 7.6];
  for (const k of insets) {
    if (k * 2 > Math.min(cmW, cmH) * 0.8) continue;
    sampleAlong(archPath(k, k, cmW - k, cmH - k, arched), sp).forEach(([x, y]) => stud(ctx, x, y, sr));
  }
  // rosace centrale
  const cx = cmW / 2, cy = arched ? cmH * 0.56 : cmH / 2;
  const R = Math.min(cmW, cmH) * 0.16;
  [[R, 16], [R * 0.62, 10], [R * 0.28, 6]].forEach(([rad, n]) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      stud(ctx, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, sr);
    }
  });
  stud(ctx, cx, cy, sr * 1.4);
  // losanges cloutés au-dessus et en dessous (portes) ou de chaque côté
  const diamond = (dx, dy, hw, hh) => {
    const pts = [[dx, dy - hh], [dx + hw, dy], [dx, dy + hh], [dx - hw, dy], [dx, dy - hh]];
    sampleAlong(pts, sp).forEach(([x, y]) => stud(ctx, x, y, sr));
    stud(ctx, dx, dy, sr);
  };
  if (arched) {
    const hw = Math.min(cmW * 0.2, 14);
    diamond(cx, cmH * 0.3, hw, hw * 1.3);
    diamond(cx, cmH * 0.82, hw, hw * 1.2);
    // rangée horizontale
    sampleAlong([[insets[1] + 4, cmH * 0.7], [cmW - insets[1] - 4, cmH * 0.7]], sp).forEach(([x, y]) => stud(ctx, x, y, sr));
  } else if (cmW > cmH * 1.2) {
    const hh = Math.min(cmH * 0.22, 14);
    diamond(cmW * 0.2, cy, hh * 0.8, hh);
    diamond(cmW * 0.8, cy, hh * 0.8, hh);
  } else if (cmH > cmW * 1.15) {
    const hw = Math.min(cmW * 0.18, 12);
    diamond(cx, cmH * 0.2, hw, hw * 1.2);
    diamond(cx, cmH * 0.8, hw, hw * 1.2);
  }
}

// ---------- Margoum (tissage tunisien) ----------
function margoum(ctx, W, H, ppc, seed) {
  const red = hex("#a3262b"), black = hex("#1b1b1b"), ivory = hex("#efe6d2"), ochre = hex("#d19a2a"), indigo = hex("#2e3e75");
  const r = rng(seed);
  const cell = 0.6, P = 36;
  const pat = (u, v) => {
    v = ((v % P) + P) % P;
    if (v < 4) return v > 1.2 && v < 2.8 && Math.floor(u / 2.4) % 2 === 0 ? ochre : black;
    if (v < 6) return ivory;
    if (v < 7.2) return black;
    if (v < 28.8) {
      const du = (((u + 9) % 18) + 18) % 18 - 9, dv = v - 18;
      const d = Math.abs(du) / 9 + Math.abs(dv) / 10.8;
      if (d < 0.22) return ochre;
      if (d < 0.36) return black;
      if (d < 0.5) return ivory;
      if (d < 0.62) return black;
      if (d < 0.7) return indigo;
      // petits crochets dans le champ rouge
      const hu = ((u % 18) + 18) % 18, hv = v - 18;
      if (Math.abs(hv) < 1.2 && Math.abs(hu - 9) < 0.7) return ivory;
      return red;
    }
    if (v < 30) return black;
    if (v < 33) {
      const tri = (((u % 2.4) + 2.4) % 2.4) / 2.4;
      return (v - 30) / 3 > Math.abs(2 * tri - 1) ? black : ivory;
    }
    return indigo;
  };
  const cw = Math.max(1, Math.round(cell * ppc));
  for (let y = 0; y < H; y += cw) {
    for (let x = 0; x < W; x += cw) {
      const u = (x + cw / 2) / ppc, v = (y + cw / 2) / ppc;
      const c = pat(u, v);
      const j = 1 + (r() - 0.5) * 0.12;
      ctx.fillStyle = `rgb(${c[0] * j | 0},${c[1] * j | 0},${c[2] * j | 0})`;
      ctx.fillRect(x, y, cw, cw);
      ctx.fillStyle = "rgba(0,0,0,0.07)";
      ctx.fillRect(x, y, cw, Math.max(1, cw * 0.18));
    }
  }
}

// ---------- Jasmin ----------
function leafPath(ctx, x, y, len, wid, ang) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.restore();
}

function jasmin(ctx, W, H, ppc, seed, cmW, cmH) {
  const n1 = perlin(seed);
  const deep = hex("#0c3f3d"), soft = hex("#145a56");
  pixels(ctx, W, H, ppc, (X, Y) => mix(deep, soft, clamp01(fbm(n1, X * 0.02, Y * 0.02, 3) * 0.9 + 0.45)));
  ctx.setTransform(ppc, 0, 0, ppc, 0, 0);
  const r = rng(seed);
  const n = Math.max(6, Math.round((cmW * cmH) / 260));
  const sprigs = [];
  for (let k = 0; k < n; k++) {
    const x = r() * cmW, y = r() * cmH, a = r() * Math.PI * 2, len = 14 + r() * 16;
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    const cx = (x + ex) / 2 + Math.cos(a + 1.57) * len * 0.25 * (r() - 0.5), cy = (y + ey) / 2 + Math.sin(a + 1.57) * len * 0.25 * (r() - 0.5);
    sprigs.push({ x, y, ex, ey, cx, cy, a, len });
  }
  for (const s of sprigs) {
    ctx.strokeStyle = "#2b6b46"; ctx.lineWidth = 0.32; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.quadraticCurveTo(s.cx, s.cy, s.ex, s.ey); ctx.stroke();
    const leaves = 4 + Math.floor(r() * 4);
    for (let i = 0; i < leaves; i++) {
      const t = 0.15 + (i / leaves) * 0.75;
      const px = (1 - t) * (1 - t) * s.x + 2 * (1 - t) * t * s.cx + t * t * s.ex;
      const py = (1 - t) * (1 - t) * s.y + 2 * (1 - t) * t * s.cy + t * t * s.ey;
      const side = i % 2 ? 1 : -1;
      leafPath(ctx, px, py, 4.5 + r() * 2.5, 1.2 + r() * 0.5, s.a + side * (0.7 + r() * 0.4));
      ctx.fillStyle = r() > 0.4 ? "#2f7d52" : "#3a8c5e"; ctx.fill();
      ctx.strokeStyle = "rgba(170,220,190,0.35)"; ctx.lineWidth = 0.1; ctx.stroke();
    }
  }
  const flower = (x, y, size, rot) => {
    for (let p = 0; p < 5; p++) {
      const a = rot + (p * Math.PI * 2) / 5;
      ctx.save(); ctx.translate(x + Math.cos(a) * size * 0.62, y + Math.sin(a) * size * 0.62); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, 0, size * 0.75, size * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = p % 2 ? "#fbfbf6" : "#f7f2ef"; ctx.fill();
      ctx.strokeStyle = "rgba(120,90,100,0.18)"; ctx.lineWidth = 0.06; ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(x, y, size * 0.22, 0, Math.PI * 2); ctx.fillStyle = "#efe2a8"; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, size * 0.09, 0, Math.PI * 2); ctx.fillStyle = "#c9ae4f"; ctx.fill();
  };
  for (const s of sprigs) {
    const k = 3 + Math.floor(r() * 4);
    for (let i = 0; i < k; i++) {
      const a = r() * Math.PI * 2, d = r() * 3.2;
      flower(s.ex + Math.cos(a) * d, s.ey + Math.sin(a) * d, 1.2 + r() * 0.5, r() * 6);
    }
    for (let i = 0; i < 3; i++) {
      const a = r() * Math.PI * 2, d = 2.5 + r() * 2;
      ctx.save(); ctx.translate(s.ex + Math.cos(a) * d, s.ey + Math.sin(a) * d); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, 0, 0.85, 0.38, 0, 0, Math.PI * 2); ctx.fillStyle = "#fbf7f4"; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0.55, 0, 0.35, 0.3, 0, 0, Math.PI * 2); ctx.fillStyle = "#e7b3c1"; ctx.fill();
      ctx.restore();
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- Olivier ----------
function olivier(ctx, cmW, cmH, seed) {
  const g = ctx.createLinearGradient(0, 0, 0, cmH);
  g.addColorStop(0, "#e1e5d0"); g.addColorStop(1, "#c3caa5");
  ctx.fillStyle = g; ctx.fillRect(0, 0, cmW, cmH);
  const r = rng(seed);
  const branches = Math.max(3, Math.round((cmW * cmH) / 2600));
  for (let b = 0; b < branches; b++) {
    // une branche entre par un bord et traverse en courbe
    const fromLeft = r() > 0.5;
    const x0 = fromLeft ? -4 : cmW + 4, y0 = r() * cmH;
    const x3 = fromLeft ? cmW * (0.55 + r() * 0.4) : cmW * (0.05 + r() * 0.4), y3 = r() * cmH;
    const x1 = x0 + (x3 - x0) * 0.33, y1 = y0 + (r() - 0.5) * cmH * 0.4;
    const x2 = x0 + (x3 - x0) * 0.66, y2 = y3 + (r() - 0.5) * cmH * 0.4;
    const at = (t) => {
      const u = 1 - t;
      return [u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3];
    };
    ctx.lineCap = "round";
    const steps = 60;
    for (let i = 0; i < steps; i++) {
      const [ax, ay] = at(i / steps), [bx, by] = at((i + 1) / steps);
      ctx.strokeStyle = "#6b5a45"; ctx.lineWidth = 0.9 * (1 - i / steps) + 0.18;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
    const count = Math.round(Math.hypot(x3 - x0, y3 - y0) / 2.2);
    for (let i = 2; i < count; i++) {
      const t = i / count;
      const [px, py] = at(t), [qx, qy] = at(Math.min(1, t + 0.01));
      const dir = Math.atan2(qy - py, qx - px);
      const side = i % 2 ? 1 : -1;
      const len = (7 + r() * 2.5) * (1 - t * 0.35);
      leafPath(ctx, px, py, len, 0.75 + r() * 0.3, dir + side * (0.45 + r() * 0.35));
      const under = r() > 0.62;
      ctx.fillStyle = under ? "#a7b08f" : r() > 0.5 ? "#556131" : "#4b5629"; ctx.fill();
      ctx.save(); ctx.translate(px, py); ctx.rotate(dir + side * 0.6);
      ctx.strokeStyle = under ? "rgba(255,255,255,0.35)" : "rgba(210,220,170,0.3)"; ctx.lineWidth = 0.08;
      ctx.beginPath(); ctx.moveTo(0.4, 0); ctx.lineTo(len * 0.85, 0); ctx.stroke();
      ctx.restore();
      if (r() > 0.86) {
        const ox = px + Math.cos(dir - side * 1.2) * 1.6, oy = py + Math.sin(dir - side * 1.2) * 1.6;
        ctx.beginPath(); ctx.ellipse(ox, oy, 1.05, 0.78, dir, 0, Math.PI * 2);
        ctx.fillStyle = r() > 0.4 ? "#3b2f45" : "#6f7a35"; ctx.fill();
        ctx.beginPath(); ctx.arc(ox - 0.3, oy - 0.25, 0.18, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fill();
      }
    }
  }
}

// ---------- Sahara ----------
function sahara(ctx, cmW, cmH, seed) {
  const r = rng(seed);
  const n = perlin(seed);
  const horizon = cmH * (cmH > cmW * 1.3 ? 0.5 : 0.42);
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#f6d2b4"); sky.addColorStop(0.6, "#f2b48c"); sky.addColorStop(1, "#ee9c78");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, cmW, cmH);
  const sx = cmW * 0.68, sy = horizon * 0.62, sr = Math.min(cmW, cmH) * 0.07;
  const glow = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 4);
  glow.addColorStop(0, "rgba(255,246,227,0.9)"); glow.addColorStop(1, "rgba(255,246,227,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, cmW, cmH);
  ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fillStyle = "#fff4dd"; ctx.fill();
  const layers = [
    { y: 0.0, a: 0.05, lit: "#d6a1a0", dark: "#b27c8c" },
    { y: 0.1, a: 0.08, lit: "#efae80", dark: "#d98457" },
    { y: 0.24, a: 0.1, lit: "#eb9a62", dark: "#cd6c38" },
    { y: 0.4, a: 0.12, lit: "#e08546", dark: "#b8552a" },
    { y: 0.58, a: 0.14, lit: "#cf6d33", dark: "#9b4320" },
  ];
  const span = cmH - horizon;
  layers.forEach((L, i) => {
    const base = horizon + span * L.y;
    const f = (0.012 + r() * 0.01) * (1 + i * 0.25), ph = r() * 10;
    const ridge = (x) => base - span * L.a * (0.55 + 0.45 * Math.sin(x * f * 6.283 + ph)) - n(x * 0.03 + i * 7, i) * span * 0.05;
    const grad = ctx.createLinearGradient(0, base - span * L.a, 0, cmH);
    grad.addColorStop(0, L.lit); grad.addColorStop(0.35, L.dark); grad.addColorStop(1, L.dark);
    ctx.beginPath(); ctx.moveTo(0, cmH);
    for (let x = 0; x <= cmW; x += cmW / 160) ctx.lineTo(x, ridge(x));
    ctx.lineTo(cmW, cmH); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    // arête éclairée
    ctx.beginPath();
    for (let x = 0; x <= cmW; x += cmW / 160) (x ? ctx.lineTo(x, ridge(x) + 0.3) : ctx.moveTo(x, ridge(x) + 0.3));
    ctx.strokeStyle = "rgba(255,232,200,0.45)"; ctx.lineWidth = 0.35; ctx.stroke();
    if (i >= 3) {
      ctx.strokeStyle = "rgba(90,30,10,0.07)"; ctx.lineWidth = 0.18;
      for (let k = 1; k < 9; k++) {
        ctx.beginPath();
        for (let x = 0; x <= cmW; x += cmW / 80) {
          const y = ridge(x) + k * span * 0.035 + Math.sin(x * 0.4 + k) * 0.6;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    }
  });
}

// ---------- Terrazzo ----------
function terrazzo(ctx, cmW, cmH, seed) {
  ctx.fillStyle = "#f0ece4"; ctx.fillRect(0, 0, cmW, cmH);
  const r = rng(seed);
  for (let k = 0; k < cmW * cmH * 2.5; k++) {
    ctx.fillStyle = `rgba(${r() > 0.5 ? "60,60,60" : "150,140,130"},${0.12 + r() * 0.2})`;
    const s = 0.04 + r() * 0.1;
    ctx.fillRect(r() * cmW, r() * cmH, s, s);
  }
  const palette = [["#c0643f", 22], ["#2f4f6f", 14], ["#1b1b1b", 12], ["#e0b23c", 12], ["#7a8f6a", 12], ["#ffffff", 12], ["#9a9a9a", 14], ["#d98f6e", 8]];
  const total = palette.reduce((s, p) => s + p[1], 0);
  const pick = () => { let v = r() * total; for (const [c, w] of palette) { if ((v -= w) < 0) return c; } return palette[0][0]; };
  const count = cmW * cmH * 0.32;
  for (let k = 0; k < count; k++) {
    const x = r() * cmW, y = r() * cmH, s = 0.35 + 2.9 * Math.pow(r(), 2.4);
    const n = 5 + Math.floor(r() * 3);
    const angles = Array.from({ length: n }, () => r() * Math.PI * 2).sort((a, b) => a - b);
    ctx.beginPath();
    angles.forEach((a, i) => {
      const rad = s * (0.55 + r() * 0.45);
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = pick(); ctx.fill();
  }
}

// ---------- Échiquiers ----------
function boardMarble(kind, size, seed, ppc) {
  const px = Math.max(8, Math.round(size * ppc));
  const c = makeCanvas(px, px);
  marble(c.getContext("2d"), px, px, ppc, seed, kind);
  return c;
}
function boardWood(kind, size, seed, ppc) {
  const px = Math.max(8, Math.round(size * ppc));
  const c = makeCanvas(px, px);
  wood(c.getContext("2d"), px, px, ppc, seed, kind);
  return c;
}

function chess(ctx, W, ppc, seed, kind) {
  const cm = W / ppc;
  const b = cm * 0.075, s = (cm - 2 * b) / 8;
  const themes = {
    "echecs-classique": { border: "#141414", light: "#f4f3f0", dark: "#141414", line: "#c9a45c", text: "#f4f3f0" },
    "echecs-marbre": { border: "noir", light: "carrare", dark: "noir", line: "#c9a45c", text: "#f1efea" },
    "echecs-medina": { border: "#1d4f91", light: "#f4f1e8", dark: "#1d4f91", line: "#d69a2d", text: "#f4f1e8" },
    "echecs-noyer": { border: "noyer", light: "erable", dark: "noyer", line: "#e3c99f", text: "#f1e3c8" },
  };
  const th = themes[kind];
  const fill = (spec, clipFn) => {
    ctx.save(); ctx.beginPath(); clipFn(); ctx.clip();
    if (spec === "carrare" || spec === "noir") {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(boardMarble(spec, cm, seed + (spec === "noir" ? 5 : 1), ppc), 0, 0, W, W);
    } else if (spec === "noyer" || spec === "erable") {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(boardWood(spec, cm, seed + (spec === "noyer" ? 7 : 3), ppc), 0, 0, W, W);
    } else {
      ctx.fillStyle = spec; ctx.fillRect(0, 0, cm, cm);
    }
    ctx.restore();
  };
  ctx.setTransform(ppc, 0, 0, ppc, 0, 0);
  fill(th.border, () => ctx.rect(0, 0, cm, cm));
  fill(th.light, () => ctx.rect(b, b, 8 * s, 8 * s));
  fill(th.dark, () => {
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) if ((f + r) % 2 === 0) ctx.rect(b + f * s, b + (7 - r) * s, s, s);
  });
  ctx.setTransform(ppc, 0, 0, ppc, 0, 0);
  if (kind === "echecs-noyer" || kind === "echecs-marbre") {
    // filet entre les cases pour lire les cases sombres sur la bordure sombre
    ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 0.05;
    for (let k = 1; k < 8; k++) {
      ctx.beginPath(); ctx.moveTo(b + k * s, b); ctx.lineTo(b + k * s, b + 8 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b, b + k * s); ctx.lineTo(b + 8 * s, b + k * s); ctx.stroke();
    }
  }
  ctx.strokeStyle = th.line; ctx.lineWidth = Math.max(0.12, cm * 0.004);
  ctx.strokeRect(b - ctx.lineWidth / 2, b - ctx.lineWidth / 2, 8 * s + ctx.lineWidth, 8 * s + ctx.lineWidth);
  if (kind === "echecs-medina") {
    [[b / 2, b / 2], [cm - b / 2, b / 2], [b / 2, cm - b / 2], [cm - b / 2, cm - b / 2]].forEach(([x, y]) => {
      star8(ctx, x, y, b * 0.34); ctx.fillStyle = "#d69a2d"; ctx.fill();
    });
  }
  ctx.fillStyle = th.text;
  ctx.font = `700 ${b * 0.42}px "Noto Sans", system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const files = "abcdefgh";
  for (let k = 0; k < 8; k++) {
    const x = b + (k + 0.5) * s, y = b + (k + 0.5) * s;
    ctx.fillText(files[k], x, cm - b / 2);
    ctx.save(); ctx.translate(x, b / 2); ctx.rotate(Math.PI); ctx.fillText(files[k], 0, 0); ctx.restore();
    ctx.fillText(String(8 - k), b / 2, y);
    ctx.save(); ctx.translate(cm - b / 2, y); ctx.rotate(Math.PI); ctx.fillText(String(8 - k), 0, 0); ctx.restore();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- Catalogue des motifs ----------
const SEEDS = {
  "marbre-carrare": 11, "marbre-noir": 23, "marbre-vert": 31, zellige: 41, "sidi-bou": 53, margoum: 61,
  jasmin: 71, olivier: 83, lagon: 97, sahara: 103, terrazzo: 113, brume: 127, noyer: 131,
};
const SOLIDS = {
  "uni-blanc": "#f6f6f4", "uni-noir": "#141414", "uni-bleu": "#1d4f91", "uni-olive": "#6f7442", "uni-terracotta": "#c0643f",
};

export const MOTIF_IDS = [...Object.keys(SEEDS), ...Object.keys(SOLIDS), "echecs-classique", "echecs-marbre", "echecs-medina", "echecs-noyer"];

export function isChess(id) { return id.startsWith("echecs-"); }

/**
 * Dessine un motif.
 * @param {string} id  identifiant du motif
 * @param {{cmW:number, cmH:number, maxPx?:number, seed?:number, color?:string}} o
 *   cmW/cmH : taille réelle de la surface imprimée en cm ; maxPx : plus grand côté en pixels.
 * @returns {HTMLCanvasElement}
 */
export function drawMotif(id, o) {
  const cmW = o.cmW, cmH = o.cmH;
  const maxPx = o.maxPx || 1024;
  const ppc = maxPx / Math.max(cmW, cmH);
  const W = Math.max(2, Math.round(cmW * ppc)), H = Math.max(2, Math.round(cmH * ppc));
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const seed = (o.seed || 0) + (SEEDS[id] || 7);
  const vector = (fn) => { ctx.setTransform(ppc, 0, 0, ppc, 0, 0); fn(); ctx.setTransform(1, 0, 0, 1, 0, 0); };
  switch (id) {
    case "marbre-carrare": marble(ctx, W, H, ppc, seed, "carrare"); break;
    case "marbre-noir": marble(ctx, W, H, ppc, seed, "noir"); break;
    case "marbre-vert": marble(ctx, W, H, ppc, seed, "vert"); break;
    case "noyer": wood(ctx, W, H, ppc, seed, "noyer"); break;
    case "lagon": lagon(ctx, W, H, ppc, seed, cmH); break;
    case "brume": brume(ctx, W, H, ppc, seed, cmH); break;
    case "margoum": margoum(ctx, W, H, ppc, seed); break;
    case "jasmin": jasmin(ctx, W, H, ppc, seed, cmW, cmH); break;
    case "zellige": vector(() => zellige(ctx, cmW, cmH, seed)); break;
    case "sidi-bou": vector(() => sidiBou(ctx, cmW, cmH, seed)); break;
    case "olivier": vector(() => olivier(ctx, cmW, cmH, seed)); break;
    case "sahara": vector(() => sahara(ctx, cmW, cmH, seed)); break;
    case "terrazzo": vector(() => terrazzo(ctx, cmW, cmH, seed)); break;
    default:
      if (SOLIDS[id]) solid(ctx, W, H, ppc, seed, SOLIDS[id]);
      else if (isChess(id)) chess(ctx, W, ppc, seed, id);
      else if (o.color) solid(ctx, W, H, ppc, seed, o.color);
      else solid(ctx, W, H, ppc, seed, "#cccccc");
  }
  return canvas;
}

/** Couleur unie personnalisée (créée dans l'administration) */
export function drawSolid(color, cmW, cmH, maxPx = 512) {
  return drawMotif("custom-solid", { cmW, cmH, maxPx, color });
}
