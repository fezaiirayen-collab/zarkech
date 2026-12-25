// Moteur photo : calcule la lumière par tracé de chemins (three-gpu-pathtracer), puis « imprime » les motifs.
//
// Pour chaque prise de vue, la pièce est calculée avec le verre noir (B), puis avec chaque verre blanc (A).
// La lumière que le verre renvoie vaut A − B : il suffit de la multiplier par la couleur du motif.
// Un seul calcul de lumière sert ainsi à tous les motifs, et la pièce est identique d'un motif à l'autre.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { WebGLPathTracer } from "three-gpu-pathtracer";

// three r160 n'a pas encore ces propriétés, attendues par le traceur
THREE.Scene.prototype.environmentRotation = new THREE.Euler();
THREE.Scene.prototype.backgroundRotation = new THREE.Euler();
THREE.Scene.prototype.environmentIntensity = 1;

export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("vue"), antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
const gl = renderer.getContext();

const tracer = new WebGLPathTracer(renderer);
Object.assign(tracer, { renderScale: 1, renderToCanvas: false, dynamicLowRes: false, rasterizeScene: false, renderDelay: 0, minSamples: 1, fadeDuration: 0, filterGlossyFactor: 0.6, bounces: 7, transmissiveBounces: 6 });
tracer.textureSize.set(1024, 1024);

const target = (w, h, type = THREE.FloatType, filter = THREE.NearestFilter) => new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: false, colorSpace: THREE.NoColorSpace });
const quad = new FullScreenQuad(null);
function pass(material, to) {
  quad.material = material;
  renderer.setRenderTarget(to || null);
  quad.render(renderer);
  renderer.setRenderTarget(null);
}
const vert = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const shader = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const copyMat = shader("varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }", { t: { value: null } });

async function sync() {
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  for (;;) {
    const r = gl.clientWaitSync(s, 0, 0);
    if (r === gl.ALREADY_SIGNALED || r === gl.CONDITION_SATISFIED || r === gl.WAIT_FAILED) break;
    await new Promise((q) => setTimeout(q, 2));
  }
  gl.deleteSync(s);
}

/** Un envoi par carreau, attendu avant le suivant : Windows réinitialise la carte graphique (photo vide) quand un envoi dépasse 2 secondes */
async function accumulate(samples, tiles, keep = false) {
  tracer.tiles.set(tiles, tiles);
  if (!keep) tracer.reset();
  while (tracer.samples < samples) { tracer.renderSample(); await sync(); }
}

// ---------- Décalage optique : la caméra reste à l'horizontale, les verticales restent droites ----------
export function applyLens(camera, aspect, shift = [0, 0]) {
  camera.aspect = aspect;
  camera.near = 0.02; camera.far = 60;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] += shift[0] * 2;
  camera.projectionMatrix.elements[9] -= shift[1] * 2; // positif : on cadre plus bas
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
}

// ---------- Repères sans bruit (normales, profondeur, couleur propre) pour le débruitage ----------
const normalMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: "varying vec3 vN; varying float vZ; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vZ = -p.z; gl_Position = projectionMatrix * p; }",
  fragmentShader: "varying vec3 vN; varying float vZ; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n, vZ); }",
});
const addMat = shader("varying vec2 vUv; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = texture2D(t, vUv) * k; }", { t: { value: null }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
function jittered(scene, camera, w, h, n, out, depthBuffer = true) {
  const tmp = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer });
  const e8 = camera.projectionMatrix.elements[8], e9 = camera.projectionMatrix.elements[9];
  renderer.setRenderTarget(out); renderer.setClearColor(0x000000, 0); renderer.clear();
  for (let i = 0; i < n; i++) {
    camera.projectionMatrix.elements[8] = e8 + (halton(i + 1, 2) - 0.5) * 2 / w;
    camera.projectionMatrix.elements[9] = e9 + (halton(i + 1, 3) - 0.5) * 2 / h;
    renderer.setRenderTarget(tmp); renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(scene, camera);
    addMat.uniforms.t.value = tmp.texture; addMat.uniforms.k.value = 1 / n;
    const ac = renderer.autoClear; renderer.autoClear = false;
    pass(addMat, out);
    renderer.autoClear = ac;
  }
  camera.projectionMatrix.elements[8] = e8; camera.projectionMatrix.elements[9] = e9;
  tmp.dispose();
}

