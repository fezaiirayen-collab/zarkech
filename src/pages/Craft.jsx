import { Link } from "react-router-dom";
import { styleOf } from "../components/ProductCard.jsx";
import { products, categories, data, swatchStyle, service, settings, product, sceneImage } from "../lib/data.js";
import { channels } from "../lib/order.js";
import { useTitle } from "../hooks.js";

export default function Craft() {
  useTitle("Savoir-faire");
  const motifs = data().catalogue.motifs;
  const fams = [...new Set(motifs.map((m) => m.family))];
  const glass = categories().map((c) => [c.name, [...new Set(products().filter((p) => p.category === c.id).map((p) => (p.specs.find(([k]) => /plateau|verre/i.test(k)) || [])[1]).filter(Boolean))]]).filter(([, v]) => v.length);
  const svc = [service("pickup"), service("delivery"), service("installation"), service("customSize")].filter(Boolean);
  const care = [...new Set(products().map((p) => p.care).filter(Boolean))];
  const ch = channels();
  const how = [ch.whatsapp && "WhatsApp", ch.email && "e-mail"].filter(Boolean).join(" ou ");
  const p = product("porte-battante");
  const s = p && sceneImage(p, p.defaultMotif);
  return (
    <div className="container">
      <header className="shop-head"><div className="shop-head-text">
        <h1 className="t-display">L'impression numérique sur verre</h1>
        <p className="muted measure">Le motif est imprimé directement sur le verre. Le verre prend la couleur du motif et n'est plus transparent : on voit l'image, pas ce qu'il y a derrière.</p>
      </div></header>
      {s && <div className="media-card wide-media"><img src={s.small || s.src} srcSet={s.srcset} sizes="100vw" alt={`${p.name} en motif imprimé`} width="1600" height="1000" /><span className="render-note">Rendu 3D</span></div>}
      <div className="prose">
        <h2>Ce que l'on peut imprimer</h2>
        <ul>{fams.map((f) => { const l = motifs.filter((m) => m.family === f); return (
          <li key={f}><strong>{f}</strong> · {l.map((m) => m.name).join(", ")}<div className="swatches" style={{ marginTop: 8 }}>{l.map((m) => <span key={m.id} className="swatch swatch-sm" style={styleOf(swatchStyle(m))} title={m.name} />)}</div></li>
        ); })}</ul>
        {service("customImage") && <p style={{ marginTop: 16 }}><strong>Votre image</strong> · une photo, un logo ou un dessin, sur la pièce de votre choix. <Link to="/personnaliser">Essayer avec votre image</Link>.</p>}

        <h2>Le verre de chaque pièce</h2>
        <dl className="specs">{glass.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.join(" ; ")}</dd></div>)}</dl>

        <h2>Voir la pièce avant de commander</h2>
        <ul>
          <li><strong>En 3D</strong> : sur la fiche produit, touchez « 3D » puis faites tourner la pièce.</li>
          <li><strong>Chez vous, à taille réelle</strong> : touchez « Chez moi ». Sur Android, l'application Google s'ouvre (Chrome, avec « Google Play Services for AR ») ; sur iPhone, ouvrez la page dans Safari. Visez le sol ou le mur, la pièce se pose dans la taille choisie.</li>
          <li><strong>En VR</strong> : la visite VR place la pièce dans une pièce aménagée. Avec un casque (Meta Quest, Pico…), touchez « Entrer en VR » dans le navigateur du casque.</li>
        </ul>

        <h2>Comment se passe une commande</h2>
        <ol style={{ listStyle: "decimal", paddingLeft: 20 }}>
          <li>Choisissez la pièce, le motif ou votre image, et la taille.</li>
          <li>Envoyez le récapitulatif depuis le panier, {how ? `par ${how}` : "par message"}.</li>
          {settings().ordering?.note && <li>{settings().ordering.note}</li>}
          <li>Retrait ou livraison, selon votre choix.</li>
        </ol>

        <h2 id="reception">Livraison et retrait</h2>
        <ul>{svc.length ? svc.map((x) => <li key={x.label}><strong>{x.label}</strong> : {x.text}</li>) : <li>Les modalités de retrait et de livraison sont précisées à la confirmation de la commande.</li>}</ul>

        <h2>Entretien</h2>
        <ul>{care.map((t) => <li key={t}>{t}</li>)}</ul>

        <h2>Questions fréquentes</h2>
        <div className="faq">
          <details><summary>Le verre imprimé est-il transparent ?</summary><p>Non. L'impression couvre le verre : il devient coloré et opaque. C'est ce qui permet de l'utiliser pour une paroi de douche ou une porte sans voir à travers.</p></details>
          <details><summary>Les couleurs à l'écran sont-elles exactes ?</summary><p>Elles dépendent de votre écran, et les images du site sont des rendus 3D. Si une teinte précise compte pour vous, indiquez-le dans le message de commande.</p></details>
          <details><summary>Puis-je commander une taille qui n'est pas dans la liste ?</summary><p>Si la fiche propose « Sur mesure », indiquez vos dimensions : le prix est confirmé avec la commande. Sinon, écrivez-nous depuis la page Contact.</p></details>
          <details><summary>Comment payer ?</summary><p>Le site ne prend pas de paiement en ligne. Le prix et le règlement sont confirmés avec vous après l'envoi de la commande.</p></details>
          <details><summary>Le site fonctionne-t-il comme une application ?</summary><p>Oui. Sur Android, touchez « Installer l'application » dans le menu ; sur iPhone, utilisez « Sur l'écran d'accueil » dans Safari. Le panier et les favoris restent enregistrés sur votre téléphone.</p></details>
        </div>
      </div>
    </div>
  );
}
