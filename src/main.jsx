import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { loadData, url } from "./lib/data.js";
import { injectSprite } from "./lib/ui.js";
import "./styles/zarkesh.css";

// animation d'ouverture (préparée dans index.html) : elle joue pendant que les données se chargent
const ouverture = document.getElementById("ouverture");
if (ouverture) import("./lib/ouverture.js").then((m) => m.jouer(ouverture)).catch(() => { ouverture.remove(); document.documentElement.classList.remove("avec-ouverture", "ouverture-fixe"); });
// juste après l'installation, l'onglet devient la fenêtre de l'application (sans se recharger) : l'ouverture joue à ce moment-là
matchMedia("(display-mode: standalone)").addEventListener?.("change", (e) => { if (e.matches) import("./lib/ouverture.js").then((m) => m.rejouer()).catch(() => {}); });

injectSprite(); // icônes partagées (aussi utilisées par les modules 3D, VR et réalité augmentée)
await loadData();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

// Application installable et hors connexion (uniquement en ligne, pas pendant le développement)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  const register = () => navigator.serviceWorker.register(url("sw.js")).catch(() => {});
  // les données sont chargées avant le rendu : la page peut déjà être complète ici
  if (document.readyState === "complete") register(); else window.addEventListener("load", register, { once: true });
}
