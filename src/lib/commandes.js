// Commandes enregistrées dans Firestore (orders/{code}) : reçues dans l'administration, retrouvées dans « Mon compte ».
import { firebase } from "./firebase.js";
import { compteActif } from "./compte.js";
import { lineDetails } from "./order.js";

export const MAX_ARTICLES = 10; // limite vérifiée aussi par firestore.rules
export const STATUTS = { nouvelle: "Reçue", confirmee: "Confirmée", production: "En impression", prete: "Prête", livree: "Livrée ou retirée", annulee: "Annulée" };
const court = (t, max) => String(t || "").slice(0, max);

/** Enregistre une commande ; se termine quand la base l'a reçue */
export async function enregistrerCommande({ code, channel, customer, reception, lines }) {
  const { auth, db, F } = await firebase();
  await auth.authStateReady();
  const det = lines.map(lineDetails), t = F.serverTimestamp();
  await F.setDoc(F.doc(db, "orders", code), {
    code, uid: auth.currentUser?.uid || null, status: "nouvelle", channel,
    customer: { name: court(customer.name, 100), phone: court(customer.phone, 40), city: court(customer.city, 100), address: court(customer.address, 300), email: court(customer.email, 200), message: court(customer.message, 2000) },
    reception: court(reception, 120),
    items: det.map((d, i) => ({ product: d.p.id, name: court(d.p.name, 160), motif: d.unique ? "" : court(d.m.name, 120), size: court(d.sizeLabel, 100), qty: lines[i].qty, price: d.unit ?? 0, option: lines[i].options?.pose ? "pose" : "" })), // prix 0 : à confirmer
    total: det.every((d) => d.total != null) ? det.reduce((n, d) => n + d.total, 0) : null,
    createdAt: t, updatedAt: t,
  });
}

/** Commandes du client connecté, à jour en direct ; renvoie la fonction qui arrête le suivi */
export function suivreCommandes(recu, erreur) {
  let stop = null, fini = false;
  const moi = compteActif();
  if (moi) firebase().then(async ({ auth, db, F }) => {
    await auth.authStateReady();
    if (fini) return;
    stop = F.onSnapshot(F.query(F.collection(db, "orders"), F.where("uid", "==", moi.id), F.orderBy("createdAt", "desc"), F.limit(30)), (s) => recu(s.docs.map((d) => { const o = d.data({ serverTimestamps: "estimate" }); return { ...o, date: o.createdAt.toMillis() }; })), erreur);
  }).catch(erreur);
  return () => { fini = true; stop?.(); };
}