const basicCache = new Map();
function basicOf(m) {
  if (!basicCache.has(m)) {
    const metal = m.metalness || 0;
    const b = new THREE.MeshBasicMaterial({ color: m.color ? m.color.clone() : new THREE.Color(1, 1, 1), map: m.map || null, side: THREE.DoubleSide, toneMapped: false });
    if (metal > 0.5 || (m.transmission || 0) > 0.3 || m.name === "verre-imprime") { b.map = null; b.color.set(0xffffff); }
    basicCache.set(m, b);
  }
  return basicCache.get(m);
}
const flagCache = new Map();
function flagOf(m) {
  if (!flagCache.has(m)) flagCache.set(m, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(m.name === "verre-imprime" ? 1 : 0, (m.metalness > 0.5 && m.roughness < 0.5) || m.transmission > 0.3 || m.clearcoat > 0.5 ? 1 : 0, 0), side: THREE.DoubleSide, toneMapped: false }));
  return flagCache.get(m);
}
const isTile = (m) => /^carreaux/.test(m.name || "");
const grainCache = new Map();
function grainOf(m, bump) {
  const k = bump && m.normalMap && !isTile(m) ? m : "lisse";
  if (!grainCache.has(k)) grainCache.set(k, new THREE.MeshLambertMaterial({ color: 0xffffff, normalMap: k === m ? m.normalMap : null, normalScale: k === m ? m.normalScale : new THREE.Vector2(1, 1), side: THREE.DoubleSide, toneMapped: false }));
  return grainCache.get(k);
}
const bareCache = new Map();
function bareOf(m) {
  if (!m.normalMap || isTile(m)) return m;
  if (!bareCache.has(m)) { const c = m.clone(); c.normalMap = null; bareCache.set(m, c); }
  return bareCache.get(m);
}
/** Relief des matières éclairé par une lumière rasante : rapport avec / sans relief */
function grain(scene, camera, w, h, dir) {
  const rig = new THREE.Group(), a = new THREE.AmbientLight(0xffffff, 1.5), k = new THREE.DirectionalLight(0xffffff, 2.2), f = new THREE.DirectionalLight(0xffffff, 0.9);
  k.position.set(...dir); f.position.set(-dir[0], 2, 3); rig.add(a, k, f); scene.add(rig);
  const g = { R: target(w, h), S: target(w, h) };
  withMaterials(scene, (m) => grainOf(m, true), () => jittered(scene, camera, w, h, 12, g.R));
  withMaterials(scene, (m) => grainOf(m, false), () => jittered(scene, camera, w, h, 12, g.S));
  scene.remove(rig);
  return g;
}
function guides(scene, camera, w, h) {
  const g = { N: target(w, h), A: target(w, h), M: target(w, h), dispose() { this.N.dispose(); this.A.dispose(); this.M.dispose(); } };
  withMaterials(scene, () => normalMat, () => jittered(scene, camera, w, h, 8, g.N));
  withMaterials(scene, (m) => basicOf(m), () => jittered(scene, camera, w, h, 16, g.A));
  withMaterials(scene, (m) => flagOf(m), () => jittered(scene, camera, w, h, 8, g.M));
  return g;
}
function withMaterials(scene, pick, fn) {
  const saved = [];
  scene.traverse((o) => { if (o.isMesh) { saved.push([o, o.material]); o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material, o); } });
  const bg = scene.background; scene.background = null;
  fn();
  scene.background = bg;
  for (const [o, m] of saved) o.material = m;
}

