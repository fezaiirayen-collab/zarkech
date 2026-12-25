// Compte client, gardé sur l'appareil : pas de base de données pour le moment (choix du client, 22 décembre 2026).
// Le mot de passe n'est jamais enregistré, seulement son empreinte (PBKDF2-SHA-256, 150 000 tours, sel aléatoire).
// Les coordonnées du compte remplissent le formulaire de commande ; les commandes envoyées sont rangées sous le compte.
// Pour passer un jour à de vrais comptes en ligne, seules les fonctions de ce fichier changent.

const KEYS = { comptes: "zk-comptes", session: "zk-session", client: "zk-customer", commandes: "zk-orders" };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein ou bloqué */ } };
const emit = () => window.dispatchEvent(new CustomEvent("zk:compte"));
window.addEventListener("storage", (e) => { if (e.key === KEYS.comptes || e.key === KEYS.session) emit(); });

const comptes = () => read(KEYS.comptes, []);
const chiffres = (t) => (t || "").replace(/[^\d]/g, "");
// un numéro tunisien compte 8 chiffres : « +216 20 000 000 » et « 20000000 » désignent le même
const memeTel = (a, b) => { const x = chiffres(a), y = chiffres(b); return x.length >= 8 && y.length >= 8 && x.slice(-8) === y.slice(-8); };
const memeEmail = (a, b) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const trouve = (identifiant, sauf) => comptes().find((c) => c.id !== sauf && (memeEmail(c.email, identifiant) || memeTel(c.phone, identifiant)));

const b64 = (u8) => btoa(String.fromCharCode(...u8));
const deb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function empreinte(motDePasse, sel) {
  if (!globalThis.crypto?.subtle) throw new Error("Ce navigateur ne peut pas protéger le mot de passe à cette adresse. Ouvrez le site en https.");
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(motDePasse), "PBKDF2", false, ["deriveBits"]);
  return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations: 150000 }, cle, 256)));
}

const PUBLIC = ["id", "name", "phone", "email", "city", "address", "reception", "created"];
const visible = (c) => (c ? Object.fromEntries(PUBLIC.filter((k) => k in c).map((k) => [k, c[k]])) : null);
// les coordonnées du compte remplissent le formulaire de commande du panier (et le vident à la déconnexion)
const remplirPanier = (c) => write(KEYS.client, c ? { name: c.name, phone: c.phone, city: c.city || "", address: c.address || "", email: c.email || "", reception: c.reception || "" } : null);

/** Compte connecté sur cet appareil (sans l'empreinte du mot de passe), ou null */
export const compteActif = () => visible(comptes().find((c) => c.id === read(KEYS.session, null)) || null);
export const aDesComptes = () => comptes().length > 0;

/** Vérifie les champs d'un compte ; renvoie { champ: message } */
export function verifier({ name, phone, email, password }, { motDePasse = true } = {}) {
  const err = {};
  if ((name || "").trim().length < 2) err.name = "Indiquez votre nom.";
  if (chiffres(phone).length < 8) err.phone = "Indiquez un numéro complet, 8 chiffres au moins.";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) err.email = "Vérifiez l'adresse e-mail.";
  if (motDePasse && (password || "").length < 8) err.password = "Choisissez un mot de passe de 8 caractères au moins.";
  return err;
}

export async function creerCompte({ name, phone, email = "", city = "", address = "", password }) {
  if (trouve(phone) || (email && trouve(email))) throw new Error("Un compte existe déjà avec ce numéro ou cet e-mail sur cet appareil : connectez-vous.");
  const premier = !aDesComptes(), sel = crypto.getRandomValues(new Uint8Array(16));
  const c = { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: name.trim(), phone: phone.trim(), email: email.trim(), city: city.trim(), address: address.trim(), created: Date.now(), sel: b64(sel), empreinte: await empreinte(password, sel) };
  write(KEYS.comptes, [...comptes(), c]);
  // premier compte de l'appareil : les commandes déjà envoyées d'ici lui reviennent
  if (premier) write(KEYS.commandes, read(KEYS.commandes, []).map((o) => (o.compte ? o : { ...o, compte: c.id })));
  write(KEYS.session, c.id); remplirPanier(c); emit();
  return visible(c);
}

export async function connecter(identifiant, password) {
  const c = trouve(identifiant);
  if (!c) throw Object.assign(new Error("Aucun compte avec cet e-mail ou ce numéro sur cet appareil."), { champ: "identifiant" });
  if ((await empreinte(password, deb64(c.sel))) !== c.empreinte) throw Object.assign(new Error("Mot de passe incorrect."), { champ: "password", oubli: true });
  write(KEYS.session, c.id); remplirPanier(c); emit();
  return visible(c);
}

export function deconnecter() { write(KEYS.session, null); remplirPanier(null); emit(); }

/** Met à jour les coordonnées du compte connecté */
export function mettreAJour(champs) {
  const id = read(KEYS.session, null);
  if ((champs.phone && trouve(champs.phone, id)) || (champs.email && trouve(champs.email, id))) throw new Error("Ce numéro ou cet e-mail sert déjà à un autre compte sur cet appareil.");
  let maj = null;
  write(KEYS.comptes, comptes().map((c) => (c.id === id ? (maj = { ...c, ...champs }) : c)));
  if (maj) { remplirPanier(maj); emit(); }
  return visible(maj);
}

/** Supprime un compte et ses commandes de cet appareil : le compte connecté, ou celui d'un identifiant (mot de passe oublié) */
export function supprimerCompte(identifiant) {
  const id = identifiant ? trouve(identifiant)?.id : read(KEYS.session, null);
  if (!id) return;
  write(KEYS.comptes, comptes().filter((c) => c.id !== id));
  write(KEYS.commandes, read(KEYS.commandes, []).filter((o) => o.compte !== id));
  if (read(KEYS.session, null) === id) { write(KEYS.session, null); remplirPanier(null); }
  emit();
}
