// Atelier de génération (navigateur). Appelé par tools/generate.mjs via window.zk.*
// Chaque fichier produit est envoyé à Node par window.zkSave(chemin relatif à public/, base64).
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { drawMotif, isChess } from "/src/lib/atelier/motifs.js";
import { buildModel, printSize, canvasTexture } from "/src/lib/atelier/models.js";
import { buildRoom, environment } from "/src/lib/atelier/rooms.js";

const SS = Number(new URLSearchParams(location.search).get("ss") || 2); // suréchantillonnage
const catalogue = await (await fetch("/public/data/catalogue.json", { cache: "no-store" })).json();
await document.fonts.load('700 40px "Noto Sans"');

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const env = await environment(renderer);

// ---------- Utilitaires ----------
const product = (id) => catalogue.products.find((p) => p.id === id);
const sizeOf = (p, id) => p.sizes.find((s) => s.id === id);

async function toBase64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}
const toBlob = (canvas, type, q) => new Promise((r) => canvas.toBlob(r, type, q));
async function save(path, blob) {
  await window.zkSave(path, await toBase64(blob));
  return path;
}
function resize(src, w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, w, h);
  return c;
}

function texture(p, size, motif, maxPx) {
  const ps = printSize(p, size);
  return canvasTexture(drawMotif(motif, { ...ps, maxPx }));
}

// Libère la mémoire graphique, sauf la texture du motif partagée entre les prises de vue
function disposeTree(obj, keep) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) { if (m.map && m.map !== keep) m.map.dispose(); m.dispose(); }
  });
}

// Recule la caméra jusqu'à ce que la boîte occupe « fill » du cadre
function fit(camera, box, dir, aspect, fill = 0.84, center) {
  const c = center || box.getCenter(new THREE.Vector3());
  const corners = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
  camera.aspect = aspect;
  let dist = box.getSize(new THREE.Vector3()).length() * 1.2;
  for (let k = 0; k < 8; k++) {
    camera.position.copy(c).addScaledVector(dir, dist);
    camera.lookAt(c);
    camera.near = dist / 50; camera.far = dist * 20;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    let m = 0;
    for (const p of corners) { const v = p.clone().project(camera); m = Math.max(m, Math.abs(v.x), Math.abs(v.y)); }
    dist *= m / fill;
  }
  camera.position.copy(c).addScaledVector(dir, dist);
  camera.lookAt(c);
  camera.updateProjectionMatrix();
}

const dirFrom = (az, el) => {
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
};

function render(scene, camera, w, h) {
  renderer.setSize(w * SS, h * SS, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  return resize(renderer.domElement, w, h);
}

// ---------- Studio (fond clair sans couture, ombres douces) ----------
function studio(p, model) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#f3f2ef");
  scene.environment = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe7e2d9, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0003;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 20 });
  scene.add(key, key.target);
  const wall = p.placement === "wall";
  const box = new THREE.Box3().setFromObject(model);
  if (wall) {
    const h = box.max.y - box.min.y;
    model.position.y += -box.min.y + 0.25;
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.2 }));
    catcher.receiveShadow = true;
    catcher.position.set(0, h / 2, -0.001);
    scene.add(catcher);
    key.position.set(-1.6, 2.6 + h, 3.2);
    key.target.position.set(0, h / 2 + 0.25, 0);
  } else {
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.24 }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.receiveShadow = true;
    scene.add(catcher);
    key.position.set(-2.2, 5, 3);
  }
  scene.add(model);
  model.updateMatrixWorld(true);
  return scene;
}

function views(p) {
  const t = p.model.type;
  if (t === "table-rect" || t === "table-dining") return { studio: [34, 30], face: [0, 89.5] };
  if (t === "table-round") return { studio: [30, 32], face: [0, 89.5] };
  if (t === "chessboard") return { studio: [24, 40], face: [0, 89.5] };
  if (t === "wall-panel" || t === "wall-triptych") return { studio: [24, 6], face: [0, 0] };
  if (t === "door-barn") return { studio: [26, 6], face: [0, 0] };
  return { studio: [30, 8], face: [0, 2] };
}

