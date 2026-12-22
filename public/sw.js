// Service worker Zarkesh (application React) : l'application reste utilisable hors connexion après une première visite.
// Navigation : réseau d'abord, sinon la page gardée, sinon l'accueil (l'application affiche la bonne adresse).
// Code de l'application (app/, noms avec empreinte) et images : cache d'abord. Données : réseau d'abord.
// Pensez à changer VERSION à chaque publication importante.
const VERSION = "zarkech-2026-12-22-ouverture";
// le logo et la photo « votre image » ont changé : nouveau cache, l'ancien est vidé (les caches gardent leur préfixe, pour nettoyer aussi les anciens)
const CORE = `${VERSION}-core`, ASSETS = "zarkech-assets-3", CDN = "zarkech-cdn";
const CORE_FILES = ["./", "index.html", "offline.html", "manifest.webmanifest", "data/catalogue.json", "data/settings.json", "data/assets.json",
  "assets/icons/zarkesh.svg", "assets/logo/logo.svg", "assets/logo/logo-clair.svg", "assets/ouverture.json", "assets/icons/zarkesh-192.png", "assets/icons/zarkesh-512.png"];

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
      if (key.startsWith("zarkech-") && ![CORE, ASSETS, CDN].includes(key)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req)) || (await caches.match(req, { ignoreSearch: true })) || Response.error();
  }
}

async function shell(req) {
  // chaque page est pré-écrite ; toutes contiennent l'application, qui affiche la bonne adresse
  const cache = await caches.open(CORE), key = new URL(req.url).pathname;
  try {
    const res = await fetch(req);
    if (res.ok && (res.headers.get("content-type") || "").includes("text/html")) cache.put(key, res.clone());
    return res;
  } catch {
    return (await cache.match(key)) || (await cache.match("index.html")) || (await cache.match("offline.html")) || Response.error();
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
    if (req.mode === "navigate") return event.respondWith(shell(req));
    if (url.pathname.includes("/data/")) return event.respondWith(networkFirst(req, CORE));
    if (url.pathname.includes("/app/")) return event.respondWith(cacheFirst(req, ASSETS));
    if (url.pathname.includes("/assets/")) return event.respondWith(cacheFirst(req, ASSETS, 500));
    return event.respondWith(staleWhileRevalidate(req, CORE));
  }
  if (/cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|gstatic\.com/.test(url.hostname)) {
    event.respondWith(staleWhileRevalidate(req, CDN));
  }
});
