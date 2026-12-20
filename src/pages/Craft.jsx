import { Link } from "react-router-dom";
import { Icon, styleOf } from "../components/ui.jsx";
import { focus } from "../lib/pieces.js";
import { products, categories, data, swatchStyle, service, settings, product, sceneImage } from "../lib/data.js";
import { channels } from "../lib/order.js";

export default function Craft() {
  const motifs = data().catalogue.motifs;
  const fams = [...new Set(motifs.map((m) => m.family))];
  const glass = categories().map((c) => [c.name, [...new Set(products().filter((p) => p.category === c.id).map((p) => (p.specs.find(([k]) => /plateau|verre/i.test(k)) || [])[1]).filter(Boolean))]]).filter(([, v]) => v.length);
  const svc = [service("pickup"), service("delivery"), service("installation"), service("customSize")].filter(Boolean);
  const care = categories().map((c) => [c.name, [...new Set(products().filter((p) => p.category === c.id).map((p) => p.care).filter(Boolean))]]).filter(([, v]) => v.length);
  const ch = channels();
  const how = [ch.whatsapp && "WhatsApp", ch.email && "e-mail"].filter(Boolean).join(" ou ");
  const p = product("porte-battante");
  const s = p && sceneImage(p, p.defaultMotif);
  return (
    <div className="container">
      <header className="page-head"><h1 className="t-h1">L'impression sur verre</h1>
        <p className="muted measure">Le motif est imprimé directement sur le verre. Le verre prend la couleur du motif et n'est plus transparent : on voit l'image, pas ce qu'il y a derrière.</p>
      </header>
      {s && <div className="large-photo"><img src={s.small || s.src} srcSet={s.srcset} sizes="100vw" alt={`${p.name} en motif imprimé`} width="1600" height="1200" style={{ objectPosition: focus(p.id) }} /><span className="etiquette">Rendu 3D</span></div>}
      <div className="prose rubriques">
        <section><h2>Ce que l'on peut imprimer</h2><div>
        <ul className="familles">{fams.map((f) => { const l = motifs.filter((m) => m.family === f); return (
          <li key={f}><strong>{f}</strong><span className="muted">{l.map((m) => m.name).join(", ")}</span><div className="swatches">{l.map((m) => <span key={m.id} className="swatch swatch-sm" style={styleOf(swatchStyle(m))} title={m.name} />)}</div></li>
        ); })}</ul>
        {service("customImage") && <p style={{ marginTop: 24 }}><strong>Votre image</strong> : une photo, un logo ou un dessin, sur le produit de votre choix. <Link to="/personnaliser">Essayer avec votre image</Link>.</p>}
        </div></section>

        <section><h2>Le verre de chaque produit</h2>
        <dl className="specs">{glass.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.map((t) => <div key={t}>{t}</div>)}</dd></div>)}</dl></section>

        <section id="voir"><h2>Voir le produit avant de commander</h2>
        <ul>
          <li><strong>En 3D</strong> : sur la fiche produit, touchez « 3D » puis faites tourner le modèle.</li>
          <li><strong>Chez vous, à taille réelle</strong> : touchez « Chez moi ». Sur Android, l'application Google s'ouvre (Chrome, avec « Google Play Services for AR ») ; sur iPhone, ouvrez la page dans Safari. Visez le sol ou le mur : le produit se pose dans la taille choisie.</li>
          <li><strong>En VR</strong> : la visite VR place le produit dans une pièce aménagée. Avec un casque (Meta Quest, Pico…), touchez « Entrer en VR » dans le navigateur du casque.</li>
        </ul></section>

        <section><h2>Comment se passe une commande</h2>
        <ol style={{ listStyle: "decimal", paddingLeft: 20 }}>
          <li>Choisissez le produit, le motif ou votre image, et la taille.</li>
          <li>Envoyez le récapitulatif depuis le panier, {how ? `par ${how}` : "par message"}.</li>
          {settings().ordering?.note && <li>{settings().ordering.note}</li>}
          <li>Retrait ou livraison, selon votre choix.</li>
        </ol></section>

        <section id="reception"><h2>Livraison et retrait</h2>
        <ul>{svc.length ? svc.map((x) => <li key={x.label}><strong>{x.label}</strong> : {x.text}</li>) : <li>Les modalités de retrait et de livraison sont précisées à la confirmation de la commande.</li>}</ul></section>

        {care.length > 0 && <section id="entretien"><h2>Entretien</h2>
        <dl className="specs">{care.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.map((t) => <div key={t}>{t}</div>)}</dd></div>)}</dl></section>}

        <section><h2>Questions fréquentes</h2>
        <div className="plis">
          <details><summary>Le verre imprimé est-il transparent ?<Icon name="chevron-down" /></summary><div className="contenu"><p>Non. L'impression couvre le verre : il devient coloré et opaque. C'est ce qui permet de l'utiliser pour une paroi de douche ou une porte sans voir à travers.</p></div></details>
          <details><summary>Les couleurs à l'écran sont-elles exactes ?<Icon name="chevron-down" /></summary><div className="contenu"><p>Elles dépendent de votre écran, et les images du site sont des rendus 3D. Si une teinte précise compte pour vous, indiquez-le dans le message de commande.</p></div></details>
          <details><summary>Puis-je commander une taille qui n'est pas dans la liste ?<Icon name="chevron-down" /></summary><div className="contenu"><p>Si la fiche propose « Sur mesure », indiquez vos dimensions : le prix est confirmé avec la commande. Sinon, écrivez-nous depuis la page Contact.</p></div></details>
          <details><summary>Comment payer ?<Icon name="chevron-down" /></summary><div className="contenu"><p>Le site ne prend pas de paiement en ligne. Le prix et le règlement sont confirmés avec vous après l'envoi de la commande.</p></div></details>
          <details><summary>Le site fonctionne-t-il comme une application ?<Icon name="chevron-down" /></summary><div className="contenu"><p>Oui. Sur Android, touchez « Installer l'application » dans le menu ; sur iPhone, utilisez « Sur l'écran d'accueil » dans Safari. Le panier et les favoris restent enregistrés sur votre téléphone.</p></div></details>
        </div></section>
      </div>
    </div>
  );
}
