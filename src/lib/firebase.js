// SDK Firebase, chargé seulement quand il sert : page « Mon compte », client déjà connecté, envoi d'une commande.
import { configuration, disponible, emulateurs, EMULATEURS } from "./firebase-config.js";

let charge = null;
/** { auth, db, A, F } : A = firebase/auth, F = firebase/firestore */
export function firebase() {
  if (!disponible) return Promise.reject(new Error("Les comptes et les commandes en ligne ouvrent bientôt."));
  charge ||= (async () => {
    const [{ initializeApp }, A, F] = await Promise.all([import("firebase/app"), import("firebase/auth"), import("firebase/firestore")]);
    const app = initializeApp(configuration), auth = A.getAuth(app), db = F.getFirestore(app);
    auth.languageCode = "fr"; // e-mails et SMS en français
    if (emulateurs) {
      A.connectAuthEmulator(auth, EMULATEURS.auth, { disableWarnings: true });
      F.connectFirestoreEmulator(db, EMULATEURS.hote, EMULATEURS.port);
      auth.settings.appVerificationDisabledForTesting = true;
    }
    return { auth, db, A, F };
  })().catch((e) => { charge = null; throw e; }); // coupure de réseau : on pourra réessayer
  return charge;
}

const MESSAGES = {
  "auth/invalid-credential": "E-mail ou mot de passe incorrect.",
  "auth/wrong-password": "E-mail ou mot de passe incorrect.",
  "auth/user-not-found": "E-mail ou mot de passe incorrect.",
  "auth/user-disabled": "Ce compte est désactivé. Contactez-nous.",
  "auth/email-already-in-use": "Un compte existe déjà avec cet e-mail : connectez-vous.",
  "auth/invalid-email": "Vérifiez l'adresse e-mail.",
  "auth/weak-password": "Choisissez un mot de passe plus long.",
  "auth/too-many-requests": "Trop d'essais. Attendez quelques minutes, puis réessayez.",
  "auth/network-request-failed": "Pas de connexion. Vérifiez votre réseau, puis réessayez.",
  "auth/popup-blocked": "Votre navigateur a bloqué la fenêtre de Google. Autorisez-la, puis réessayez.",
  "auth/invalid-phone-number": "Vérifiez le numéro de téléphone.",
  "auth/missing-phone-number": "Indiquez votre numéro de téléphone.",
  "auth/invalid-verification-code": "Ce code n'est pas le bon.",
  "auth/code-expired": "Ce code a expiré. Demandez-en un nouveau.",
  "auth/quota-exceeded": "Trop de SMS envoyés aujourd'hui. Connectez-vous avec Google ou votre e-mail.",
  "auth/billing-not-enabled": "La connexion par SMS n'est pas encore ouverte. Utilisez Google ou votre e-mail.",
  "auth/operation-not-allowed": "Cette connexion n'est pas encore ouverte. Essayez-en une autre.",
  "auth/unauthorized-domain": "Cette connexion n'est pas encore ouverte à cette adresse. Essayez-en une autre.",
  "auth/requires-recent-login": "Par sécurité, déconnectez-vous, reconnectez-vous, puis recommencez.",
  "permission-denied": "La base de données a refusé cette action.",
  unavailable: "Pas de connexion. Vérifiez votre réseau, puis réessayez.",
};
/** Message en français pour une erreur Firebase ; vide si la personne a simplement fermé la fenêtre */
export function messageErreur(e) {
  if (["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"].includes(e?.code)) return "";
  return MESSAGES[e?.code] || (e?.code ? `Une erreur est survenue (${e.code}). Réessayez.` : e?.message || "Une erreur est survenue. Réessayez.");
}
