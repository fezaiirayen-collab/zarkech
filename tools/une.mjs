// Photo de l'accueil : la vraie photo d'un salon (tools/photo/fonds), avec le triptyque en verre imprimé au mur
// et la table basse Carthage devant le canapé. Les motifs sont dessinés par le même code que les fiches produit
// (src/lib/atelier) ; la table est le modèle 3D du produit, vu par un appareil réglé sur celui de la photo.
// Une image par duo de motifs de l'accueil [table, triptyque] (src/lib/pieces.js).
// Usage : node tools/une.mjs [--only=zellige--lagon]  →  public/assets/une/<table>--<triptyque>.webp, -1200.webp, -800.webp
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = path.join(ROOT, "public/assets/une");
const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/catalogue.json"), "utf8"));
const produit = (id) => catalogue.products.find((p) => p.id === id);
const DUOS = JSON.parse(fs.readFileSync(path.join(ROOT, "src/lib/pieces.js"), "utf8").match(/export const DUOS = (\[.*?\]);/)[1]);
const triptyque = produit("triptyque"), table = produit("table-basse-carthage");

// Mesures de la photo (1315 × 736). Mur du fond vu de face : plafond à y = 57, sol à y = 600, coins à x = 149 et 1048.
// Point de fuite (666, 455) : l'appareil est à hauteur d'assise, à 6,5 m du mur ; en mètres, mur du fond en z = 0, sol en y = 0.
const SCENE = {
  fond: "tools/photo/fonds/salon-blanc.png",
  appareil: { x: 0, y: 0.725, z: 6.5, focale: 1300, centre: [666, 455] },
  // triptyque 3 × 40 × 100 cm : au milieu du canapé, un peu à gauche pour laisser libre la tache de soleil
  art: { produit: triptyque, taille: triptyque.sizes.find((s) => s.id === "40x100"), centre: -0.02, bas: 0.9, ecart: triptyque.model.gap || 4 },
  // table 120 × 65 cm : devant le canapé (dont l'avant est à 0,96 m du mur), à 70 cm de lui.
  // vue : la photo est prise à hauteur d'assise, le plateau y serait vu de profil ; la table est vue de « vue » mètres plus haut
  // pour montrer son motif, et reste posée au même endroit du tapis.
  table: { produit: table, taille: table.sizes.find((s) => s.id === "120x65"), x: 0.03, z: 2.0, vue: 0.5 },
  blancMur: 0.93, // un mur blanc renvoie environ 93 % de la lumière : sert à doser l'éclairage du verre
};

const PORT = 9400 + Math.floor(Math.random() * 200), server = await serve(ROOT, PORT);
const browser = await chromium.launch({ headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=" + (process.platform === "win32" ? "d3d11" : "default")] });
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("  [page]", e.message));
  await page.goto(`http://127.0.0.1:${PORT}/tools/une.html`);
  fs.mkdirSync(OUT, { recursive: true });
  const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
  const vue = process.argv.find((a) => a.startsWith("--vue=")); if (vue) SCENE.table.vue = +vue.slice(6); // pour comparer des angles
  for (const duo of DUOS.filter((d) => !only.length || only.includes(d.join("--")))) {
    const images = await page.evaluate(composer, { duo, S: SCENE });
    for (const [suffixe, b64] of Object.entries(images)) fs.writeFileSync(path.join(OUT, `${duo.join("--")}${suffixe}.webp`), Buffer.from(b64, "base64"));
    console.log(`${duo.join(" + ")} : ${Object.keys(images).map((k) => k || "pleine taille").join(", ")}`);
  }
} finally { await browser.close(); server.close(); }

