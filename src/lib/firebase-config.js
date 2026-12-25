// Projet Firebase du site. Ces valeurs sont publiques par nature : elles désignent le projet, elles ne donnent aucun droit.
// La protection vient des règles (firestore.rules). La copie public/js/firebase-config.js sert à l'administration ;
// « npm run build » s'arrête si les deux fichiers diffèrent.
export const firebaseConfig = {
  projectId: "zarkesh-67d38",
  appId: "1:1037902414210:web:aecdafc4e8e5afb0914f9b",
  apiKey: "AIzaSyDsp8bZcFH66k0dupP-shX-OYgc5aKPD88",
  authDomain: "zarkesh-67d38.firebaseapp.com",
  storageBucket: "zarkesh-67d38.firebasestorage.app",
  messagingSenderId: "1037902414210",
};

// Essais en local avec les émulateurs (npm run emulateurs) : dans la console du navigateur, localStorage.setItem("zk-emulateurs", "1")
const local = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const emulateurs = (() => { try { return local && localStorage.getItem("zk-emulateurs") === "1"; } catch { return false; } })();
export const EMULATEURS = { auth: "http://127.0.0.1:9099", hote: "127.0.0.1", port: 8085 };
export const configuration = emulateurs ? { ...firebaseConfig, apiKey: firebaseConfig.apiKey || "essai", appId: firebaseConfig.appId || "essai" } : firebaseConfig;
export const disponible = !!configuration.apiKey;