// Filtre « à trous » guidé : lisse le bruit sans toucher aux contours ni aux textures
const atrous = shader(`
  varying vec2 vUv; uniform sampler2D t, gN, gM; uniform vec2 px; uniform float stepw, sigmaL;
  float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  void main(){
    vec4 c0 = texture2D(t, vUv); vec4 g0 = texture2D(gN, vUv); vec2 m0 = texture2D(gM, vUv).rg;
    float l0 = lum(c0.rgb); vec3 n0 = normalize(g0.xyz + 1e-5); float z0 = g0.w;
    float dzx = abs(texture2D(gN, vUv + vec2(px.x, 0.0)).w - z0), dzy = abs(texture2D(gN, vUv + vec2(0.0, px.y)).w - z0);
    float slope = min(max(dzx, dzy), 0.02 * z0);
    float m1 = 0.0, m2 = 0.0;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float l = lum(texture2D(t, vUv + vec2(float(x), float(y)) * px).rgb); m1 += l; m2 += l*l; }
    m1 /= 9.0; m2 /= 9.0; float sd = sqrt(max(0.0, m2 - m1*m1));
    float sl = sigmaL * mix(1.0, 0.35, m0.g); // matière brillante : on garde ses reflets
    float k[3]; k[0]=0.375; k[1]=0.25; k[2]=0.0625;
    vec3 s = vec3(0.0); float ws = 0.0;
    for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){
      vec2 o = vec2(float(x), float(y)) * stepw;
      vec2 uv = vUv + o * px;
      if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) continue;
      vec3 c = texture2D(t, uv).rgb; vec4 g = texture2D(gN, uv); vec2 m = texture2D(gM, uv).rg;
      float wn = pow(max(0.0, dot(n0, normalize(g.xyz + 1e-5))), 64.0);
      float wz = exp(-abs(g.w - z0) / (slope * length(o) * 1.5 + 0.004 * z0));
      float wl = exp(-abs(lum(c) - l0) / (sl * (sd + 0.02 * l0) + 1e-4));
      float wm = exp(-dot(abs(m - m0), vec2(1.0)) * 12.0);
      float ax = abs(float(x)), ay = abs(float(y));
      float w = (ax<0.5?k[0]:ax<1.5?k[1]:k[2]) * (ay<0.5?k[0]:ay<1.5?k[1]:k[2]) * wn * wz * wl * wm;
      s += c * w; ws += w;
    }
    gl_FragColor = vec4(ws > 1e-5 ? s / ws : c0.rgb, 1.0);
  }`, { t: { value: null }, gN: { value: null }, gM: { value: null }, px: { value: new THREE.Vector2() }, stepw: { value: 1 }, sigmaL: { value: 2 } });
// Agrandissement guidé : la lumière est calculée en petit, les contours et textures viennent des repères en grand
const upscale = shader(`
  varying vec2 vUv; uniform sampler2D t, lN, lM, hN, hM, hA, hR, hS; uniform vec2 lp; uniform float bump;
  void main(){
    vec4 g0 = texture2D(hN, vUv); vec2 m0 = texture2D(hM, vUv).rg; vec3 n0 = normalize(g0.xyz + 1e-5);
    vec2 p = vUv / lp - 0.5, b = floor(p); vec3 s = vec3(0.0), s2 = vec3(0.0); float ws = 0.0, w2 = 0.0;
    for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){
      vec2 q = b + vec2(float(x), float(y)), uv = (q + 0.5) * lp; if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) continue;
      vec2 d = q - p; float wsp = exp(-dot(d, d) * 0.9);
      vec3 c = texture2D(t, uv).rgb; vec4 g = texture2D(lN, uv); vec2 m = texture2D(lM, uv).rg;
      float w = wsp * pow(max(0.0, dot(n0, normalize(g.xyz + 1e-5))), 24.0) * exp(-abs(g.w - g0.w) / (0.012 * g0.w + 0.004)) * exp(-dot(abs(m - m0), vec2(1.0)) * 14.0);
      s += c * w; ws += w; s2 += c * wsp; w2 += wsp;
    }
    vec3 e = ws > 1e-4 ? s / ws : s2 / max(w2, 1e-5);
    float q = (texture2D(hR, vUv).g + 0.02) / (texture2D(hS, vUv).g + 0.02); e *= clamp(mix(1.0, q, bump), 0.45, 1.7);
    gl_FragColor = vec4(e * max(texture2D(hA, vUv).rgb, vec3(0.06)), 1.0);
  }`, { t: { value: null }, lN: { value: null }, lM: { value: null }, hN: { value: null }, hM: { value: null }, hA: { value: null }, hR: { value: null }, hS: { value: null }, bump: { value: 1 }, lp: { value: new THREE.Vector2() } });
