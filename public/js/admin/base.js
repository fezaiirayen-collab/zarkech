// Administration : accès à Firebase. Connexion du gérant, fiches du catalogue, publication, photos, commandes, clients.
// Le SDK vient du CDN officiel de Firebase (cette page n'est pas passée par Vite). Les droits sont vérifiés par firestore.rules.
import { configuration, disponible, emulateurs, EMULATEURS } from "../firebase-config.js";

const CDN = "https://www.gstatic.com/firebasejs/13.5.1/"; // même version que « firebase » dans package.json
export { disponible };
export const console_ = `https://console.firebase.google.com/project/${configuration.projectId}`;

let A, F, auth, db;
export async function demarrer() {
  const [app, a, f] = await Promise.all([import(`${CDN}firebase-app.js`), import(`${CDN}firebase-auth.js`), import(`${CDN}firebase-firestore.js`)]);
  A = a; F = f;
  const instance = app.initializeApp(configuration);
  auth = A.getAuth(instance); db = F.getFirestore(instance);
  auth.languageCode = "fr";
  if (emulateurs) { A.connectAuthEmulator(auth, EMULATEURS.auth, { disableWarnings: true }); F.connectFirestoreEmulator(db, EMULATEURS.hote, EMULATEURS.port); }
  await auth.authStateReady();
}

// ---------- Connexion ----------
export const utilisateur = () => auth.currentUser;
export const connexion = (email, motDePasse) => A.signInWithEmailAndPassword(auth, email, motDePasse);
export const connexionGoogle = () => A.signInWithPopup(auth, new A.GoogleAuthProvider());
export const oubli = (email) => A.sendPasswordResetEmail(auth, email);
export const deconnexion = () => A.signOut(auth);
/** Gérant = un document admins/{uid} existe ; il se crée seulement dans la console Firebase */
export const estGerant = async () => !!auth.currentUser && (await F.getDocFromServer(F.doc(db, "admins", auth.currentUser.uid))).exists();
export function erreur(e) {
  if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(e?.code)) return "";
  return { "auth/invalid-credential": "E-mail ou mot de passe incorrect.", "auth/invalid-email": "Vérifiez l'adresse e-mail.", "auth/too-many-requests": "Trop d'essais. Attendez quelques minutes.", "auth/network-request-failed": "Pas de connexion internet.", "auth/popup-blocked": "Votre navigateur a bloqué la fenêtre de Google.", "auth/operation-not-allowed": "Cette connexion n'est pas activée dans Firebase.", "auth/unauthorized-domain": "Cette adresse n'est pas autorisée dans Firebase (Authentication, Settings, Authorized domains).", "permission-denied": "La base de données a refusé : ce compte n'est pas gérant, un nom est vide ou un texte est trop long.", unavailable: "La base de données ne répond pas. Vérifiez la connexion internet." }[e?.code] || e?.message || "Erreur inconnue.";
}

// ---------- Catalogue ----------
const COLLECTIONS = ["categories", "motifs", "products"];
// Firestore n'accepte pas une liste dans une liste : les caractéristiques [intitulé, valeur] deviennent { label, value }
const versBase = (x, ordre) => { const d = JSON.parse(JSON.stringify({ ...x, ordre })); if (d.specs) d.specs = d.specs.map(([label, value]) => ({ label, value })); delete d.isNew; return d; };
const depuisBase = ({ ordre, ...x }) => (x.specs ? { ...x, specs: x.specs.map((s) => [s.label, s.value]) } : x);

/** Contenu publié, ou null si rien n'a encore été publié : { cat, set, versions } */
export async function lirePublication() {
  const [c, s, ...listes] = await Promise.all([F.getDocFromServer(F.doc(db, "site/catalogue")), F.getDocFromServer(F.doc(db, "site/settings")), ...COLLECTIONS.map((n) => F.getDocs(F.query(F.collection(db, n), F.orderBy("ordre"))))]);
  if (!c.exists() || !s.exists()) return null;
  const { version, currency } = JSON.parse(c.data().json);
  return { cat: { version, currency, ...Object.fromEntries(COLLECTIONS.map((n, i) => [n, listes[i].docs.map((d) => depuisBase(d.data()))])) }, set: JSON.parse(s.data().json), versions: { catalogue: c.data().version, settings: s.data().version } };
}

/**
 * Publie en une fois : fiches modifiées, fiches supprimées et version lue par le site. Tout passe, ou rien ne change.
 * « avant » : contenu publié au chargement (null la première fois). Refuse si quelqu'un a publié entre-temps.
 */
