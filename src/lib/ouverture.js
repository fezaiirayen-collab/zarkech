// Animation d'ouverture : le logo, puis le nom qui s'écrit (export Jitter nettoyé par tools/ouverture.mjs).
// Elle joue pendant que l'application se charge ; un appui ou une touche la passe.
import lottie from "lottie-web/build/player/lottie_light";

export function jouer(el) {
  const fin = () => {
    document.documentElement.classList.remove("avec-ouverture"); // la page défile de nouveau
    if (!el.isConnected || el.classList.contains("part")) return;
    el.classList.add("part");
    setTimeout(() => el.remove(), 450);
  };
  const attente = setTimeout(fin, 2500); // réseau lent : on n'attend pas l'animation
  el.addEventListener("pointerdown", fin);
  addEventListener("keydown", fin, { once: true });
  (window.zkOuverture || fetch(`${import.meta.env.BASE_URL}assets/ouverture.json`).then((r) => r.json()))
    .then((data) => {
      if (!el.isConnected || el.classList.contains("part")) return;
      const a = lottie.loadAnimation({ container: el.querySelector("#ouverture-anim"), renderer: "svg", loop: false, autoplay: true, animationData: data, rendererSettings: { preserveAspectRatio: "xMidYMid meet" } });
      a.addEventListener("DOMLoaded", () => clearTimeout(attente));
      a.addEventListener("complete", () => setTimeout(fin, 200));
      a.addEventListener("data_failed", fin);
    })
    .catch(fin);
}