const demod = shader("varying vec2 vUv; uniform sampler2D t, gA; void main(){ vec3 a = max(texture2D(gA, vUv).rgb, vec3(0.06)); gl_FragColor = vec4(min(texture2D(t, vUv).rgb / a, vec3(60.0)), 1.0); }", { t: { value: null }, gA: { value: null } });
// points isolés trop brillants (« lucioles ») ramenés au niveau des voisins
const despeckle = shader(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float both;
  float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
  void main(){ vec3 c = texture2D(t, vUv).rgb; float mx = 0.0, mn = 1e9; vec3 av = vec3(0.0);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec3 n = texture2D(t, vUv + vec2(float(x),float(y))*px).rgb; mx = max(mx, lum(n)); mn = min(mn, lum(n)); av += n; }
    float l = lum(c); if(l > mx * 1.15 + 0.01 || (both > 0.5 && l < mn * 0.92)) c = av / 8.0; gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, both: { value: 0 } });

/** Nettoie une passe calculée en petit et la restitue en grand. lo / hi : repères { N, A, M } */
function develop(src, lo, hi, w, h, W, H, { passes = 4, sigma = 1.8, bump = 1, both = 0 } = {}) {
  let a = target(w, h), b = target(w, h);
  despeckle.uniforms.t.value = src.texture; despeckle.uniforms.px.value.set(1 / w, 1 / h); despeckle.uniforms.both.value = both; pass(despeckle, b);
  demod.uniforms.t.value = b.texture; demod.uniforms.gA.value = lo.A.texture; pass(demod, a);
  atrous.uniforms.gN.value = lo.N.texture; atrous.uniforms.gM.value = lo.M.texture; atrous.uniforms.px.value.set(1 / w, 1 / h);
  for (let i = 0; i < passes; i++) {
    atrous.uniforms.t.value = a.texture; atrous.uniforms.stepw.value = 2 ** i; atrous.uniforms.sigmaL.value = sigma / (1 + i * 0.35);
    pass(atrous, b); [a, b] = [b, a];
  }
  const out = target(W, H), u = upscale.uniforms;
  u.t.value = a.texture; u.lN.value = lo.N.texture; u.lM.value = lo.M.texture; u.hN.value = hi.N.texture; u.hM.value = hi.M.texture; u.hA.value = hi.A.texture; u.hR.value = hi.grain.R.texture; u.hS.value = hi.grain.S.texture; u.bump.value = bump; u.lp.value.set(1 / w, 1 / h);
  pass(upscale, out);
  a.dispose(); b.dispose();
  return out;
}

