// Conseils de mesure, avec schémas. Conseils généraux : Zarkech confirme les mesures avant d'imprimer.
import { Link } from "react-router-dom";
import { service } from "../lib/data.js";

const T = { fontFamily: "inherit", fontSize: 15, fontWeight: 700, fill: "#14191c" };
const Fleche = ({ x1, y1, x2, y2, t, dx = 0, dy = -8, anchor = "middle" }) => (
  <g stroke="#0c5f70" strokeWidth="2" fill="none"><line x1={x1} y1={y1} x2={x2} y2={y2} markerStart="url(#f)" markerEnd="url(#f)" />{t && <text x={(x1 + x2) / 2 + dx} y={(y1 + y2) / 2 + dy} textAnchor={anchor} stroke="none" style={T}>{t}</text>}</g>
);
const Pointe = () => <defs><marker id="f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#0c5f70" /></marker></defs>;

const Douche = () => (
  <svg viewBox="0 0 420 340" role="img" aria-label="Niche de douche : trois mesures de largeur, en bas, au milieu et en haut, et la hauteur">
    <Pointe /><path d="M70 20v280M350 20v280" stroke="#14191c" strokeWidth="8" /><path d="M40 300h340" stroke="#14191c" strokeWidth="3" />
    <rect x="76" y="46" width="268" height="250" fill="#b9dfe6" opacity=".55" />
    <Fleche x1={78} y1={80} x2={342} y2={80} t="1. en haut" /><Fleche x1={78} y1={172} x2={342} y2={172} t="2. au milieu" /><Fleche x1={78} y1={270} x2={342} y2={270} t="3. en bas" />
    <Fleche x1={386} y1={48} x2={386} y2={296} /><text x="412" y="330" textAnchor="end" style={T}>hauteur</text>
  </svg>
);
const Porte = () => (
  <svg viewBox="0 0 420 340" role="img" aria-label="Ouverture de porte : largeur à trois hauteurs et hauteur des deux côtés">
    <Pointe /><path d="M30 20h360v290H30z" fill="#e0eaec" /><path d="M130 310V60h160v250z" fill="#fff" stroke="#14191c" strokeWidth="3" /><path d="M20 310h380" stroke="#14191c" strokeWidth="3" />
    <Fleche x1={133} y1={100} x2={287} y2={100} t="1" /><Fleche x1={133} y1={190} x2={287} y2={190} t="2" /><Fleche x1={133} y1={285} x2={287} y2={285} t="3" />
    <Fleche x1={108} y1={62} x2={108} y2={308} t="gauche" dx={-32} dy={4} /><Fleche x1={312} y1={62} x2={312} y2={308} t="droite" dx={30} dy={4} />
  </svg>
);
const Mur = () => (
  <svg viewBox="0 0 420 340" role="img" aria-label="Gabarit de papier fixé au mur à la taille du tableau, au-dessus d'un canapé">
    <Pointe /><path d="M10 310h400" stroke="#14191c" strokeWidth="3" /><path d="M70 310v-60q0-18 18-18h244q18 0 18 18v60z" fill="#e0eaec" stroke="#14191c" strokeWidth="3" />
    <rect x="130" y="50" width="160" height="106" fill="#b9dfe6" opacity=".7" stroke="#14191c" strokeWidth="2" strokeDasharray="7 6" />
    <Fleche x1={132} y1={34} x2={288} y2={34} t="largeur" dy={-8} /><Fleche x1={310} y1={52} x2={310} y2={154} t="hauteur" dx={42} dy={5} /><text x="210" y="109" textAnchor="middle" style={T}>gabarit papier</text>
  </svg>
);

const GUIDES = [
  { id: "douche", t: "Une douche", S: Douche, cat: "douche", cta: "Voir les séparations de douche", l: ["Mesurez la largeur à trois hauteurs : en bas, au milieu et en haut. Les murs sont rarement parfaitement droits.", "Gardez la plus petite des trois mesures.", "Mesurez la hauteur depuis le receveur ou le sol fini, pas depuis la dalle.", "Notez les obstacles : plinthe, robinet, fenêtre, radiateur."] },
  { id: "porte", t: "Une porte", S: Porte, cat: "portes", cta: "Voir les portes", l: ["Mesurez la largeur de l'ouverture à trois hauteurs et gardez la plus petite.", "Mesurez la hauteur à gauche et à droite, depuis le sol fini.", "Regardez de quel côté la porte doit s'ouvrir et dites-le dans le message de la commande.", "Pour une porte coulissante en applique, vérifiez la place libre sur le mur : il faut au moins la largeur de la porte à côté de l'ouverture."] },
  { id: "tableau", t: "Un tableau", S: Mur, cat: "tableaux", cta: "Voir les tableaux", l: ["Découpez une feuille de papier à la taille du tableau et fixez-la au mur avec du ruban adhésif.", "Reculez à la distance où vous vous tenez d'habitude. Trop petit, trop grand ? Changez de taille.", "Vérifiez le mur : les entretoises se fixent avec des vis et des chevilles adaptées au support.", "Vous pouvez aussi poser le tableau en réalité augmentée depuis sa fiche, à taille réelle."] },
];

export default function Conseils() {
  return (
    <div className="container">
      <header className="page-head" style={{ marginBottom: 40 }}>
        <h1 className="t-h1">Bien mesurer</h1>
        <p className="muted measure">Une fois fabriqué, le verre ne se recoupe pas. Prenez dix minutes avec un mètre : nous reprenons ensuite les mesures avec vous avant de lancer l'impression.</p>
      </header>
      <div className="guides">
        {GUIDES.map(({ id, t, S, l, cat, cta }) => (
          <section key={id} className="guide" id={id} aria-labelledby={`g-${id}`}>
            <div className="schema"><S /></div>
            <div><h2 id={`g-${id}`} className="t-h2">{t}</h2><ol>{l.map((x) => <li key={x}>{x}</li>)}</ol><Link className="btn btn-secondary" style={{ marginTop: 22 }} to={`/boutique?cat=${cat}`}>{cta}</Link></div>
          </section>
        ))}
      </div>
      <section className="section" aria-labelledby="q-t">
        <div className="resume" style={{ justifyItems: "start" }}>
          <h2 id="q-t" className="t-h2">Un doute sur une mesure ?</h2>
          <p className="measure">Envoyez-nous une photo de l'endroit avec vos mesures.{service("customSize") ? " Sur les fiches, choisissez « Sur mesure » pour indiquer vos dimensions." : ""}</p>
          <Link className="btn btn-ink" to="/contact">Nous écrire</Link>
        </div>
      </section>
    </div>
  );
}
