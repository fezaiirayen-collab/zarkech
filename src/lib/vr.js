// Visite VR : le produit installé dans une pièce aménagée.
// Ordinateur et téléphone : on tourne autour (ou on bouge le téléphone, gyroscope).
// Casque VR (Quest, Pico, Vision Pro…) : « Entrer en VR », déplacement en visant le sol avec la manette.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildRoom, environment } from "./atelier/rooms.js";
import { vraiVerre } from "./verre.js";
import { icon, esc, html, toast } from "./ui.js";

export function makeRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.xr.enabled = true;
  return renderer;
}

export async function xrSupported() {
  try { return !!(navigator.xr && (await navigator.xr.isSessionSupported("immersive-vr"))); } catch { return false; }
}

/** Session VR avec déplacement : viser le sol avec la manette puis appuyer sur la gâchette */
export function setupXR(renderer, scene, floorY = 0) {
  let base = null;
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fd0dc }));
  marker.visible = false;
  scene.add(marker);
  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
  const hit = new THREE.Vector3();
  const tmp = new THREE.Matrix4();
  const controllers = [0, 1].map((i) => {
    const c = renderer.xr.getController(i);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffffff }));
    line.scale.z = 5;
    c.add(line);
    c.addEventListener("selectstart", () => (c.userData.aim = true));
    c.addEventListener("selectend", () => {
      c.userData.aim = false;
      if (!marker.visible || !base) return;
      const t = new XRRigidTransform({ x: -hit.x, y: 0, z: -hit.z, w: 1 });
      renderer.xr.setReferenceSpace(base.getOffsetReferenceSpace(t));
      marker.visible = false;
    });
    scene.add(c);
    return c;
  });
  renderer.xr.addEventListener("sessionstart", () => { base = renderer.xr.getReferenceSpace(); });
  return function update() {
    marker.visible = false;
    for (const c of controllers) {
      if (!c.userData.aim) continue;
      tmp.identity().extractRotation(c.matrixWorld);
      ray.ray.origin.setFromMatrixPosition(c.matrixWorld);
      ray.ray.direction.set(0, 0, -1).applyMatrix4(tmp);
      if (ray.ray.intersectPlane(floor, hit)) { marker.position.copy(hit); marker.visible = true; }
    }
  };
}

export async function enterXR(renderer, onEnd) {
  const session = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor", "bounded-floor"] });
  renderer.xr.setReferenceSpaceType("local-floor");
  await renderer.xr.setSession(session);
  session.addEventListener("end", () => onEnd && onEnd());
  return session;
}

// ---------- Gyroscope (téléphone) ----------
export function gyroController(camera) {
  const zee = new THREE.Vector3(0, 0, 1), euler = new THREE.Euler(), q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
  let state = null, offset = null;
  const onOrient = (e) => { if (e.alpha != null) state = e; };
  return {
    async start() {
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== "granted") throw new Error("refusé");
      }
      offset = null;
      window.addEventListener("deviceorientation", onOrient);
    },
    stop() { window.removeEventListener("deviceorientation", onOrient); state = null; },
    update() {
      if (!state) return;
      const orient = THREE.MathUtils.degToRad((screen.orientation && screen.orientation.angle) || window.orientation || 0);
      const alpha = THREE.MathUtils.degToRad(state.alpha), beta = THREE.MathUtils.degToRad(state.beta), gamma = THREE.MathUtils.degToRad(state.gamma);
      if (offset === null) {
        // le premier relevé garde la direction actuelle de la caméra
        const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
        offset = Math.atan2(-dir.x, -dir.z) - alpha;
      }
      euler.set(beta, alpha + offset, -gamma, "YXZ");
      camera.quaternion.setFromEuler(euler);
      camera.quaternion.multiply(q1);
      camera.quaternion.multiply(q0.setFromAxisAngle(zee, -orient));
    },
  };
}

/**
 * Ouvre la visite VR d'un produit.
 * @param {{product, size, src, motif?, canvas?, title}} o  src : fichier GLB ; canvas : image du client à imprimer (optionnel)
 */
