// Plaque de verre en 3D : une tête d'impression, inclinée comme la fente du logo, la traverse
// et le motif choisi s'imprime au dos du verre.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { url } from "../lib/data.js";

const W = 0.9, H = 1.35, T = 0.012; // plaque de 60 × 90 cm à l'échelle de la scène
const PHI = Math.atan(0.7855), REACH = W / 2 + (H / 2) * 0.7855; // pente du logo

export default function Plaque({ motif, onStatus, onFail }) {
  const box = useRef(null);
  const api = useRef(null);

  useEffect(() => {
    const el = box.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      onFail?.();
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.localClippingEnabled = true;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.03).texture;
    pmrem.dispose();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(0, 0, 3.4);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-2, 3, 3);
    scene.add(key);

    // plaque : verre clair devant, tirage au dos
    const group = new THREE.Group();
    scene.add(group);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(W, H, T),
      new THREE.MeshPhysicalMaterial({ color: 0xdff3ee, transmission: 1, thickness: 0.02, roughness: 0.03, ior: 1.5, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.04, attenuationColor: new THREE.Color(0xcfeee6), attenuationDistance: 2, envMapIntensity: 0.7 }),
    );
    group.add(glass);
    const printGeo = new THREE.PlaneGeometry(W - 0.002, H - 0.002);
    const matA = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, envMapIntensity: 0.4, transparent: false });
    const matB = matA.clone();
    const localPlane = new THREE.Plane(new THREE.Vector3(-Math.cos(PHI), Math.sin(PHI), 0), -REACH);
    const worldPlane = new THREE.Plane();
    matB.clippingPlanes = [worldPlane];
    const printA = new THREE.Mesh(printGeo, matA);
    const printB = new THREE.Mesh(printGeo, matB);
    // le nouveau tirage (B) passe devant l'ancien (A) pendant le balayage
    printA.position.z = -T / 2 - 0.0016;
    printB.position.z = -T / 2 - 0.0008;
    matB.polygonOffset = true; matB.polygonOffsetFactor = -1; matB.polygonOffsetUnits = -1;
    printA.visible = false;
    printB.visible = false;
    group.add(printA, printB);
    // tête d'impression
    const head = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, H / Math.cos(PHI) + 0.14, 0.03), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe6f6fa, emissiveIntensity: 0.95, roughness: 0.3 }));
    bar.position.z = T / 2 + 0.04;
    head.rotation.z = -PHI;
    const glow = new THREE.PointLight(0xd9f1f6, 0, 1.2, 2);
    glow.position.z = 0.2;
    head.add(bar, glow);
    head.visible = false;
    group.add(head);

    // textures des tirages
    const loader = new THREE.TextureLoader();
    const cache = new Map();
    const texture = (m) => {
      if (!cache.has(m)) cache.set(m, new Promise((res, rej) => loader.load(url(`assets/prints/${m}.webp`), (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); res(t); }, undefined, rej)));
      return cache.get(m);
    };

    // impression : la tête balaie de gauche à droite, le nouveau tirage apparaît derrière elle
    // un nouveau choix interrompt l'impression en cours : le tirage précédent est posé d'un coup
    let sweep = null, current = null, seq = 0;
    const print = async (m) => {
      if (m === current) return;
      current = m;
      const token = ++seq;
      onStatus?.({ motif: m, printing: true });
      let tex;
      try { tex = await texture(m); } catch { if (token === seq) onStatus?.({ motif: m, printing: false }); return; }
      if (token !== seq) return;
      if (sweep) { matA.map = matB.map; matA.needsUpdate = true; printA.visible = true; }
      matB.map = tex; matB.needsUpdate = true;
      printB.visible = true;
      sweep = { t0: performance.now(), dur: reduced ? 1 : 1500 };
    };
    api.current = { print };

    // interaction : la plaque suit le pointeur, on peut la tourner du doigt
    let yaw = -0.32, targetYaw = -0.32, pitch = 0.04, drag = null, spin = 0;
    const pointer = { x: 0, y: 0 };
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (drag) { spin = (e.clientX - drag.x) * 0.006; targetYaw = drag.yaw + spin; }
    };
    const onDown = (e) => { drag = { x: e.clientX, yaw: targetYaw }; el.setPointerCapture?.(e.pointerId); };
    const onUp = () => { drag = null; };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);

    let layout = { x: 0, y: 0, s: 1 };
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const visW = visH * camera.aspect;
      layout = { x: 0, y: 0, s: Math.min(1.1, (visH * 0.74) / H, (visW * 0.62) / W) };
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let visible = true, raf = 0;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) loop(); }, { threshold: 0.01 });
    io.observe(el);
    const onVis = () => { if (!document.hidden && visible && !raf) loop(); };
    document.addEventListener("visibilitychange", onVis);

    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const t0 = performance.now();
    function loop() {
      raf = 0;
      if (!visible || document.hidden) return;
      const now = performance.now(), t = (now - t0) / 1000;
      group.position.set(layout.x, layout.y + (reduced ? 0 : Math.sin(t * 0.9) * 0.018), 0);
      group.scale.setScalar(layout.s);
      if (!drag && !reduced) targetYaw += (-0.32 + pointer.x * 0.28 - targetYaw) * 0.02;
      yaw += (targetYaw - yaw) * 0.08;
      pitch += ((reduced ? 0 : pointer.y * 0.12) + 0.04 - pitch) * 0.06;
      group.rotation.set(pitch, yaw, 0);

      if (sweep) {
        const k = Math.min(1, (now - sweep.t0) / sweep.dur), e = ease(k);
        const x = -REACH - 0.05 + e * (REACH * 2 + 0.1);
        head.visible = !reduced && k < 1;
        head.position.x = x;
        glow.intensity = Math.sin(k * Math.PI) * 1.4;
        localPlane.constant = x * Math.cos(PHI); // garde ce qui est à gauche de la tête
        if (k >= 1) {
          matA.map = matB.map; matA.needsUpdate = true;
          printA.visible = true; printB.visible = false;
          sweep = null;
          onStatus?.({ motif: current, printing: false });
        }
      }
      group.updateMatrixWorld(true);
      worldPlane.copy(localPlane).applyMatrix4(group.matrixWorld);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    }
    loop();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      cache.forEach((p) => p.then((t) => t.dispose(), () => {}));
      scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => m.dispose()); });
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (motif) api.current?.print(motif); }, [motif]);

  return <div className="hero3d-canvas" ref={box} aria-hidden="true" />;
}
