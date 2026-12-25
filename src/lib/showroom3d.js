// Showroom virtuel : toutes les pièces à taille réelle dans une grande salle.
// Glisser pour regarder, toucher une pièce pour la voir de près ; casque VR : « Entrer en VR ».
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { products, motif, modelUrl, sizeOf } from "./data.js";
import { vraiVerre } from "./verre.js";
import { environment, limestoneTexture, tileTexture, MAT, box, plant, woodTable, rug, wall, HEIGHT, std } from "./atelier/rooms.js";
import { makeRenderer, setupXR, enterXR, xrSupported } from "./vr.js";

/**
 * Monte le showroom dans « wrap ». Renvoie { focus(id), enterXR(), dispose() }.
 * cb.onLoaded(produits), cb.onSelect(produit), cb.onXR(disponible), cb.onTouch()
 */
export async function mountShowroom(wrap, cb = {}) {
let disposed = false;
const coarse = matchMedia("(pointer: coarse)").matches;
const renderer = makeRenderer();
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
wrap.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#ffffff");
const camera = new THREE.PerspectiveCamera(coarse ? 64 : 55, 1, 0.05, 80);
const mats = MAT();

// ---------- La salle ----------
const X0 = -7, X1 = 7, Z0 = -6, Z1 = 4;
const byId = Object.fromEntries(products().map((p) => [p.id, p]));
const sz = (id) => (byId[id] ? sizeOf(byId[id], byId[id].defaultSize) : null);
const doorH = sz("porte-battante"), barn = sz("porte-coulissante-applique");
const holes = [];
if (doorH) holes.push({ a: -4.2, y: 0, w: doorH.w / 100 + 0.012, h: doorH.h / 100 + 0.016 });
if (barn) holes.push({ a: -1.3, y: 0, w: barn.w / 100 - 0.06, h: barn.h / 100 - 0.04 });

const hall = new THREE.Group();
const floorTex = limestoneTexture();
floorTex.repeat.set((X1 - X0) / 2.4, (Z1 - Z0) / 2.4);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), std(0xffffff, 0.55, { map: floorTex }));
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, (Z0 + Z1) / 2);
floor.receiveShadow = true;
hall.add(floor);
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), mats.ceiling);
ceil.rotation.x = Math.PI / 2;
ceil.position.set(0, HEIGHT, (Z0 + Z1) / 2);
hall.add(ceil);
wall(hall, mats.wall, "x", Z0 - 0.05, X0, X1, holes);
wall(hall, mats.wall, "x", Z1 + 0.05, X0, X1);
wall(hall, mats.wall, "z", X0 - 0.05, Z0, Z1);
wall(hall, mats.wall, "z", X1 + 0.05, Z0, Z1);
// couloir derrière les portes
const corridor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 1.8), std(0xffffff, 0.55, { map: floorTex.clone() }));
corridor.rotation.x = -Math.PI / 2;
corridor.position.set(0, 0, Z0 - 1.0);
hall.add(corridor);
hall.add(box(X1 - X0, HEIGHT, 0.1, mats.wall, 0, HEIGHT / 2, Z0 - 1.95));
// coin salle de bain carrelé
const tile = tileTexture("#eeece8", "#d8d5cf", 4, 8, 5);
tile.repeat.set(2.4, 1.4);
const tileMat = std(0xffffff, 0.3, { map: tile });
hall.add(box(X1 - 2.4, HEIGHT, 0.02, tileMat, (2.4 + X1) / 2, HEIGHT / 2, Z0 + 0.01));
const ftile = tileTexture("#cfcdc8", "#b9b6b0", 4, 4, 8);
ftile.repeat.set(3, 1.4);
const ftileMesh = new THREE.Mesh(new THREE.PlaneGeometry(X1 - 2.4, 1.7), std(0xffffff, 0.35, { map: ftile }));
ftileMesh.rotation.x = -Math.PI / 2;
ftileMesh.position.set((2.4 + X1) / 2, 0.002, Z0 + 0.85);
ftileMesh.receiveShadow = true;
hall.add(ftileMesh);
scene.add(hall);

// meubles d'accompagnement
rug(scene, -2.7, 0.9, 2.2, 1.6, "#b9ad9b", "#9f907b");
rug(scene, 2.5, 0.9, 1.9, 1.6, "#d9cfbf", "#2f4f6f");
if (byId["table-basse-zelie"]) rug(scene, -4.2, -2.5, 2.1, 1.5, "#ece6da", "#c9b79c"); // clair : le verre transparent se voit mieux
plant(scene, -6.3, 3.3, 1.7, mats);
plant(scene, 6.3, 3.3, 1.5, mats);
plant(scene, -6.3, -5.4, 1.4, mats);

