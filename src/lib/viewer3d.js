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
    "camera-controls": "", "touch-action": "pan-y", "shadow-intensity": "1", "shadow-softness": "0.9", exposure: "1.05",
    "environment-image": "neutral", "interaction-prompt": "none", ar: "", "ar-scale": "fixed", loading: "eager", alt,
    "min-camera-orbit": "auto 0deg auto", "max-camera-orbit": "auto 95deg auto",
  };
  for (const [k, v] of Object.entries(attrs)) mv.setAttribute(k, v);
  mv.innerHTML = '<button slot="ar-button" hidden></button>';
  container.appendChild(mv);
  container.appendChild(html(`<span class="v3d-hint">${matchMedia("(pointer: coarse)").matches ? "Glissez pour tourner, pincez pour zoomer" : "Glissez pour tourner, molette pour zoomer"}</span>`));

  let arAsked = 0;
  mv.addEventListener("ar-status", (e) => {
    if (e.detail.status === "failed" && Date.now() - arAsked < 60000) {
      arAsked = 0;
      toast("La réalité augmentée n'a pas pu démarrer. Sur Android, installez « Google Play Services for AR » ; sur iPhone, ouvrez la page dans Safari.");
    }
  });

  return {
    el: mv,
    async set({ src, poster, placement, orbit, arModes }) {
      if (poster) mv.setAttribute("poster", poster);
      mv.setAttribute("ar-placement", placement || "floor");
      mv.setAttribute("ar-modes", arModes || "scene-viewer webxr quick-look");
      if (mv.getAttribute("src") !== src) {
        mv.setAttribute("src", src);
        await once(mv, "load", "error");
      }
      if (orbit) { mv.cameraOrbit = orbit; mv.cameraTarget = "auto auto auto"; mv.jumpCameraToGoal(); }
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