export async function openVR({ product, size, src, motif, canvas, title }) {
  const opener = document.activeElement;
  const coarse = matchMedia("(pointer: coarse)").matches;
  const layer = html(`<div class="vr-layer" role="dialog" aria-modal="true" aria-label="Visite VR : ${esc(title)}">
    <div class="vr-top"><strong>${esc(title)}</strong><button class="round" type="button" data-vr-close aria-label="Fermer la visite VR">${icon("close")}</button></div>
    <div class="vr-canvas"><div class="vr-loading">Préparation de la pièce…</div><span class="vr-hint" hidden></span></div>
    <div class="vr-bottom">
      <button class="btn btn-primary" type="button" data-vr-xr hidden>${icon("vr")}Entrer en VR</button>
      <button class="btn btn-secondary" type="button" data-vr-gyro aria-pressed="false" hidden>${icon("gyro")}Bouger le téléphone</button>
      <button class="btn btn-secondary" type="button" data-vr-reset>${icon("rotate")}Recentrer</button>
    </div>
  </div>`);
  document.body.appendChild(layer);
  document.documentElement.style.overflow = "hidden";
  const box = layer.querySelector(".vr-canvas");
  const hint = layer.querySelector(".vr-hint");

  const renderer = makeRenderer();
  box.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#ffffff");
  const ANGLE = coarse ? 66 : 58, camera = new THREE.PerspectiveCamera(ANGLE, 1, 0.05, 60);
  let controls, room, gyro = null, gyroOn = false, closed = false, updateXR = () => {};

  const resize = () => {
    const w = box.clientWidth, h = box.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / Math.max(1, h);
    // téléphone couché : jamais plus de 90° en largeur, sinon la pièce s'étire et le produit devient tout petit
    camera.fov = Math.min(ANGLE, THREE.MathUtils.radToDeg(2 * Math.atan(1 / camera.aspect)));
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(box);

  const close = () => {
    if (closed) return;
    closed = true;
    const s = renderer.xr.getSession();
    if (s) s.end().catch(() => {});
    renderer.setAnimationLoop(null);
    if (gyro) gyro.stop();
    ro.disconnect();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); }
    });
    renderer.dispose();
    layer.remove();
    document.documentElement.style.overflow = "";
    document.removeEventListener("keydown", onKey);
    if (opener && opener.focus) opener.focus();
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  layer.querySelector("[data-vr-close]").addEventListener("click", close);
  layer.querySelector("[data-vr-close]").focus();

  try {
    const [env, gltf] = await Promise.all([environment(renderer), new GLTFLoader().loadAsync(src)]);
    if (closed) return;
    scene.environment = env;
    const model = gltf.scene;
    // un produit peut avoir sa propre pièce, préparée dans Blender ; si elle ne se charge pas, la pièce habituelle la remplace
    if (product.salon) room = await import("./salon.js").then((s) => s.salonCuit({ product, motif, model, renderer, scene })).catch((err) => { console.error(err); return null; });
    if (closed) return;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      if (canvas) for (const m of [].concat(o.material)) {
        if (m.name !== "verre-imprime") continue;
        const t = new THREE.CanvasTexture(canvas);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        m.map = t; m.needsUpdate = true;
      }
    });
    if (!room) { vraiVerre(model); room = buildRoom(product, size, model); }
    scene.add(room.group);
  } catch (err) {
    box.querySelector(".vr-loading").textContent = "La pièce n'a pas pu être chargée. Vérifiez votre connexion puis réessayez.";
    console.error(err);
    return;
  }
  box.querySelector(".vr-loading").remove();

  camera.position.set(...room.shot.position);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(room.focus);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 0.5;
  controls.maxDistance = 4.2;
  controls.maxPolarAngle = Math.PI * 0.49;
  if (room.tour) [controls.minAzimuthAngle, controls.maxAzimuthAngle] = room.tour;
  controls.update();
  const home = { pos: camera.position.clone(), target: controls.target.clone() };
  const b = room.bounds, m = 0.25;
  hint.textContent = coarse ? "Glissez pour tourner autour, pincez pour vous approcher" : "Glissez pour tourner autour, molette pour vous approcher";
  hint.hidden = false;
  setTimeout(() => (hint.hidden = true), 4000);

  // Gyroscope
  if (coarse && "DeviceOrientationEvent" in window) {
    const btn = layer.querySelector("[data-vr-gyro]");
    btn.hidden = false;
    btn.addEventListener("click", async () => {
      if (!gyroOn) {
        gyro = gyro || gyroController(camera);
        try { await gyro.start(); } catch { toast("Le gyroscope n'est pas autorisé sur ce téléphone."); return; }
        gyroOn = true; controls.enabled = false;
      } else {
        gyro.stop(); gyroOn = false; controls.enabled = true;
        camera.position.copy(home.pos); controls.target.copy(home.target); controls.update();
      }
      btn.setAttribute("aria-pressed", gyroOn);
    });
  }
  layer.querySelector("[data-vr-reset]").addEventListener("click", () => {
    if (gyroOn) { gyro.stop(); gyroOn = false; controls.enabled = true; layer.querySelector("[data-vr-gyro]").setAttribute("aria-pressed", "false"); }
    camera.position.copy(home.pos); controls.target.copy(home.target); controls.update();
  });

  // Casque VR
  if (await xrSupported()) {
    updateXR = setupXR(renderer, scene, 0);
    const btn = layer.querySelector("[data-vr-xr]");
    btn.hidden = false;
    btn.addEventListener("click", async () => {
      try { await enterXR(renderer); } catch { toast("Le casque VR n'a pas pu démarrer la visite."); }
    });
  }

  renderer.setAnimationLoop(() => {
    if (renderer.xr.isPresenting) updateXR();
    else if (gyroOn) gyro.update();
    else {
      controls.update();
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, b.x0 + m, b.x1 - m);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, b.z0 + m, b.z1 - m);
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.3, 2.5);
    }
    renderer.render(scene, camera);
  });
  resize();
}
