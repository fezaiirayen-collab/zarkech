// Compte client : Firebase Authentication (e-mail et mot de passe, Google, téléphone) et fiche users/{uid} dans Firestore.
// Une copie de la fiche reste sur l'appareil : l'en-tête et le panier s'affichent sans attendre la connexion.
import { disponible } from "./firebase-config.js";
import { firebase } from "./firebase.js";
import { favorites, remplacerFavoris } from "./store.js";

const KEYS = { profil: "zk-profil", client: "zk-customer", commandes: "zk-orders" };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein ou bloqué */ } };
const CHAMPS = ["name", "phone", "email", "city", "address", "reception"];

// Anciens comptes gardés sur l'appareil (avant Firebase) : leurs mots de passe ne servent plus, on les efface.
// Les coordonnées restent dans « zk-customer » et remplissent la nouvelle inscription ; les commandes restent visibles au panier.
if (read("zk-comptes", null)) {
  write("zk-comptes", null); write("zk-session", null);
  write(KEYS.commandes, read(KEYS.commandes, []).map((o) => ({ ...o, compte: null })));
}

let profil = read(KEYS.profil, null), nouveau = null, demarre = null;
const emit = () => window.dispatchEvent(new CustomEvent("zk:compte"));
window.addEventListener("storage", (e) => { if (e.key === KEYS.profil) { profil = read(KEYS.profil, null); emit(); } });

// les coordonnées du compte remplissent le formulaire de commande du panier (et le vident à la déconnexion)
function poser(p) {
  profil = p;
  write(KEYS.profil, p);
  write(KEYS.client, p ? Object.fromEntries(CHAMPS.map((k) => [k, p[k] || ""])) : null);
  emit();
}

/** Compte connecté : { id, name, phone, email, city, address, reception, acces }, ou null */
export const compteActif = () => profil;
/** Coordonnées déjà saisies sur cet appareil, pour remplir l'inscription */
export const coordonneesConnues = () => read(KEYS.client, {});

const chiffres = (t) => (t || "").replace(/[^\d]/g, "");
/** « 20 000 000 », « 00216… » et « +216… » deviennent +21620000000 */
export function telInternational(t) {
  const n = chiffres(t);
  if ((t || "").trim().startsWith("+")) return `+${n}`;
  if (n.startsWith("00")) return `+${n.slice(2)}`;
  return n.length === 8 ? `+216${n}` : `+${n}`;
}

/** Vérifie les champs d'un compte ; renvoie { champ: message } */
export function verifier({ name, phone, email, password }, { inscription = true } = {}) {
  const err = {};
  if ((name || "").trim().length < 2) err.name = "Indiquez votre nom.";
  if (chiffres(phone).length < 8) err.phone = "Indiquez un numéro complet, 8 chiffres au moins.";
  if (inscription && !(email || "").trim()) err.email = "Indiquez votre e-mail.";
  else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) err.email = "Vérifiez l'adresse e-mail.";
  if (inscription && (password || "").length < 8) err.password = "Choisissez un mot de passe de 8 caractères au moins.";
  return err;
}

const LIMITES = { name: 100, phone: 30, email: 200, city: 100, address: 300, reception: 10 };
const propre = (o) => Object.fromEntries(CHAMPS.filter((k) => k in o).map((k) => [k, String(o[k] || "").trim().slice(0, LIMITES[k])]));
const ACCES = { password: "e-mail et mot de passe", "google.com": "Google", phone: "téléphone" };

/** Fiche du client connecté : lue, ou créée à la première connexion */
async function fiche(user) {
  const { db, F } = await firebase(), ref = F.doc(db, "users", user.uid), snap = await F.getDoc(ref), ici = [...favorites()];
  let d = snap.data();
  if (d) {
    // favoris choisis avant la connexion : ajoutés à ceux du compte
    const tous = [...new Set([...(d.favoris || []), ...ici])].slice(0, 100);
    if (tous.length !== (d.favoris || []).length) await F.updateDoc(ref, { favoris: tous, updatedAt: F.serverTimestamp() });
    d = { ...d, favoris: tous };
  } else {
    d = { name: "", phone: "", email: "", city: "", address: "", reception: "", ...propre({ name: user.displayName, phone: user.phoneNumber, email: user.email }), ...propre(nouveau || {}), favoris: ici.slice(0, 100) };
    await F.setDoc(ref, { ...d, createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() });
  }
  nouveau = null;
  if (d.favoris.length !== ici.length) remplacerFavoris(d.favoris);
  return { id: user.uid, ...propre(d), acces: `${ACCES[user.providerData[0]?.providerId] || "compte"} (${user.email || user.phoneNumber || ""})` };
}

