// Outils React partagés.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cart, favorites } from "./lib/store.js";

function eventStore(name, read) {
  let cache = read();
  const subscribe = (cb) => {
    const on = () => { cache = read(); cb(); };
    window.addEventListener(name, on);
    return () => window.removeEventListener(name, on);
  };
  return () => useSyncExternalStore(subscribe, () => cache);
}

/** Lignes du panier, à jour dans toute l'application (et entre onglets) */
export const useCart = eventStore("zk:cart", () => cart());
const useFavSet = eventStore("zk:fav", () => favorites());
export const useFavorites = () => useFavSet();

/** Installation de l'application (Android : invite du navigateur ; iPhone : instructions) */
let deferred = null;
const installListeners = new Set();
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; installListeners.forEach((f) => f()); });
window.addEventListener("appinstalled", () => { deferred = null; installListeners.forEach((f) => f()); });
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); installListeners.add(f); return () => installListeners.delete(f); }, []);
  const can = !standalone() && (!!deferred || isIOS());
  const prompt = async () => {
    if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; installListeners.forEach((f) => f()); return "done"; }
    return isIOS() ? "ios" : null;
  };
  return { can, prompt };
}

/** Apparition douce au défilement (respecte « réduire les animations ») */
export function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) { el.classList.add("is-in"); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add("is-in"); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} · Zarkech` : "Zarkech · Verre imprimé en couleurs"; }, [title]);
}

export const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
