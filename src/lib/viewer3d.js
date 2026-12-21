// Vue 3D à 360° et « Voir chez moi » (réalité augmentée) avec model-viewer.
// Android : Scene Viewer (appli Google) d'abord — WebXR se fermait aussitôt sur le téléphone du client.
import { icon, esc, html, toast } from "./ui.js";
import { canvasBlobUrl } from "./perso.js";

const MV_SRC = "https://cdn.jsdelivr.net/npm/@google/model-viewer@4.0.0/dist/model-viewer.min.js";
let mvLoading = null;

export function loadModelViewer() {
  if (!mvLoading) {
    mvLoading = customElements.get("model-viewer") ? Promise.resolve() : new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.type = "module";
      s.src = MV_SRC;
      s.onload = () => customElements.whenDefined("model-viewer").then(resolve);
      s.onerror = () => reject(new Error("model-viewer n'a pas pu être chargé"));
      document.head.appendChild(s);
    });
  }
  return mvLoading;
}

const once = (el, ok, fail, ms = 30000) => new Promise((resolve, reject) => {
  const t = setTimeout(() => { cleanup(); reject(new Error("délai dépassé")); }, ms);
  const a = () => { cleanup(); resolve(); };
  const b = (e) => { cleanup(); reject(e.detail?.sourceError || new Error("chargement impossible")); };
  const cleanup = () => { clearTimeout(t); el.removeEventListener(ok, a); el.removeEventListener(fail, b); };
  el.addEventListener(ok, a, { once: true });
  el.addEventListener(fail, b, { once: true });
});