/** Exécuté dans la page : compose la photo, le triptyque et la table pour un duo, renvoie les images en WebP (base64) */
async function composer({ duo: [motifTable, motifArt], S }) {
  const THREE = await import("three");
  const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
  const { drawMotif } = await import("/src/lib/atelier/motifs.js");
  const { buildModel, canvasTexture } = await import("/src/lib/atelier/models.js");
  const { printSize } = await import("/src/lib/atelier/print.js");
  const photo = new Image(); photo.src = `/${S.fond}`; await photo.decode();
  const W = photo.naturalWidth, H = photo.naturalHeight, A = S.appareil;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(photo, 0, 0);

  // projection d'un point de la pièce (mètres) dans la photo (pixels)
  const proj = ([px, py, pz]) => { const Z = A.z - pz; return [A.centre[0] + (A.focale * (px - A.x)) / Z, A.centre[1] - (A.focale * (py - A.y)) / Z]; };
  const calque = (dessin, flou) => { const o = document.createElement("canvas"); o.width = W; o.height = H; const ox = o.getContext("2d"); ox.filter = `blur(${flou}px)`; dessin(ox); x.drawImage(o, 0, 0); };

  // ---------- Triptyque au mur ----------
  const T = S.art, k = A.focale / A.z / 100; // pixels par centimètre sur le mur
  const largeur = (3 * T.taille.w + 2 * T.ecart) * k, haut = T.taille.h * k;
  const [cx, yb] = proj([T.centre, T.bas, 0]), x0 = Math.round(cx - largeur / 2), y0 = Math.round(yb - haut), yBas = y0 + haut;
  const panneaux = [0, 1, 2].map((i) => ({ x: x0 + i * (T.taille.w + T.ecart) * k, y: y0, w: T.taille.w * k, h: haut, i }));
  // lumière du mur autour du triptyque : moyenne de petites zones juste à côté, interpolée sur les panneaux
  const zone = (px, py) => { const d = x.getImageData(px - 5, py - 5, 10, 10).data, m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) m[j] += d[i + j] / 255 / 100; return m; };
  const g = x0 - 14, dr = x0 + largeur + 14, hZ = y0 - 12, bZ = yBas + 14;
  const coins = { hg: zone(g, hZ), hd: zone(dr, hZ), bg: zone(g, bZ), bd: zone(dr, bZ) };
  const lumiere = (px, py) => { const u = Math.min(1, Math.max(0, (px - g) / (dr - g))), v = Math.min(1, Math.max(0, (py - hZ) / (bZ - hZ))); return [0, 1, 2].map((j) => ((coins.hg[j] * (1 - u) + coins.hd[j] * u) * (1 - v) + (coins.bg[j] * (1 - u) + coins.bd[j] * u) * v) / S.blancMur); };
  // ombre portée : la lumière vient surtout de la fenêtre, à droite et en hauteur ; les panneaux sont à 2,5 cm du mur
  for (const [dx, dy, flou, a] of [[-2, 2, 2.5, 0.22], [-7, 6, 8, 0.14]]) calque((o) => { o.fillStyle = `rgba(40, 36, 32, ${a})`; for (const p of panneaux) o.fillRect(p.x + dx, p.y + dy, p.w, p.h); }, flou);
  // impression : un seul dessin pour les trois panneaux (le motif continue d'un panneau à l'autre)
  const cmW = 3 * T.taille.w + 2 * T.ecart, impression = drawMotif(motifArt, { cmW, cmH: T.taille.h, maxPx: 1600 }), ppc = impression.width / cmW;
  x.imageSmoothingQuality = "high";
  for (const p of panneaux) x.drawImage(impression, p.i * (T.taille.w + T.ecart) * ppc, 0, T.taille.w * ppc, impression.height, p.x, p.y, p.w, p.h);
  // éclairage du verre : la couleur du mur (lumière et teinte de la pièce), un léger voile clair et un reflet vers la fenêtre
  for (const p of panneaux) {
    const im = x.getImageData(p.x, p.y, p.w, p.h), d = im.data;
    for (let py = 0; py < p.h; py++) for (let px = 0; px < p.w; px++) {
      const i = (py * p.w + px) * 4, L = lumiere(p.x + px, p.y + py), u = px / p.w, v = py / p.h;
      const reflet = 0.05 * Math.max(0, 1 - Math.hypot(1 - u, v * 0.9) / 0.95) + 0.025 * u; // plus clair en haut à droite, côté fenêtre
      for (let j = 0; j < 3; j++) {
        const lin = (d[i + j] / 255) ** 2.2 * Math.min(1.05, Math.max(0.6, L[j] ** 2.2));
        d[i + j] = Math.round(255 * Math.min(1, lin ** (1 / 2.2) * 0.96 + 0.035 + reflet));
      }
    }
    x.putImageData(im, p.x, p.y);
  }
  // tranche du verre et entretoises
  for (const p of panneaux) {
    x.lineWidth = 1;
    x.strokeStyle = "rgba(236, 244, 241, 0.6)"; x.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
    x.strokeStyle = "rgba(255, 255, 255, 0.38)"; x.beginPath(); x.moveTo(p.x + 1, p.y + 0.5); x.lineTo(p.x + p.w - 0.5, p.y + 0.5); x.lineTo(p.x + p.w - 0.5, p.y + p.h - 1); x.stroke();
    x.strokeStyle = "rgba(60, 56, 52, 0.16)"; x.beginPath(); x.moveTo(p.x - 0.5, p.y + 1); x.lineTo(p.x - 0.5, p.y + p.h + 0.5); x.lineTo(p.x + p.w - 1, p.y + p.h + 0.5); x.stroke();
    const r = 0.9 * k, m = 3 * k;
    for (const [qx, qy] of [[p.x + m, p.y + m], [p.x + p.w - m, p.y + m], [p.x + m, p.y + p.h - m], [p.x + p.w - m, p.y + p.h - m]]) {
      x.fillStyle = "rgba(30, 28, 26, 0.22)"; x.beginPath(); x.arc(qx - 0.6, qy + 0.6, r, 0, 7); x.fill();
      const gr = x.createRadialGradient(qx - r * 0.4, qy - r * 0.4, 0, qx, qy, r);
      gr.addColorStop(0, "#fbfbfa"); gr.addColorStop(0.6, "#d4d4d1"); gr.addColorStop(1, "#9c9d9a");
      x.fillStyle = gr; x.beginPath(); x.arc(qx, qy, r, 0, 7); x.fill();
    }
  }

  // ---------- Table basse devant le canapé ----------
  const B = S.table, tw = B.taille.w / 100, td = B.taille.d / 100, jambe = tw / 2 - 0.13, prof = td / 2 - 0.07;
  // la table est vue un peu plus haut que la pièce ; un décalage vertical ramène le milieu de son empreinte au sol à sa place sur le tapis
  const hV = A.y + B.vue, dyV = -(A.focale * B.vue) / (A.z - B.z);
  const projT = ([px, py, pz]) => { const Z = A.z - pz; return [A.centre[0] + (A.focale * (px - A.x)) / Z, A.centre[1] - (A.focale * (py - hV)) / Z + dyV]; };
  // ombres sur le tapis : le plateau cache le plafond (ombre douce), les pieds touchent le sol (traits sombres)
  const sol = (dx, dz) => projT([B.x + dx, 0, B.z + dz]);
  calque((o) => { o.fillStyle = "rgba(48, 42, 36, 0.32)"; o.beginPath(); for (const [dx, dz] of [[-tw / 2, -td / 2], [tw / 2, -td / 2], [tw / 2, td / 2], [-tw / 2, td / 2]]) o.lineTo(...sol(dx * 0.92, dz * 0.85)); o.fill(); }, 9);
  calque((o) => { o.fillStyle = "rgba(48, 42, 36, 0.15)"; o.beginPath(); for (const [dx, dz] of [[-tw / 2, -td / 2], [tw / 2, -td / 2], [tw / 2, td / 2], [-tw / 2, td / 2]]) o.lineTo(...sol(dx * 1.05 - 0.12, dz * 1.1 - 0.04)); o.fill(); }, 16);
  calque((o) => { o.strokeStyle = "rgba(30, 26, 22, 0.42)"; o.lineWidth = 3; o.lineCap = "round"; for (const sx of [-1, 1]) { o.beginPath(); o.moveTo(...sol(sx * jambe, -prof)); o.lineTo(...sol(sx * jambe, prof)); o.stroke(); } }, 1.6);
  // la table : le modèle 3D du produit, avec son motif (rendu deux fois plus grand, puis réduit)
  const r3 = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  // vue de plus haut, la table tombe plus bas dans l'image : le rendu est prolongé vers le bas, puis remonté de dyV
  const H2 = H + Math.ceil(-dyV) + 40;
  r3.setPixelRatio(2); r3.setSize(W, H2, false); r3.setClearColor(0x000000, 0);
  r3.outputColorSpace = THREE.SRGBColorSpace; r3.toneMapping = THREE.ACESFilmicToneMapping; r3.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r3);
  // reflets : une pièce blanche comme celle de la photo (murs clairs, tapis clair, fenêtre lumineuse à droite)
  const piece = new THREE.Scene(), plat = (w, h, couleur, pos, rot = [0, 0, 0]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: couleur, side: THREE.DoubleSide })); m.position.set(...pos); m.rotation.set(...rot); piece.add(m); };
  plat(12, 12, "#ece8e2", [0, 3, 0], [Math.PI / 2, 0, 0]); plat(12, 12, "#d9d3ca", [0, -0.6, 0], [Math.PI / 2, 0, 0]);
  plat(12, 4, "#e6e2dc", [0, 1, -5]); plat(12, 4, "#e9e5df", [0, 1, 5]); plat(12, 4, "#e3dfd9", [-5, 1, 0], [0, Math.PI / 2, 0]); plat(12, 4, "#efebe5", [5, 1, 0], [0, Math.PI / 2, 0]);
  plat(1.6, 2.6, new THREE.Color(5, 5, 4.7), [4.9, 1.4, 1], [0, Math.PI / 2, 0]);
  scene.environment = pm.fromScene(piece, 0.03).texture;
  const fenetre = new THREE.DirectionalLight("#fff6ea", 1.6); fenetre.position.set(4, 3, 3.5); scene.add(fenetre); // la fenêtre, à droite
  const tex = canvasTexture(drawMotif(motifTable, { ...printSize(B.produit, B.taille), maxPx: 1024 }));
  const modele = buildModel(B.produit, B.taille, tex); modele.position.set(B.x, 0, B.z); scene.add(modele);
  // vu presque à plat, le plateau brillant ferait miroir : son reflet est atténué, comme avec un filtre polarisant en photo, pour laisser voir le motif
  modele.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { if (m.name === "verre-imprime") { m.clearcoat = 0.25; m.roughness = 0.42; m.envMapIntensity = 0.6; } else m.envMapIntensity = 0.85; } });
  const cam = new THREE.PerspectiveCamera((2 * Math.atan(H2 / 2 / A.focale) * 180) / Math.PI, W / H2, 0.05, 50);
  cam.position.set(A.x, hV, A.z); cam.lookAt(A.x, hV, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); // visée horizontale : les pieds restent droits, comme les verticales de la photo
  // centre optique décalé : il est en (666, 455) et non au milieu de la photo
  cam.projectionMatrix.elements[8] = -((2 * A.centre[0]) / W - 1); cam.projectionMatrix.elements[9] = -(1 - (2 * A.centre[1]) / H2);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  r3.render(scene, cam);
  x.drawImage(r3.domElement, 0, dyV, W, H2);
  tex.dispose(); pm.dispose(); r3.dispose();

  // tailles servies au site
  const webp = (w) => { const h = Math.round((H * w) / W), r = document.createElement("canvas"); r.width = w; r.height = h; const rx = r.getContext("2d"); rx.imageSmoothingQuality = "high"; rx.drawImage(c, 0, 0, w, h); return r.toDataURL("image/webp", 0.86).split(",")[1]; };
  return { "": webp(W), "-1200": webp(1200), "-800": webp(800) };
}
