import { settings, service } from "../lib/data.js";

export default function Legal() {
  const s = settings(), l = s.legal || {}, c = s.contact || {}, shop = s.shop || {};
  const rows = [["Nom", l.company || shop.name || "Zarkesh"], ["Adresse", [shop.address, shop.city].filter(Boolean).join(", ")], ["Matricule fiscal", l.taxId], ["Registre (RNE)", l.rne], ["Téléphone", c.phone], ["E-mail", c.email]].filter(([, v]) => v);
  return (
    <div className="container">
      <header className="page-head"><h1 className="t-h1">Mentions légales</h1></header>
      <div className="prose rubriques">
        <section><h2>Éditeur du site</h2><div>
        <dl className="specs">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div></section>
        <section><h2>Hébergement</h2><div>
        <p>{l.host || "à préciser"}</p>
        </div></section>
        <section><h2>Données personnelles</h2><div>
        <p>Votre panier, vos favoris, vos coordonnées de commande{service("customImage") ? ", les images que vous ajoutez" : ""} et votre compte, si vous en créez un, sont enregistrés uniquement sur votre appareil, dans le stockage du navigateur. Vous pouvez les effacer à tout moment depuis les réglages de votre navigateur.</p>
        <p>Quand vous envoyez une commande, le récapitulatif (produits, coordonnées, message) part par l'application que vous choisissez (WhatsApp, e-mail) ou par le formulaire en ligne s'il est activé. Il sert uniquement à traiter votre commande.</p>
        </div></section>
        <section><h2>Cookies</h2><div>
        <p>Le site n'utilise ni cookie publicitaire ni outil de mesure d'audience. Les polices de caractères et la visionneuse 3D sont chargées depuis Google Fonts et jsDelivr.</p>
        </div></section>
        <section><h2>Images</h2><div>
        <p>Les images des produits sont des rendus 3D réalisés à partir des dimensions des produits. Les couleurs affichées dépendent de votre écran.</p>
        </div></section>
        <section><h2>Crédits techniques</h2><div>
        <p>Interface : React (licence MIT). Affichage 3D et réalité augmentée : model-viewer (Google, licence Apache 2.0). Scène d'accueil, VR et showroom : three.js (licence MIT). Police : Plus Jakarta Sans (licence SIL Open Font).</p>
        </div></section>
      </div>
    </div>
  );
}