// Point de détail (coin, quincaillerie) en coordonnées du modèle
function detail(p, size) {
  const W = (size.w || 0) / 100, H = (size.h || 0) / 100, D = (size.d || 0) / 100;
  switch (p.model.type) {
    case "table-rect":
    case "table-dining": return { target: [W / 2 - 0.12, H - 0.02, D / 2 - 0.08], dir: [0.55, 0.28, 0.8], dist: 0.62 };
    case "table-round": return { target: [W * 0.32, H - 0.02, W * 0.32], dir: [0.7, 0.32, 0.65], dist: 0.62 };
    case "chessboard": return p.model.pieces
      ? { target: [0.02, 0.05, W / 2 - W * 0.17], dir: [0.15, 0.45, 0.9], dist: 0.36 }
      : { target: [W / 2 - 0.06, 0.01, W / 2 - 0.06], dir: [0.4, 0.65, 0.65], dist: 0.32 };
    case "wall-panel": return { target: [W / 2 - 0.08, H / 2 - 0.08, 0.02], dir: [0.55, 0.25, 0.8], dist: 0.42 };
    case "wall-triptych": return { target: [0, H / 2 - 0.1, 0.02], dir: [0.45, 0.2, 0.87], dist: 0.55 };
    case "shower-fixed": return { target: [-W / 2 + W * 0.62, H - 0.08, 0], dir: [0.55, -0.1, 0.83], dist: 0.75 };
    case "shower-sliding": return { target: [W / 2 - 0.12, 1.05, 0.03], dir: [0.5, 0.1, 0.86], dist: 0.7 };
    case "door-hinged": return { target: [W / 2 - 0.12, 1.05, 0.02], dir: [0.5, 0.1, 0.86], dist: 0.7 };
    case "door-barn": return { target: [W / 2 - 0.14, H - 0.05, 0], dir: [0.45, 0.05, 0.9], dist: 0.85 };
    default: return { target: [0, 0.5, 0], dir: [0.5, 0.3, 0.8], dist: 1 };
  }
}

// Vue à plat du verre imprimé : le motif tel qu'il sera imprimé, avec le chant du verre et une ombre douce
function faceImage(p, s, art) {
  const S = 1200, c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f3f2ef";
  ctx.fillRect(0, 0, S, S);
  const ps = printSize(p, s);
  const type = p.model.type;
  const round = type === "table-round";
  const panels = type === "wall-triptych" ? 3 : 1;
  const gap = type === "wall-triptych" ? (p.model.gap || 4) : 0;
  const k = Math.min(980 / ps.cmW, 980 / ps.cmH);
  const w = ps.cmW * k, h = ps.cmH * k;
  const x0 = (S - w) / 2, y0 = (S - h) / 2;
  const pw = (ps.cmW - gap * (panels - 1)) / panels;
  for (let i = 0; i < panels; i++) {
    const px = x0 + i * (pw + gap) * k, ww = pw * k;
    const shape = () => {
      ctx.beginPath();
      if (round) ctx.arc(S / 2, S / 2, w / 2, 0, Math.PI * 2);
      else ctx.roundRect(px, y0, ww, h, 5);
    };
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.2)"; ctx.shadowBlur = 46; ctx.shadowOffsetY = 20;
    shape(); ctx.fillStyle = "#cfd8d4"; ctx.fill();
    ctx.restore();
    ctx.save();
    shape(); ctx.clip();
    const sx = (i * (pw + gap)) / ps.cmW * art.width;
    ctx.drawImage(art, sx, 0, (pw / ps.cmW) * art.width, art.height, px, y0, ww, h);
    const sheen = ctx.createLinearGradient(px, y0, px + ww, y0 + h);
    sheen.addColorStop(0, "rgba(255,255,255,0.14)"); sheen.addColorStop(0.45, "rgba(255,255,255,0)"); sheen.addColorStop(1, "rgba(255,255,255,0.06)");
    ctx.fillStyle = sheen; ctx.fillRect(px, y0, ww, h);
    ctx.restore();
    shape(); ctx.lineWidth = 4; ctx.strokeStyle = "rgba(168,198,188,0.95)"; ctx.stroke();
    shape(); ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.stroke();
  }
  return c;
}