export async function publier({ cat, set, avant }) {
  return F.runTransaction(db, async (tx) => {
    const refs = { catalogue: F.doc(db, "site/catalogue"), settings: F.doc(db, "site/settings") };
    const [c, s] = [await tx.get(refs.catalogue), await tx.get(refs.settings)];
    const versions = { catalogue: c.exists() ? c.data().version : 0, settings: s.exists() ? s.data().version : 0 };
    if (versions.catalogue !== (avant?.versions.catalogue || 0) || versions.settings !== (avant?.versions.settings || 0)) throw Object.assign(new Error("Le site a été publié depuis un autre appareil entre-temps. Rechargez cette page : votre brouillon est gardé."), { code: "conflit" });
    for (const n of COLLECTIONS) {
      const anciens = new Map((avant?.cat[n] || []).map((x, i) => [x.id, JSON.stringify(versBase(x, i))]));
      cat[n].forEach((x, i) => { const d = versBase(x, i); if (anciens.get(x.id) !== JSON.stringify(d)) tx.set(F.doc(db, n, x.id), d); anciens.delete(x.id); });
      for (const id of anciens.keys()) tx.delete(F.doc(db, n, id));
    }
    // les produits masqués restent dans l'administration : le site ne les reçoit pas
    const site = (nom, contenu) => tx.set(refs[nom], { json: JSON.stringify(contenu), version: versions[nom] + 1, updatedAt: F.serverTimestamp(), updatedBy: auth.currentUser.uid });
    site("catalogue", { ...cat, products: cat.products.filter((p) => p.visible !== false).map(({ isNew, ...p }) => p) });
    site("settings", set);
    return { catalogue: versions.catalogue + 1, settings: versions.settings + 1 };
  });
}

// ---------- Photos ----------
export const PHOTOS = "assets/uploads/";
const refPhoto = (chemin) => F.doc(db, "images", chemin.slice(PHOTOS.length).replace(/\//g, "~"));
export const photosDe = (cat) => [...new Set([...cat.products.flatMap((p) => p.photos || []), ...cat.motifs.map((m) => m.image)].filter((p) => p && p.startsWith(PHOTOS)))];
export async function envoyerPhoto(chemin, blob) {
  await F.setDoc(refPhoto(chemin), { path: chemin, type: blob.type || "image/jpeg", data: F.Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())), createdAt: F.serverTimestamp() });
}
export async function lirePhoto(chemin) { const d = (await F.getDoc(refPhoto(chemin))).data(); return d ? new Blob([d.data.toUint8Array()], { type: d.type }) : null; }
export const supprimerPhoto = (chemin) => F.deleteDoc(refPhoto(chemin));

// ---------- Commandes et clients ----------
const enMs = (t) => (t?.toMillis ? t.toMillis() : Date.now());
/** Les 300 dernières commandes, à jour en direct */
export const suivreCommandes = (recu, rate) => F.onSnapshot(F.query(F.collection(db, "orders"), F.orderBy("createdAt", "desc"), F.limit(300)),
  (s) => recu(s.docs.map((d) => { const o = d.data({ serverTimestamps: "estimate" }); return { ...o, date: enMs(o.createdAt) }; }), s.docChanges().filter((c) => c.type === "added").map((c) => c.doc.id)), rate);
export const changerStatut = (code, status) => F.updateDoc(F.doc(db, "orders", code), { status, updatedAt: F.serverTimestamp() });
export async function ajouterCommande({ date, ...o }) {
  const ref = F.doc(db, "orders", o.code);
  await F.setDoc(ref, { ...o, uid: null, createdAt: date ? F.Timestamp.fromMillis(date) : F.serverTimestamp(), updatedAt: F.serverTimestamp() });
}
export const supprimerCommande = (code) => { const lot = F.writeBatch(db); lot.delete(F.doc(db, "orders", code)); lot.delete(F.doc(db, "orderNotes", code)); return lot.commit(); };
export const lireNote = async (code) => (await F.getDoc(F.doc(db, "orderNotes", code))).data()?.text || "";
export const ecrireNote = (code, text) => F.setDoc(F.doc(db, "orderNotes", code), { text: text.slice(0, 5000), updatedAt: F.serverTimestamp() });
export const lireClients = async () => (await F.getDocs(F.query(F.collection(db, "users"), F.orderBy("createdAt", "desc"), F.limit(300)))).docs.map((d) => ({ ...d.data(), id: d.id, date: enMs(d.data().createdAt) }));