// ---------- Assemblage final : lumière × motif, exposition, courbe photo ----------
const finalMat = shader(`
  varying vec2 vUv; uniform sampler2D tB, tD0, tD1, tD2, tT0, tT1, tT2; uniform vec3 m0, m1, m2; uniform int n;
  uniform float exposure, contrast, saturation, vignette, aspect, fond; uniform vec3 balance; uniform sampler2D tP;
  vec3 tint(sampler2D t, vec3 moy){ vec4 c = texture2D(t, vUv); return mix(moy, c.rgb / max(c.a, 1e-4), smoothstep(0.004, 0.03, c.a)); }
  // courbe « neutre » (Khronos PBR Neutral) : les couleurs imprimées restent fidèles, seuls les blancs sont retenus
  vec3 neutral(vec3 c){ float sc = 0.8 - 0.04, ds = 0.15; float x = min(c.r, min(c.g, c.b)); float off = x < 0.08 ? x - 6.25*x*x : 0.04; c -= off;
    float p = max(c.r, max(c.g, c.b)); if(p < sc) return c; float d = 1.0 - sc; float np = 1.0 - d*d/(p + d - sc); c *= np/p; float g = 1.0 - 1.0/(ds*(p - np) + 1.0); return mix(c, vec3(np), g); }
  void main(){
    vec3 c = texture2D(tB, vUv).rgb;
    if(n > 0) c += max(texture2D(tD0, vUv).rgb, vec3(0.0)) * tint(tT0, m0);
    if(n > 1) c += max(texture2D(tD1, vUv).rgb, vec3(0.0)) * tint(tT1, m1);
    if(n > 2) c += max(texture2D(tD2, vUv).rgb, vec3(0.0)) * tint(tT2, m2);
    c *= exposure * balance;
    if(fond > 0.0) c *= fond / max(dot(texture2D(tP, vUv).rgb, vec3(0.2126,0.7152,0.0722)), 1e-3);
    vec2 q = (vUv - 0.5) * vec2(aspect, 1.0); c *= 1.0 - vignette * dot(q, q);
    c = neutral(c);
    c = pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2));
    float l = dot(c, vec3(0.2126,0.7152,0.0722));
    c = mix(vec3(l), c, saturation);
    c = mix(c, c*c*(3.0-2.0*c), contrast);
    gl_FragColor = vec4(c, 1.0);
  }`, { tB: { value: null }, tD0: { value: null }, tD1: { value: null }, tD2: { value: null }, tT0: { value: null }, tT1: { value: null }, tT2: { value: null }, m0: { value: new THREE.Vector3() }, m1: { value: new THREE.Vector3() }, m2: { value: new THREE.Vector3() }, n: { value: 0 }, exposure: { value: 1 }, contrast: { value: 0.25 }, saturation: { value: 1.04 }, vignette: { value: 0.06 }, aspect: { value: 1 }, fond: { value: 0 }, tP: { value: null }, balance: { value: new THREE.Vector3(1, 1, 1) } });
/** Valeur de lumière qui donne le gris demandé (0..1) après la courbe photo */
function grayFor(target, contrast) {
  const curve = (x) => { let p = x - (x < 0.08 ? x - 6.25 * x * x : 0.04); if (p > 0.76) p = 1 - 0.0576 / (p - 0.52); const y = Math.pow(Math.max(0, Math.min(1, p)), 1 / 2.2); return y + (y * y * (3 - 2 * y) - y) * contrast; };
  let a = 0.1, b = 8; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (curve(m) < target) a = m; else b = m; } return (a + b) / 2;
}
const subMat = shader("varying vec2 vUv; uniform sampler2D a, b; uniform float k; void main(){ gl_FragColor = vec4((texture2D(a, vUv).rgb - texture2D(b, vUv).rgb) * k, 1.0); }", { a: { value: null }, b: { value: null }, k: { value: 1 } });

// Copie à plat pour le traceur : un maillage = une matière, sans groupes (sinon les matières se mélangent)
function flatten(scene) {
  const out = new THREE.Scene();
  out.environment = scene.environment;
  scene.updateMatrixWorld(true);
  scene.traverseVisible((o) => {
    if (o.isLight) { const l = o.clone(); l.matrixWorld.copy(o.matrixWorld); l.matrixAutoUpdate = false; l.matrix.copy(o.matrixWorld); if ("isCircular" in o) l.isCircular = o.isCircular; out.add(l); return; }
    if (!o.isMesh) return;
    const put = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); out.add(m); };
    const bare = (src, start, count) => {
      const g = new THREE.BufferGeometry();
      for (const k of ["position", "normal", "uv"]) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]);
      if (src.index) g.setIndex(new THREE.BufferAttribute(src.index.array.slice(start, start + count), 1));
      else { const idx = new Uint32Array(count); for (let i = 0; i < count; i++) idx[i] = start + i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
      return g;
    };
    const total = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
    if (Array.isArray(o.material)) for (const gr of o.geometry.groups) put(bare(o.geometry, gr.start, gr.count), bareOf(o.material[gr.materialIndex]));
    else put(bare(o.geometry, 0, total), bareOf(o.material));
  });
  out.updateMatrixWorld(true);
  return out;
}

