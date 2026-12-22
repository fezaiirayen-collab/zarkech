// Animation d'ouverture : le symbole, puis le nom qui s'écrit (export Jitter nettoyé par tools/ouverture.mjs).
// Elle joue pendant que l'application se charge ; un appui ou une touche la passe.
// Avec « Réduire les animations » (application installée), le logo s'affiche sans bouger, puis s'efface.
import lottie from "lottie-web/build/player/lottie_light";

const html = document.documentElement;

export function jouer(el) {
  const fixe = html.classList.contains("ouverture-fixe");
  const fin = () => {
    html.classList.remove("avec-ouverture", "ouverture-fixe"); // la page défile de nouveau
    if (!el.isConnected || el.classList.contains("part")) return;
    el.classList.add("part");
    setTimeout(() => el.remove(), 450);
  };
  const attente = setTimeout(fin, 2500); // réseau lent : on n'attend pas l'animation
  setTimeout(fin, 8000); // filet
  el.addEventListener("pointerdown", fin);
  addEventListener("keydown", fin, { once: true });
  (window.zkOuverture || fetch(`${import.meta.env.BASE_URL}assets/ouverture.json`).then((r) => r.json()))
    .then((data) => {
      if (!el.isConnected || el.classList.contains("part")) return;
      // une copie : lottie modifie les données reçues, et l'animation peut rejouer (juste après l'installation)
      const a = lottie.loadAnimation({ container: el.querySelector("#ouverture-anim"), renderer: "svg", loop: false, autoplay: !fixe, animationData: structuredClone(data), rendererSettings: { preserveAspectRatio: "xMidYMid meet" } });
      a.addEventListener("DOMLoaded", () => {
        clearTimeout(attente);
        if (fixe) { a.goToAndStop(a.totalFrames - 1, true); setTimeout(fin, 1300); } // dernière image : le logo et le nom, immobiles
      });
      a.addEventListener("complete", () => setTimeout(fin, 200));
      a.addEventListener("data_failed", fin);
    })
    .catch(fin);
}

/** Juste après l'installation, l'onglet devient la fenêtre de l'application sans se recharger : l'ouverture joue à ce moment-là */
export function rejouer() {
  if (document.getElementById("ouverture")) return;
  const el = document.createElement("div");
  el.id = "ouverture";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<div id="ouverture-anim"></div>';
  html.classList.add("avec-ouverture");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) html.classList.add("ouverture-fixe");
  document.body.prepend(el);
  jouer(el);
}
