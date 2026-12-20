import { settings } from "../lib/data.js";
import { useTitle } from "../hooks.js";

export default function Legal() {
  useTitle("Mentions légales");
  const s = settings(), l = s.legal || {}, c = s.contact || {}, shop = s.shop || {};
  const rows = [["Nom", l.company || shop.name || "Zarkech"], ["Adresse", [shop.address, shop.city].filter(Boolean).join(", ")], ["Matricule fiscal", l.taxId], ["Registre (RNE)", l.rne], ["Téléphone", c.phone], ["E-mail", c.email]].filter(([, v]) => v);
  return (
    <div className="container">
      <header className="shop-head"><div className="shop-head-text"><h1 className="t-display">Mentions légales</h1></div></header>
      <div className="prose">
        <h2>Éditeur du site</h2>
        <dl className="specs">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <h2>Hébergement</h2>
        <p>{l.host || "à préciser"}</p>
        <h2>Données personnelles</h2>
        <p>Le site ne crée pas de compte client. Votre panier, vos favoris, vos coordonnées de commande et les images que vous ajoutez sont enregistrés uniquement sur votre appareil, dans le stockage du navigateur. Vous pouvez les effacer à tout moment depuis les réglages de votre navigateur.</p>
        <p>Quand vous envoyez une commande, le récapitulatif (produits, coordonnées, message) part par l'application que vous choisissez (WhatsApp, e-mail) ou par le formulaire en ligne s'il est activé. Il sert uniquement à traiter votre commande.</p>
        <h2>Cookies</h2>
        <p>Le site n'utilise ni cookie publicitaire ni outil de mesure d'audience. Les polices de caractères et la visionneuse 3D sont chargées depuis Google Fonts et jsDelivr.</p>
        <h2>Images</h2>
        <p>Les images des produits sont des rendus 3D réalisés à partir des dimensions des produits. Les couleurs affichées dépendent de votre écran.</p>
        <h2>Crédits techniques</h2>
        <p>Interface : React (licence MIT). Affichage 3D et réalité augmentée : model-viewer (Google, licence Apache 2.0). Scène d'accueil, VR et showroom : three.js (licence MIT). Police : Noto Sans (licence SIL Open Font).</p>
      </div>
    </div>
  );
}