let enCours = null; // une seule lecture de la fiche par connexion
function ouvrir(user) {
  if (enCours?.uid !== user.uid) enCours = { uid: user.uid, p: fiche(user).then((p) => { poser(p); return p; }).catch((e) => { enCours = null; throw e; }) };
  return enCours.p;
}

/** Suit la connexion ; appelé au démarrage si un client était connecté, et par la page « Mon compte » */
export function suivreCompte() {
  if (!disponible) return Promise.resolve();
  demarre ||= firebase().then(({ auth, A }) => {
    A.onAuthStateChanged(auth, (user) => {
      if (user) return void ouvrir(user).catch(() => {}); // hors connexion : la copie de l'appareil reste affichée
      enCours = null;
      if (profil) poser(null);
    });
  }).catch(() => { demarre = null; });
  return demarre;
}
if (profil) suivreCompte();

export async function creerCompte(champs) {
  const { auth, A } = await firebase();
  nouveau = champs;
  try {
    const { user } = await A.createUserWithEmailAndPassword(auth, champs.email.trim(), champs.password);
    A.sendEmailVerification(user).catch(() => {});
    suivreCompte();
    return await ouvrir(user);
  } catch (e) { nouveau = null; throw e; }
}

export async function connecter(email, password) {
  const { auth, A } = await firebase(), { user } = await A.signInWithEmailAndPassword(auth, email.trim(), password);
  suivreCompte();
  return ouvrir(user);
}

export async function connecterGoogle() {
  const { auth, A } = await firebase(), { user } = await A.signInWithPopup(auth, new A.GoogleAuthProvider());
  suivreCompte();
  return ouvrir(user);
}

/** Envoie le code par SMS ; renvoie la fonction qui vérifie le code reçu. « zone » : élément vide pour la protection anti-robot */
export async function envoyerCode(numero, zone) {
  const { auth, A } = await firebase(), hote = zone.appendChild(document.createElement("div"));
  const robot = new A.RecaptchaVerifier(auth, hote, { size: "invisible" });
  try {
    const attente = await A.signInWithPhoneNumber(auth, telInternational(numero), robot);
    return async (code) => { const { user } = await attente.confirm(code.replace(/\s/g, "")); suivreCompte(); return ouvrir(user); };
  } finally { try { robot.clear(); } catch { /* déjà retiré */ } hote.remove(); }
}

export async function motDePasseOublie(email) {
  const { auth, A } = await firebase();
  await A.sendPasswordResetEmail(auth, email.trim());
}

export async function deconnecter() {
  const { auth, A } = await firebase();
  await A.signOut(auth);
  enCours = null; remplacerFavoris([]); poser(null);
}

/** Met à jour les coordonnées du compte connecté */
export async function mettreAJour(champs) {
  if (!profil) return;
  const { db, F } = await firebase(), maj = propre(champs);
  await F.updateDoc(F.doc(db, "users", profil.id), { ...maj, updatedAt: F.serverTimestamp() });
  poser({ ...profil, ...maj });
}

// un cœur touché sur le site : la fiche suit
let attente;
window.addEventListener("zk:fav", (e) => {
  if (!profil || e.detail?.depuisCompte) return;
  clearTimeout(attente);
  attente = setTimeout(async () => {
    if (!profil) return;
    const { db, F } = await firebase();
    await F.updateDoc(F.doc(db, "users", profil.id), { favoris: [...favorites()].slice(0, 100), updatedAt: F.serverTimestamp() });
  }, 600);
});

/** Supprime la fiche et le compte. Les commandes envoyées restent chez Zarkesh. */
export async function supprimerCompte() {
  const { auth, db, A, F } = await firebase(), user = auth.currentUser;
  if (!user) throw Object.assign(new Error(), { code: "auth/requires-recent-login" });
  // Firebase refuse de supprimer un compte connecté depuis longtemps : on le sait avant d'effacer la fiche
  if (Date.now() - Date.parse(user.metadata.lastSignInTime) > 4 * 60000) throw Object.assign(new Error(), { code: "auth/requires-recent-login" });
  await F.deleteDoc(F.doc(db, "users", user.uid));
  await A.deleteUser(user);
  enCours = null; remplacerFavoris([]); poser(null);
}