scene.add(new THREE.HemisphereLight(0xffffff, 0xcdbfa9, 0.6));
const sun = new THREE.DirectionalLight(0xfff1de, 2.0);
sun.position.set(4, 8, 6);
sun.target.position.set(0, 0, -1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 30 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// ---------- Emplacements ----------
const thick = (id) => (byId[id]?.model.thickness || 8) / 1000;
const PLACES = {
  "table-hammamet": { pos: [0, 0, -1.7] },
  "table-basse-zelie": { pos: [-4.2, 0.012, -2.5] },
  "table-basse-carthage": { pos: [-2.7, 0, 0.9], rot: 0.2 },
  "table-basse-medina": { pos: [2.5, 0, 0.9] },
  "echiquier-verre": { pos: [4.7, 0, -1.6], table: true },
  "jeu-echecs-medina": { pos: [5.5, 0, 0.9], table: true, rot: -0.4 },
  "tableau-paysage": { wall: -4.3, y: 1.55 },
  "tableau-portrait": { wall: -2.3, y: 1.62 },
  "tableau-carre": { wall: -0.3, y: 1.55 },
  "triptyque": { wall: 1.9, y: 1.6 },
  "tableau-turban-dore": { pos: [0.85, 1.6, Z0 + 0.001] }, // mur du fond, éclairé et visible dès l'entrée
  "porte-battante": { pos: [-4.2, 0, Z0 - 0.05] },
  "porte-coulissante-applique": { pos: [-1.3, 0, Z0 + thick("porte-coulissante-applique") / 2 + 0.069] },
  "paroi-walk-in": { walkin: true },
  "porte-douche-coulissante": { pos: [5.75, 0, -4.85], alcove: true },
};

function place(p, model) {
  const g = new THREE.Group();
  g.add(model);
  g.userData.product = p.id;
  const s = sizeOf(p, p.defaultSize);
  const P = PLACES[p.id];
  if (!P) {
    const i = extras++;
    g.position.set(-4 + i * 2.2, 0, 2.6);
    return g;
  }
  if (P.wall !== undefined) {
    g.rotation.y = Math.PI / 2;
    g.position.set(X0 + 0.001, P.y, P.wall);
  } else if (P.walkin) {
    const W = s.w / 100, px = 3.2, t = thick(p.id);
    const xs = px + 0.8 + t / 2 + 0.01, depth = Math.max(1.1, 0.62 * W + 0.25);
    scene.add(box(0.1, HEIGHT, depth, tileMat, xs + 0.05, HEIGHT / 2, Z0 + depth / 2));
    g.rotation.y = -Math.PI / 2;
    g.position.set(px, 0, Z0 + W / 2);
  } else {
    let y = P.pos[1];
    if (P.table) y = woodTable(scene, P.pos[0], P.pos[2], 0.8, 0.6, 0.62, mats);
    if (P.alcove) {
      const W = s.w / 100, z = P.pos[2];
      for (const sx of [-1, 1]) scene.add(box(0.12, HEIGHT, z - Z0, tileMat, P.pos[0] + sx * (W / 2 + 0.06), HEIGHT / 2, (z + Z0) / 2));
    }
    g.position.set(P.pos[0], y, P.pos[2]);
    g.rotation.y = P.rot || 0;
  }
  return g;
}
let extras = 0;

/** Ombre d'un verre teinté : ses vitres couchées sur le sol le long des rayons du soleil. Deux vitres superposées donnent une ombre plus foncée. */
function ombreDeVerre(racine, y) {
  const d = sun.position.clone().sub(sun.target.position), a = d.x / d.y, b = d.z / d.y, part = 0.62; // part de la lumière qui vient du soleil
  const couche = new THREE.Matrix4().set(1, -a, 0, a * y, 0, 0, 0, y, 0, -b, 1, b * y, 0, 0, 0, 1);
  racine.traverse((o) => {
    if (!o.isMesh || !/-teinte$/.test(o.material.name)) return;
    const [r, v, bl] = o.material.userData.teinte.map((t) => 1 - part + part * t);
    const m = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(r, v, bl), blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, toneMapped: false }));
    m.matrixAutoUpdate = false;
    m.matrix.multiplyMatrices(couche, o.matrixWorld);
    m.frustumCulled = false;
    scene.add(m);
  });
}