export async function createViewer(container, alt) {
  await loadModelViewer();
  const mv = document.createElement("model-viewer");
  const attrs = {
    "camera-controls": "", "touch-action": "pan-y", "shadow-intensity": "1", "shadow-softness": "0.9",
    "interaction-prompt": "none", ar: "", "ar-scale": "fixed", loading: "eager", alt,
    "min-camera-orbit": "auto 0deg auto", "max-camera-orbit": "auto 95deg auto", "min-field-of-view": "24deg",
  };
  for (const [k, v] of Object.entries(attrs)) mv.setAttribute(k, v);
  mv.innerHTML = '<button slot="ar-button" hidden></button>';
  container.appendChild(mv);
  const aide = html(`<span class="v3d-aide">Glissez pour tourner</span>`);
  const outils = html(`<div class="v3d-outils" role="group" aria-label="Zoom de la 3D"><button type="button" aria-label="Rapprocher">${icon("plus")}</button><button type="button" aria-label="Éloigner">${icon("minus")}</button><button type="button" aria-label="Recentrer">${icon("rotate")}</button></div>`);
  container.append(aide, outils);
  // la molette fait défiler la page ; seuls les boutons, le pincement et Ctrl + molette zooment
  mv.addEventListener("wheel", (e) => { if (!e.ctrlKey) e.stopPropagation(); }, { capture: true, passive: true });
  let touche = false, depart = "", tailleVue = null, montre = false;
  const bouge = () => { touche = true; aide.classList.add("off"); };
  mv.addEventListener("camera-change", (e) => { if (e.detail.source === "user-interaction") bouge(); });
  const recentrer = () => { touche = false; mv.cameraOrbit = depart; mv.cameraTarget = "auto auto auto"; mv.fieldOfView = "auto"; };
  const [pres, loin, centre] = outils.children;
  pres.addEventListener("click", () => { mv.zoom(4); bouge(); });
  loin.addEventListener("click", () => { mv.zoom(-4); bouge(); });
  centre.addEventListener("click", recentrer);

  let arAsked = 0;
  mv.addEventListener("ar-status", (e) => {
    if (e.detail.status === "failed" && Date.now() - arAsked < 60000) {
      arAsked = 0;
      toast("La réalité augmentée n'a pas pu démarrer. Sur Android, installez « Google Play Services for AR » ; sur iPhone, ouvrez la page dans Safari.");
    }
  });

  return {
    el: mv,
    async set({ src, poster, placement, orbit, taille, plat, arModes }) {
      // plateau horizontal : une lumière sans plafond éclatant, sinon son reflet blanc cache le motif
      mv.setAttribute("environment-image", plat ? "legacy" : "neutral");
      mv.setAttribute("exposure", plat ? "0.95" : "1.05");
      if (poster) mv.setAttribute("poster", poster);
      mv.setAttribute("ar-placement", placement || "floor");
      mv.setAttribute("ar-modes", arModes || "scene-viewer webxr quick-look");
      const garde = touche && taille === tailleVue ? { o: mv.getCameraOrbit(), f: mv.getFieldOfView() } : null; // même taille : on garde l'angle choisi
      depart = orbit; tailleVue = taille;
      if (mv.getAttribute("src") !== src) {
        mv.setAttribute("src", src);
        await once(mv, "load", "error");
      }
      if (garde) { mv.cameraOrbit = `${garde.o.theta}rad ${garde.o.phi}rad ${garde.o.radius}m`; mv.fieldOfView = `${garde.f}deg`; } else {
        recentrer();
        mv.minCameraOrbit = "auto 0deg auto"; mv.maxCameraOrbit = "auto 95deg auto";
      }
      await mv.updateComplete;
      mv.jumpCameraToGoal();
      if (garde) return;
      const r = mv.getCameraOrbit().radius; // zoom limité : même de près, on reconnaît le produit
      mv.minCameraOrbit = `auto 0deg ${(r * 0.65).toFixed(3)}m`; mv.maxCameraOrbit = `auto 95deg ${(r * 1.25).toFixed(3)}m`;
    },
    /** À la première ouverture, l'objet se met en place en tournant : on comprend qu'il bouge */
    montrer() {
      if (montre || touche || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      montre = true;
      const [t, ...r] = depart.split(" ");
      mv.cameraOrbit = [`${parseFloat(t) - 70}deg`, ...r].join(" ");
      mv.jumpCameraToGoal();
      mv.interpolationDecay = 260;
      requestAnimationFrame(() => requestAnimationFrame(() => { mv.cameraOrbit = depart; }));
      setTimeout(() => { mv.interpolationDecay = 50; }, 1600);
    },
    /** Applique une image (déjà recadrée) sur le verre imprimé du modèle */
    async applyImage(canvas) {
      const u = await canvasBlobUrl(canvas);
      const tex = await mv.createTexture(u);
      for (const m of mv.model.materials) if (m.name === "verre-imprime") m.pbrMetallicRoughness.baseColorTexture.setTexture(tex);
    },
    get canAR() { return !!mv.canActivateAR; },
    activateAR() { arAsked = Date.now(); return mv.activateAR(); },
  };
}

// ---------- Code QR (ordinateur sans réalité augmentée) ----------
let qrLib = null;
function loadQr() {
  if (!qrLib) qrLib = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
    s.onload = () => resolve(window.qrcode);
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return qrLib;
}

export async function showPhoneDialog(link, productName) {
  let svg = "";
  try {
    const qrcode = await loadQr();
    const qr = qrcode(0, "M");
    qr.addData(link);
    qr.make();
    svg = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
  } catch { /* sans code QR, le lien reste affiché */ }
  const dlg = html(`<dialog class="modal" aria-labelledby="ar-title">
    <div class="modal-body">
      <div class="modal-head"><h2 id="ar-title" class="t-sub">Voir chez vous</h2><button class="icon-btn" type="button" value="close" aria-label="Fermer">${icon("close")}</button></div>
      <p>Scannez ce code avec l'appareil photo de votre téléphone : la ${esc(productName)} s'ouvre, prête à être posée dans votre pièce à taille réelle.</p>
      ${svg ? `<div class="qr">${svg}</div>` : ""}
      <p class="t-small muted">iPhone : Safari. Android : Chrome. Ou copiez le lien : <a href="${esc(link)}">${esc(link.length > 60 ? `${link.slice(0, 57)}…` : link)}</a></p>
    </div>
  </dialog>`);
  document.body.appendChild(dlg);
  dlg.querySelector("button").addEventListener("click", () => dlg.close());
  dlg.addEventListener("close", () => dlg.remove());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.showModal();
}
