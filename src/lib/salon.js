// Pièce préparée dans Blender (tools/blender/cuisson.py) pour la visite VR d'un produit : la lumière du soleil et du ciel est déjà
// dans les images de la pièce. Il n'y a rien à éclairer ni d'ombre à calculer : la visite reste fluide sur téléphone et dans un casque.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { url } from "./data.js";
import { vraiVerre } from "./verre.js";

const RECUL = -1.65; // la table est devant le visiteur, comme dans les autres pièces
const TAPIS = 0.0133; // épaisseur du tapis sous la table

/**
 * Installe un produit en verre dans sa pièce.
 * @param {{product, motif, model: THREE.Object3D, renderer: THREE.WebGLRenderer, scene: THREE.Scene}} o
 * @returns même forme que buildRoom (rooms.js) : { group, focus, shot, bounds }
 */
export async function salonCuit({ product, motif, model, renderer, scene }) {
  const base = `assets/salons/${product.salon}/`;
  const [piece, reflets, tapis] = await Promise.all([
    new GLTFLoader().loadAsync(url(`${base}salon.glb`)),
    new RGBELoader().loadAsync(url(`${base}reflets.hdr`)),
    // l'ombre de la table prend la couleur du verre ; celle du verre ambré est déjà dans salon.glb
    motif && motif !== "ambre" ? new THREE.TextureLoader().loadAsync(url(`${base}tapis-${motif}.webp`)).catch(() => null) : null,
  ]);
  if (tapis) { tapis.flipY = false; tapis.colorSpace = THREE.SRGBColorSpace; }
  piece.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (tapis && o.material.name === "tapis") { o.material.map?.dispose(); o.material.map = tapis; }
    if (o.material.map) o.material.map.anisotropy = 8;
    o.material.toneMapped = false; // couleurs déjà développées, comme une photo
  });

  // la table reflète la vraie pièce : fenêtres, murs et canapé
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(reflets).texture;
  reflets.dispose(); pmrem.dispose();
  vraiVerre(model, { reflets: 1.1, film: 1.3 }); // même contraste que les photos calculées dans Blender
  model.position.y = TAPIS;

  const group = new THREE.Group();
  group.add(piece.scene, model);
  group.position.z = RECUL;
  return {
    group, focus: new THREE.Vector3(0, 0.34, RECUL - 0.12),
    shot: { position: [1.14, 1.12, 1.74 + RECUL], target: [0, 0.34, RECUL - 0.12], fov: 50 },
    tour: [-0.62, 1.95], // de la baie vitrée au passage voûté : au-delà, le fauteuil et le canapé cachent la table
    bounds: { x0: -3.1, x1: 3.1, z0: RECUL - 0.95, z1: RECUL + 3.05 }, // devant le canapé : on ne traverse pas les meubles
  };
}
