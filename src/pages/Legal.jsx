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
        <p>Votre panier{service("customImage") ? " et les images que vous ajoutez" : ""} reste{service("customImage") ? "nt" : ""} sur votre appareil, dans le stockage du navigateur. Sans compte, vos favoris et vos coordonnées de commande y restent aussi.</p>
        <p>Si vous créez un compte, votre nom, votre téléphone, votre e-mail, votre adresse et vos favoris sont enregistrés dans la base de données du site, hébergée par Google (Firebase). Votre mot de passe est géré par Google : Zarkesh ne le voit jamais. Vous pouvez modifier vos coordonnées ou supprimer votre compte à tout moment dans « Mon compte ».</p>
        <p>Quand vous envoyez une commande, le récapitulatif (produits, coordonnées, message) est enregistré dans cette base et sert uniquement à la traiter. Si vous choisissez WhatsApp ou l'e-mail, il part aussi par cette application. Les commandes envoyées sont conservées même si vous supprimez votre compte ; écrivez-nous pour demander leur effacement.</p>
        <p>La connexion par téléphone utilise reCAPTCHA, un service de Google, pour écarter les robots.</p>
        </div></section>
        <section><h2>Cookies</h2><div>
        <p>Le site n'utilise ni cookie publicitaire ni outil de mesure d'audience. Les polices de caractères et la visionneuse 3D sont chargées depuis Google Fonts et jsDelivr. La connexion à un compte utilise les services de Google (Firebase).</p>
        </div></section>
        <section><h2>Images</h2><div>
        <p>Les images des produits sont des rendus 3D réalisés à partir des dimensions des produits. Les couleurs affichées dépendent de votre écran.</p>
        </div></section>
        <section><h2>Crédits techniques</h2><div>
        <p>Interface : React (licence MIT). Affichage 3D et réalité augmentée : model-viewer (Google, licence Apache 2.0). Scène d'accueil, VR et showroom : three.js (licence MIT). Comptes et base de données : Firebase (Google, licence Apache 2.0). Police : Plus Jakarta Sans (licence SIL Open Font).</p>
        </div></section>
      </div>
    </div>
  );
}