const WHITE = 0.85; // blanc du verre pendant le calcul de la lumière

/**
 * Calcule la lumière d'une prise de vue de W × H pixels.
 * scale : taille du calcul par rapport à l'image ; spp : rayons par pixel pour la pièce ; sppGlass : pour la lumière des verres.
 * glass : [{ key, meshes }] — verres imprimés dont le motif pourra changer ensuite.
 * plate : objet à retirer pour une seconde prise « à vide » ; le fond devient uniforme et ne garde que les ombres (vues studio).
 */
export async function expose({ scene, camera, w: W, h: H, scale = 0.5, spp = 120, sppGlass = 40, glass = [], denoiser = {}, rake = [-3, 2.2, 2], plate = null }) {
  const t0 = performance.now(), w = Math.round(W * scale), h = Math.round(H * scale), tiles = Math.ceil(Math.sqrt((w * h) / 33000)); // carreaux d'environ 180 × 180 px
  renderer.setSize(w, h, false);
  const flat = [];
  for (const g of glass) for (const m of g.meshes) for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (x.name === "verre-imprime" && !flat.some((f) => f.mat === x)) flat.push({ key: g.key, mat: x, map: x.map });
  const set = (key) => { for (const f of flat) { f.mat.map = null; f.mat.color.setScalar(f.key === key ? WHITE : 0); f.mat.needsUpdate = true; } };
  set(null);
  scene.updateMatrixWorld(true);
  tracer.setScene(flatten(scene), camera);
  const tSet = performance.now(), timing = { prepare: Math.round(tSet - t0) };
  const grab = () => { const rt = target(w, h); copyMat.uniforms.t.value = tracer.target.texture; pass(copyMat, rt); return rt; };
  // pièce avec le verre noir : une copie au même nombre de rayons que les verres (bruit identique, donc soustrait)
  const few = glass.length ? sppGlass : 0;
  if (few) await accumulate(few, tiles);
  const ref = few ? grab() : null;
  await accumulate(spp, tiles, !!few);
  const rawB = grab();
  timing.piece = Math.round(performance.now() - tSet);
  const lo = guides(scene, camera, w, h);
  const hi = guides(scene, camera, W, H);
  hi.grain = grain(scene, camera, W, H, rake);
  const light = { w: W, h: H, camera, scene, glass, flat, D: {}, B: develop(rawB, lo, hi, w, h, W, H, denoiser) };
  light.meter = meter(rawB, w, h);
  rawB.dispose();
  for (const g of glass) {
    set(g.key); tracer.updateMaterials();
    await accumulate(few, tiles);
    const a = grab(), d = target(w, h);
    subMat.uniforms.a.value = a.texture; subMat.uniforms.b.value = ref.texture; subMat.uniforms.k.value = 1 / WHITE;
    pass(subMat, d);
    light.D[g.key] = develop(d, lo, hi, w, h, W, H, { passes: 5, sigma: 5, bump: 0, both: 1, ...denoiser.glass });
    a.dispose(); d.dispose();
  }
  if (ref) ref.dispose();
  if (plate) {
    plate.visible = false;
    tracer.setScene(flatten(scene), camera);
    await accumulate(Math.round(spp * 0.6), tiles);
    const raw = grab(), l2 = guides(scene, camera, w, h), h2 = guides(scene, camera, W, H);
    h2.grain = grain(scene, camera, W, H, rake);
    light.P = develop(raw, l2, h2, w, h, W, H, { passes: 7, sigma: 14, bump: 0 });
    raw.dispose(); l2.dispose(); h2.dispose(); h2.grain.R.dispose(); h2.grain.S.dispose();
    plate.visible = true;
  }
  lo.dispose(); hi.dispose(); hi.grain.R.dispose(); hi.grain.S.dispose();
  for (const f of flat) { f.mat.map = f.map; f.mat.color.set(0xffffff); f.mat.needsUpdate = true; }
  light.ms = Math.round(performance.now() - t0); light.timing = timing;
  return light;
}

