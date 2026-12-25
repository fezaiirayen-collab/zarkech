// Panier, favoris et historique des commandes envoyées : gardés sur l'appareil du client (localStorage).

const KEYS = { cart: "zk-cart", fav: "zk-fav", orders: "zk-orders" };

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein ou bloqué */ } };
const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));

window.addEventListener("storage", (e) => {
  if (e.key === KEYS.cart) emit("zk:cart");
  if (e.key === KEYS.fav) emit("zk:fav");
});

// ---------- Panier ----------
// Ligne : { product, motif, size, custom: {w,h}|null, perso: id|null, persoName, options: {pose:bool}, qty }
export const cartKey = (l) => [l.product, l.motif, l.size, l.custom ? `${l.custom.w}x${l.custom.h}` : "", l.perso || "", l.options && l.options.pose ? "pose" : ""].join("|");
export const cart = () => read(KEYS.cart, []);
export const cartCount = () => cart().reduce((n, l) => n + l.qty, 0);

export function addToCart(line) {
  const items = cart();
  const key = cartKey(line);
  const found = items.find((l) => cartKey(l) === key);
  if (found) found.qty = Math.min(99, found.qty + (line.qty || 1));
  else items.push({ ...line, qty: line.qty || 1, added: Date.now() });
  write(KEYS.cart, items);
  emit("zk:cart");
}

export function setQty(key, qty) {
  const items = cart().map((l) => (cartKey(l) === key ? { ...l, qty: Math.max(1, Math.min(99, qty)) } : l));
  write(KEYS.cart, items);
  emit("zk:cart");
}

export function removeLine(key) {
  write(KEYS.cart, cart().filter((l) => cartKey(l) !== key));
  emit("zk:cart");
}

export function clearCart() {
  write(KEYS.cart, []);
  emit("zk:cart");
}

// ---------- Favoris ----------
export const favorites = () => new Set(read(KEYS.fav, []));
export function toggleFavorite(id) {
  const f = favorites();
  f.has(id) ? f.delete(id) : f.add(id);
  write(KEYS.fav, [...f]);
  emit("zk:fav");
  return f.has(id);
}

/** Favoris du compte client, à la connexion (et liste vide à la déconnexion) */
export function remplacerFavoris(ids) {
  write(KEYS.fav, ids);
  emit("zk:fav", { depuisCompte: true });
}

// ---------- Commandes envoyées (sur cet appareil) ----------
export const orders = () => read(KEYS.orders, []);
export function saveOrder(order) {
  const list = orders();
  list.unshift(order);
  write(KEYS.orders, list.slice(0, 30));
}

// ---------- Images personnalisées (IndexedDB) ----------
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("zarkech-perso", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("images");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function savePerso(id, record) {
  const d = await db();
  await new Promise((res, rej) => {
    const tx = d.transaction("images", "readwrite");
    tx.objectStore("images").put(record, id);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
export async function loadPerso(id) {
  if (!id) return null;
  try {
    const d = await db();
    return await new Promise((res) => {
      const r = d.transaction("images", "readonly").objectStore("images").get(id);
      r.onsuccess = () => res(r.result || null);
      r.onerror = () => res(null);
    });
  } catch { return null; }
}
