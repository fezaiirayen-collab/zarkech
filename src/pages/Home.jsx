// Accueil : une photo, quelques entrées claires et de l'air. Toucher un duo de motifs réimprime le verre.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard.jsx";
import Reprint from "../components/Reprint.jsx";
import { Icon } from "../components/ui.jsx";
import { products, categories, motif, motifImage, cardImage, service, url } from "../lib/data.js";
import { DUOS, duoImage, pieces, pieceImage, focus, vitrine } from "../lib/pieces.js";
import { channels } from "../lib/order.js";
import { prefersReducedMotion } from "../hooks.js";

const Suite = () => <Icon name="chevron-right" />;
const nomDuo = (d) => d.map((m) => motif(m).name).join(" et ");

function ALaUne() {
  const duos = useMemo(() => DUOS.filter((d) => d.every(motif)), []);
  const [i, setI] = useState(0), [busy, setBusy] = useState(false), touched = useRef(false), im = duoImage(duos[i]);
  // une seule démonstration, puis la photo attend le visiteur
  useEffect(() => {
    if (prefersReducedMotion() || duos.length < 2) return;
    const t = setTimeout(() => { if (!touched.current && !document.hidden && scrollY < innerHeight * 0.5) setI(1); }, 4500);
    return () => clearTimeout(t);
  }, [duos]);
  const pick = (k) => { touched.current = true; setI(k); };
  const keys = (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const k = (i + d + duos.length) % duos.length;
    pick(k);
    e.currentTarget.querySelectorAll('[role="radio"]')[k]?.focus();
  };
  return (
    <section className="container une" aria-labelledby="une-t">
      <div className="une-texte">
        <h1 id="une-t">Le verre, imprimé en couleurs</h1>
        <p className="une-intro">Tables, douches, portes et tableaux. Choisissez un motif, il s'imprime sur la photo.</p>
        <Link className="btn btn-primary" to="/boutique"><span className="long">Voir les produits</span><span className="court">Produits</span></Link>
      </div>
      <Link className="une-photo" to={pieces().some((r) => r.id === "salon") ? `/pieces/salon?motif=${duos[i].join("--")}` : "/boutique"}>
        <Reprint src={im.src} srcSet={im.srcset} sizes="(min-width: 960px) 58vw, 92vw" eager position="38% 50%" onState={setBusy} alt={`Salon : table basse en ${motif(duos[i][0]).name} et triptyque en ${motif(duos[i][1]).name}`} />
        <span className="etiquette">Rendu 3D</span>
      </Link>
      <div className="une-motifs">
        <div className="duos" role="radiogroup" aria-label="Duo de motifs" onKeyDown={keys}>
          {duos.map((d, k) => (
            <button key={d.join()} type="button" className="duo" role="radio" aria-checked={k === i} tabIndex={k === i ? 0 : -1} aria-label={nomDuo(d)} title={nomDuo(d)} onClick={() => pick(k)}>
              <i style={{ backgroundImage: `url(${motifImage(motif(d[0]))})` }} /><i style={{ backgroundImage: `url(${motifImage(motif(d[1]))})` }} />
            </button>
          ))}
        </div>
        <span className="duo-nom" role="status">{busy ? "Impression…" : nomDuo(duos[i])}</span>
      </div>
    </section>
  );
}

export default function Home() {
  const all = products(), rooms = pieces(), I = service("customImage"), P = service("pickup"), L = service("delivery"), ch = channels();
  const choix = all.filter((p) => p.featured).slice(0, 4), vedettes = ["chambre", "bureau", "coin-jeu"].map((id) => rooms.find((r) => r.id === id)).filter(Boolean);
  const par = [ch.whatsapp && "WhatsApp", ch.email && "e-mail"].filter(Boolean).join(" ou ");
  const recep = [P && P.label, L && L.label].filter(Boolean).map((t, i) => (i ? t.toLowerCase() : t)).join(" ou ");
  const raccourcis = [["palette", "Motifs", "/motifs"], ["piece", "Pièces", "/pieces"], I && ["image", "Votre image", "/personnaliser"], ["ruler", "Mesurer", "/conseils"], !I && ["vr", "Showroom", "/showroom"]].filter(Boolean);
  return (
    <>
      <ALaUne />

      <nav className="container raccourcis" aria-label="Raccourcis">
        {raccourcis.map(([ic, t, to]) => <Link key={to} to={to}><span className="rond"><Icon name={ic} /></span>{t}</Link>)}
      </nav>

      <section className="container section" aria-labelledby="ray-t">
        <h2 id="ray-t" className="visually-hidden">Rayons</h2>
        <div className="rayons">
          {categories().map((c) => { const v = vitrine(c.id, all), im = v && cardImage(v.p, v.m); return v && <Link key={c.id} className="rayon" to={`/boutique?cat=${c.id}`}><strong>{c.short || c.name}<Suite /></strong><img src={im.src} alt="" loading="lazy" width="600" height="600" /></Link>; })}
        </div>
      </section>

      {choix.length > 0 && (
        <section className="container section" aria-labelledby="prod-t">
          <div className="section-head"><h2 id="prod-t" className="t-h2">Nos produits</h2><Link className="link" to="/boutique">Tout voir<Suite /></Link></div>
          <div className="grid-products">{choix.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}

      {I && (
        <section className="container section" aria-labelledby="perso-t">
          <Link className="annonce" to="/personnaliser">
            <img src={url("assets/votre-image-800.webp")} srcSet={`${url("assets/votre-image-800.webp")} 800w, ${url("assets/votre-image.webp")} 1600w`} sizes="(min-width: 960px) 50vw, 110px" alt="Tableau en verre imprimé avec le logo Zarkesh" loading="lazy" width="800" height="600" />
            <span><h2 id="perso-t">Votre image sur verre</h2><p>Photo, logo ou dessin, avec un aperçu immédiat.</p><span className="btn btn-primary" aria-hidden="true">Essayer avec mon image</span></span>
          </Link>
        </section>
      )}

      {vedettes.length > 0 && (
        <section className="container section" aria-labelledby="piec-t">
          <div className="section-head"><h2 id="piec-t" className="t-h2">Des pièces à vivre</h2><Link className="link" to="/pieces">Tout voir<Suite /></Link></div>
          <div className="rail bleed trois">
            {vedettes.map((r) => { const im = pieceImage(r); return <Link key={r.id} className="tile" to={`/pieces/${r.id}`}><img src={im.small || im.src} srcSet={im.srcset || undefined} sizes="(min-width: 960px) 30vw, 76vw" alt="" loading="lazy" width="800" height="600" style={{ objectPosition: r.lead ? focus(r.lead) : undefined }} /><span className="tile-text"><strong>{r.name}</strong></span></Link>; })}
          </div>
        </section>
      )}

      <section className="container section" aria-labelledby="cmd-t">
        <div className="section-head"><h2 id="cmd-t" className="t-h2">Comment commander</h2></div>
        <ol className="etapes">
          {[["Choisissez", "Le produit, le motif et la taille."], ["Envoyez", par ? `Votre panier part par ${par}.` : "Votre panier part en un message."], ["Nous confirmons", "Prix et mesures, avant d'imprimer."], ["Recevez", recep ? `${recep}.` : "Retrait ou livraison."]].map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}
        </ol>
      </section>
    </>
  );
}