// ---------- Chargement ----------
const loader = new GLTFLoader();
const placed = [];
const env = await environment(renderer);
scene.environment = env;
const list = products();
await Promise.all(list.map(async (p) => {
  try {
    let src = modelUrl(p, p.defaultSize, p.defaultMotif);
    if (!src) { const { buildGlbUrl } = await import("./glb.js"); src = await buildGlbUrl(p, sizeOf(p, p.defaultSize), motif(p.defaultMotif)); }
    const gltf = await loader.loadAsync(src);
    gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.product = p.id; } });
    const verre = vraiVerre(gltf.scene, { reflets: 0.7 }); // sans effet sur le verre imprimé, opaque
    const g = place(p, gltf.scene);
    scene.add(g);
    g.updateMatrixWorld(true);
    if (verre.nombre) ombreDeVerre(g, g.position.y + 0.0015);
    const b = new THREE.Box3().setFromObject(g);
    placed.push({ p, g, box: b, normal: new THREE.Vector3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y)) });
  } catch (err) { console.error(p.id, err); }
}));
if (disposed) { renderer.dispose(); return null; }
cb.onLoaded?.(placed.sort((a, b) => list.indexOf(a.p) - list.indexOf(b.p)).map((e) => e.p));

// ---------- Caméra et commandes ----------
camera.position.set(0, 2.05, 3.5);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.85, -2.2);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 0.4;
controls.maxDistance = 9;
controls.maxPolarAngle = Math.PI * 0.49;
controls.update();

let fly = null;
function focus(entry) {
  const c = entry.box.getCenter(new THREE.Vector3());
  const size = entry.box.getSize(new THREE.Vector3());
  const recul = entry.p.placement === "wall" ? 1.7 : 1.45; // un tableau garde de l'air : la carte ne couvre pas son cadre
  const d = THREE.MathUtils.clamp(Math.max(size.x, size.y, size.z) * recul, 1.1, 3.2);
  const to = c.clone().addScaledVector(entry.normal, d);
  to.y = THREE.MathUtils.clamp(c.y + 0.45, 1.15, 1.8);
  to.x = THREE.MathUtils.clamp(to.x, X0 + 0.4, X1 - 0.4);
  to.z = THREE.MathUtils.clamp(to.z, Z0 + 0.4, Z1 - 0.4);
  fly = { t0: performance.now(), from: camera.position.clone(), fromT: controls.target.clone(), to, toT: c, dur: matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 900 };
  showCard(entry.p);
}

function showCard(p) { cb.onSelect?.(p); }

// toucher une pièce
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; cb.onTouch?.(); fly = null; });
renderer.domElement.addEventListener("pointerup", (e) => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(placed.map((x) => x.g), true)[0];
  if (hit) {
    let o = hit.object;
    while (o && !o.userData.product) o = o.parent;
    const entry = o && placed.find((x) => x.p.id === o.userData.product);
    if (entry) focus(entry);
  }
});

// ---------- Casque VR ----------
let updateXR = () => {};
const xr = await xrSupported();
if (xr) updateXR = setupXR(renderer, scene, 0);
cb.onXR?.(xr);

// ---------- Boucle ----------
const resize = () => {
  const w = wrap.clientWidth, h = wrap.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
};
const ro = new ResizeObserver(resize);
ro.observe(wrap);
resize();

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
renderer.setAnimationLoop((now) => {
  if (renderer.xr.isPresenting) { updateXR(); renderer.render(scene, camera); return; }
  if (fly) {
    const t = Math.min(1, (now - fly.t0) / fly.dur), k = ease(t);
    camera.position.lerpVectors(fly.from, fly.to, k);
    controls.target.lerpVectors(fly.fromT, fly.toT, k);
    if (t >= 1) fly = null;
  }
  controls.update();
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, X0 + 0.3, X1 - 0.3);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, Z0 + 0.3, Z1 - 0.3);
  camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.35, 2.55);
  renderer.render(scene, camera);
});

return {
  focus(id) { const e = placed.find((x) => x.p.id === id); if (e) focus(e); },
  enterXR: () => enterXR(renderer),
  dispose() {
    disposed = true;
    renderer.setAnimationLoop(null);
    ro.disconnect();
    renderer.xr.getSession()?.end().catch(() => {});
    scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
    renderer.dispose();
    renderer.domElement.remove();
  },
};
}
