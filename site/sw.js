// Service worker Zarkech : l'application reste utilisable hors connexion après une première visite.
// Pages : réseau d'abord (contenu à jour), copie en cache sinon. Images et 3D : cache d'abord.
// Pensez à changer VERSION à chaque publication importante.
const VERSION = "zarkech-2026-12-19";
const CORE = `${VERSION}-core`, PAGES = `${VERSION}-pages`, ASSETS = "zarkech-assets", CDN = "zarkech-cdn";

const CORE_FILES = [
  "./", "index.html", "boutique.html", "produit.html", "panier.html", "favoris.html", "personnaliser.html", "showroom.html",
  "contact.html", "savoir-faire.html", "mentions-legales.html", "offline.html",
  "css/main.css", "manifest.webmanifest",
  "js/app.js", "js/ui.js", "js/data.js", "js/store.js", "js/order.js", "js/cards.js", "js/perso.js", "js/mockup.js", "js/glb.js",
  "js/viewer3d.js", "js/vr.js", "js/atelier/print.js", "js/atelier/motifs.js", "js/atelier/models.js", "js/atelier/rooms.js",
  "js/pages/home.js", "js/pages/boutique.js", "js/pages/produit.js", "js/pages/panier.js", "js/pages/personnaliser.js", "js/pages/showroom.js",
  "data/catalogue.json", "data/settings.json", "data/assets.json",
  "assets/icons/favicon.svg", "assets/icons/icon-192.png", "assets/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CORE);
    await Promise.all(CORE_FILES.map((f) => cache.add(f).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("zarkech-") && key.includes("-core") && key !== CORE) await caches.delete(key);
      if (key.startsWith("zarkech-") && key.includes("-pages") && key !== PAGES) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function networkFirst(req, cacheName, fallback) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req)) || (await caches.match(req, { ignoreSearch: true })) || (fallback ? caches.match(fallback) : Response.error());
  }
}

async function cacheFirst(req, cacheName, max) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") {
    const cache = await caches.open(cacheName);
    cache.put(req, res.clone());
    if (max) trim(cacheName, max);
  }
  return res;
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  const network = fetch(req).then((res) => { if (res.ok || res.type === "opaque") cache.put(req, res.clone()); return res; }).catch(() => cached);
  return cached || network;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return; // essais en local : toujours les fichiers du disque
  if (url.origin === location.origin) {
    if (url.pathname.includes("/admin/")) return; // l'administration toujours en direct
    if (req.mode === "navigate") return event.respondWith(networkFirst(req, PAGES, "offline.html"));
    if (url.pathname.includes("/data/")) return event.respondWith(networkFirst(req, CORE));
    if (url.pathname.includes("/assets/")) return event.respondWith(cacheFirst(req, ASSETS, 400));
    return event.respondWith(staleWhileRevalidate(req, CORE));
  }
  if (/cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|gstatic\.com/.test(url.hostname)) {
    event.respondWith(staleWhileRevalidate(req, CDN));
  }
});