// ---------- API appelée par Node ----------
window.zk = {
  ready: true,

  async swatch(motif) {
    const chess = isChess(motif);
    const c = drawMotif(motif, chess ? { cmW: 40, cmH: 40, maxPx: 480 } : { cmW: 32, cmH: 32, maxPx: 480 });
    const out = resize(c, 240, 240);
    return [await save(`assets/motifs/${motif}.webp`, await toBlob(out, "image/webp", 0.9))];
  },

  async glb(productId, sizeId, motif) {
    const p = product(productId), s = sizeOf(p, sizeId);
    const tex = texture(p, s, motif, 1024);
    const model = buildModel(p, s, tex);
    const exporter = new GLTFExporter();
    const buf = await exporter.parseAsync(model, { binary: true, maxTextureSize: 1024 });
    disposeTree(model);
    return [await save(`assets/models/${productId}/${sizeId}--${motif}.glb`, new Blob([buf], { type: "model/gltf-binary" }))];
  },

  async renders(productId, motif, shots = ["studio", "face", "detail", "scene"]) {
    const p = product(productId), s = sizeOf(p, p.defaultSize);
    const tex = texture(p, s, motif, 2048);
    const out = [];
    const dir = `assets/products/${productId}/${motif}`;
    const views_ = views(p);
    for (const shot of shots) {
      if (shot === "face") {
        const flat = faceImage(p, s, tex.image);
        out.push(await save(`${dir}/face.webp`, await toBlob(flat, "image/webp", 0.88)));
        out.push(await save(`${dir}/face-600.webp`, await toBlob(resize(flat, 600, 600), "image/webp", 0.86)));
        continue;
      }
      const model = buildModel(p, s, tex);
      const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
      let canvas;
      if (shot === "scene") {
        const room = buildRoom(p, s, model);
        const scene = new THREE.Scene();
        scene.environment = env;
        scene.background = new THREE.Color("#ffffff");
        scene.add(room.group);
        camera.fov = room.shot.fov;
        camera.position.set(...room.shot.position);
        camera.lookAt(new THREE.Vector3(...room.shot.target));
        renderer.toneMappingExposure = 0.88;
        canvas = render(scene, camera, 1600, 1000);
        renderer.toneMappingExposure = 1.0;
        out.push(await save(`${dir}/scene.webp`, await toBlob(canvas, "image/webp", 0.84)));
        out.push(await save(`${dir}/scene-800.webp`, await toBlob(resize(canvas, 800, 500), "image/webp", 0.82)));
        disposeTree(room.group, tex);
        continue;
      }
      const scene = studio(p, model);
      const box = new THREE.Box3().setFromObject(model);
      if (shot === "detail") {
        const d = detail(p, s);
        const target = new THREE.Vector3(...d.target).applyMatrix4(model.matrixWorld);
        camera.fov = 32;
        camera.position.copy(target).addScaledVector(new THREE.Vector3(...d.dir).normalize(), d.dist);
        camera.lookAt(target);
        camera.near = 0.01; camera.far = 50;
      } else {
        const [az, el] = shot === "face" ? views_.face : views_.studio;
        camera.fov = shot === "face" ? 18 : 28;
        fit(camera, box, dirFrom(az, el), 1, shot === "face" ? 0.9 : 0.8);
      }
      canvas = render(scene, camera, 1200, 1200);
      out.push(await save(`${dir}/${shot}.webp`, await toBlob(canvas, "image/webp", 0.86)));
      out.push(await save(`${dir}/${shot}-600.webp`, await toBlob(resize(canvas, 600, 600), "image/webp", 0.84)));
      disposeTree(model, tex);
    }
    tex.dispose();
    return out;
  },

  async icons() {
    const out = [];
    const draw = (size, pad, bg = "#111111", fg = "#ffdb00", radius = 0) => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const ctx = c.getContext("2d");
      ctx.fillStyle = bg;
      if (radius) { ctx.beginPath(); ctx.roundRect(0, 0, size, size, radius); ctx.fill(); }
      else ctx.fillRect(0, 0, size, size);
      const s = (size - pad * 2) / 64;
      ctx.translate(pad, pad); ctx.scale(s, s);
      ctx.fillStyle = fg;
      ctx.beginPath();
      [[14, 14], [50, 14], [50, 21], [25, 43], [50, 43], [50, 50], [14, 50], [14, 43], [39, 21], [14, 21]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.fill();
      return c;
    };
    for (const [name, size, pad] of [["icon-192", 192, 0], ["icon-512", 512, 0], ["maskable-512", 512, 96], ["apple-touch-icon", 180, 0], ["favicon-32", 32, 0]]) {
      out.push(await save(`assets/icons/${name}.png`, await toBlob(draw(size, pad), "image/png")));
    }
    return out;
  },

  // Tirages de la scène 3D de l'accueil : plaque de 60 × 90 cm
  async print(motif) {
    const c = drawMotif(motif, { cmW: 60, cmH: 90, maxPx: 1200 });
    return [await save(`assets/prints/${motif}.webp`, await toBlob(c, "image/webp", 0.88))];
  },

  // Aperçu rapide d'un motif dans la page (pour vérifier le dessin)
  preview(motif, cmW = 60, cmH = 60) {
    const c = drawMotif(motif, { cmW, cmH, maxPx: 600 });
    document.getElementById("out").appendChild(c);
    return c.toDataURL("image/jpeg", 0.85);
  },
};