/** Luminance du 82e centile de la pièce */
function meter(rt, w, h) {
  const buf = new Float32Array(w * h * 4), l = [];
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  for (let i = 0; i < w * h; i += 7) l.push(0.2126 * buf[i * 4] + 0.7152 * buf[i * 4 + 1] + 0.0722 * buf[i * 4 + 2]);
  l.sort((a, b) => a - b);
  return l[Math.floor(l.length * 0.82)] || 1;
}

const avgCache = new Map();
function average(tex) {
  if (avgCache.has(tex.uuid)) return avgCache.get(tex.uuid);
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const ctx = c.getContext("2d"); ctx.drawImage(tex.image, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data; const s = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += (d[i + k] / 255) ** 2.2;
  const v = new THREE.Vector3(s[0] / 1024, s[1] / 1024, s[2] / 1024);
  avgCache.set(tex.uuid, v);
  return v;
}

/** Imprime des motifs sur une prise de vue déjà exposée. textures : { clé: THREE.Texture } */
export function print(light, textures, look = {}) {
  const { w, h, scene, camera, glass } = light;
  renderer.setSize(w, h, false);
  const u = finalMat.uniforms;
  const T = [];
  const hidden = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, colorWrite: true, transparent: false, toneMapped: false });
  hidden.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <dithering_fragment>", "gl_FragColor = vec4(0.0);"); };
  glass.forEach((g, i) => {
    const tex = textures[g.key];
    const lit = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
    const set = new Set(g.meshes);
    const rt = target(w, h);
    withMaterials(scene, () => hidden, () => {
      for (const m of set) m.material = Array.isArray(m.material) ? [lit, hidden] : lit;
      jittered(scene, camera, w, h, 24, rt);
    });
    u[`tD${i}`].value = light.D[g.key].texture; u[`tT${i}`].value = rt.texture; u[`m${i}`].value.copy(average(tex));
    T.push(rt); lit.dispose();
  });
  hidden.dispose();
  u.tB.value = light.B.texture; u.n.value = glass.length; u.aspect.value = w / h;
  u.exposure.value = (look.exposure ?? 1) * (look.key ? look.key / light.meter : 1); u.contrast.value = look.contrast ?? 0.25; u.saturation.value = look.saturation ?? 1.04; u.vignette.value = look.vignette ?? 0.05;
  u.balance.value.set(...(look.balance || [1, 1, 1]));
  u.fond.value = light.P ? grayFor(look.backdrop ?? 0.94, u.contrast.value) : 0; u.tP.value = light.P ? light.P.texture : null; if (light.P) u.exposure.value = 1;
  pass(finalMat, null);
  T.forEach((t) => t.dispose());
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d").drawImage(renderer.domElement, 0, 0);
  return c;
}

export function release(light) {
  light.B.dispose(); light.P?.dispose(); Object.values(light.D).forEach((t) => t.dispose());
  light.scene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
}

/** Projection d'un point du décor dans l'image (0..1, origine en haut à gauche), pour les repères des pièces */
export function project(light, p) {
  const v = new THREE.Vector3(...p).project(light.camera);
  return [(v.x + 1) / 2, (1 - v.y) / 2];
}

/** Aperçu instantané (sans calcul de lumière) pour régler un cadrage */
export function preview(scene, camera, w, h) {
  renderer.setSize(w, h, false);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x998877, 2.2); const dir = new THREE.DirectionalLight(0xffffff, 1.4); dir.position.set(1.5, 3, 2.5);
  scene.add(hemi, dir);
  const cs = renderer.outputColorSpace; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setRenderTarget(null); renderer.setClearColor(0xdfe8ee, 1);
  renderer.render(scene, camera);
  renderer.outputColorSpace = cs;
  scene.remove(hemi, dir);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d").drawImage(renderer.domElement, 0, 0);
  return c;
}
