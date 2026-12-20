// Accueil : grandes photos en mosaïque ; sur la première, toucher un duo de motifs réimprime le verre.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard.jsx";
import Rail from "../components/Rail.jsx";
import Reprint from "../components/Reprint.jsx";
import { Icon, styleOf } from "../components/ui.jsx";
import { products, product, categories, category, motif, motifImage, swatchStyle, sceneImage, cardImage, productUrl, service, settings, url } from "../lib/data.js";
import { DUOS, duoImage, pieces, pieceImage, focus, motifOrder, motifScene, motifVif } from "../lib/pieces.js";
import { channels } from "../lib/order.js";
import { prefersReducedMotion } from "../hooks.js";

const Plaque = lazy(() => import("../hero/Plaque.jsx"));
const PLAQUE = ["zellige", "marbre-noir", "lagon", "sidi-bou", "sahara", "margoum", "jasmin"];
const Arrow = () => <Icon name="arrow-right" />;
const Go = () => <span className="round round-line" aria-hidden="true"><Icon name="arrow-right" /></span>;

/** Choix exclusif au clavier comme à la souris (flèches gauche et droite) */
const arrows = (list, value, pick) => (e) => {
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!d) return;
  e.preventDefault();
  const i = (list.indexOf(value) + d + list.length) % list.length;
  pick(list[i]);
  e.currentTarget.querySelectorAll('[role="radio"]')[i]?.focus();
};

function Lead() {
  const duos = useMemo(() => DUOS.filter((d) => d.every(motif)), []);
  const [i, setI] = useState(0), [busy, setBusy] = useState(false);
  const touched = useRef(false), im = duoImage(duos[i]), name = duos[i].map((m) => motif(m).name).join(" et ");
  // démonstration : deux changements, puis la photo attend le visiteur
  useEffect(() => {
    if (prefersReducedMotion() || duos.length < 2) return;
    let n = 0;
    const id = setInterval(() => { if (touched.current || n >= 2) return clearInterval(id); if (!document.hidden && scrollY < innerHeight * 0.6) { n++; setI((v) => (v + 1) % duos.length); } }, 4200);
    return () => clearInterval(id);
  }, [duos]);
  const pick = (d) => { touched.current = true; setI(duos.indexOf(d)); };
  return (
    <div className="lead">
      <Link className="lead-photo" to={pieces().some((r) => r.id === "salon") ? `/pieces/salon?motif=${duos[i].join("--")}` : "/boutique"}>
        <Reprint src={im.src} srcSet={im.srcset} sizes="(min-width: 960px) 50vw, 100vw" eager position="38% 45%" onState={setBusy} alt={`Salon : table basse en ${motif(duos[i][0]).name} et triptyque en ${motif(duos[i][1]).name}`} />
        <span className="etiquette">Rendu 3D</span>
      </Link>
      <div className="lead-panneau sur-encre">
        <h1>Le verre, imprimé en couleurs</h1>
        <p>Touchez un duo de motifs : la table et le triptyque se réimpriment.</p>
        <div className="lead-row">
          <div className="duos-wrap">
            <span className="duo-caption">{name}</span>
            <div className="duos" role="radiogroup" aria-label="Duo de motifs" onKeyDown={arrows(duos, duos[i], pick)}>
              {duos.map((d, k) => (
                <button key={d.join()} type="button" className="duo" role="radio" aria-checked={k === i} tabIndex={k === i ? 0 : -1} aria-label={d.map((m) => motif(m).name).join(" et ")} title={d.map((m) => motif(m).name).join(" et ")} onClick={() => pick(d)}>
                  <i style={{ backgroundImage: `url(${motifImage(motif(d[0]))})` }} /><i style={{ backgroundImage: `url(${motifImage(motif(d[1]))})` }} />
                </button>
              ))}
            </div>
          </div>
          <Link className="btn btn-light" to="/boutique">Voir les produits <Arrow /></Link>
        </div>
        <p className="visually-hidden" role="status">{busy ? "Impression en cours" : name}</p>
      </div>
    </div>
  );
}

function Tile({ className = "", to, p, m, title, sub, sizes }) {
  const im = p && sceneImage(p, m || p.defaultMotif);
  if (!im) return null;
  return (
    <Link className={`tile ${className}`} to={to}>
      <img src={im.small || im.src} srcSet={im.srcset || undefined} sizes={sizes} alt="" width="1600" height="1200" style={{ objectPosition: focus(p.id) }} />
      <span className="tile-text"><span><strong>{title}</strong>{sub && <span className="sous">{sub}</span>}</span><Arrow /></span>
    </Link>
  );
}
const counts = (p) => `${p.sizes.length} tailles, ${p.motifs.length} motifs`;

function Motifs() {
  const all = products(), list = motifOrder.filter((id) => id !== "brume").map((id) => ({ m: motif(id), s: motif(id) && motifScene(id, all), n: all.filter((p) => p.motifs.includes(id)).length })).filter((x) => x.m && x.s);
  return (
    <section className="container section" aria-labelledby="motifs-t">
      <Rail className="motifs-rail" label="Motifs" head={<h2 id="motifs-t" className="t-h2">Choisir par motif</h2>}>
        <Link className="lead-card" to="/motifs"><strong>Tous nos motifs, du marbre au zellige</strong><Go /></Link>
        {list.map(({ m, s, n }) => (
          <Link key={m.id} className="mini" to={`/boutique?motif=${m.id}`}>
            <span className="photo"><img src={s.image.small || s.image.src} alt="" loading="lazy" width="800" height="600" style={{ objectPosition: s.position }} /></span>
            <span className="bas"><strong>{m.name}</strong><span className="muted num">{n} produit{n > 1 ? "s" : ""}</span></span>
          </Link>
        ))}
      </Rail>
    </section>
  );
}

function Vitrine() {
  const tabs = [{ id: "", name: "Sélection" }, ...categories().map((c) => ({ id: c.id, name: c.short || c.name }))];
  const [tab, setTab] = useState(""), list = products().filter((p) => (tab ? p.category === tab : p.featured)), demo = product("table-basse-medina") || products()[0], im = demo && sceneImage(demo, demo.defaultMotif);
  return (
    <section className="container section" aria-labelledby="prod-t">
      <div className="section-head"><h2 id="prod-t" className="t-h2">Nos produits</h2><Link className="link" to={tab ? `/boutique?cat=${tab}` : "/boutique"}>Tout voir <Arrow /></Link></div>
      <div className="chip-row" role="tablist" aria-label="Rayons" style={{ marginBottom: 20 }} onKeyDown={arrows(tabs.map((t) => t.id), tab, setTab)}>
        {tabs.map((t) => <button key={t.id || "sel"} type="button" className="chip" role="tab" aria-selected={tab === t.id} aria-controls="prod-liste" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)}>{t.name}</button>)}
      </div>
      <div className="vitrine">
        <div id="prod-liste" role="tabpanel" style={{ minWidth: 0 }}>
          <Rail key={tab || "sel"} className="produits-rail" label="Produits">{list.map((p) => <ProductCard key={p.id} p={p} sizes="(min-width: 640px) 232px, 62vw" />)}</Rail>
        </div>
        {im && (
          <Link className="affiche" to={`${productUrl(demo)}?vue=3d`}>
            <span className="photo"><img src={im.small} alt="" loading="lazy" width="800" height="600" style={{ objectPosition: focus(demo.id) }} /></span>
            <span className="bas"><strong>Essayez chez vous, à taille réelle</strong><p>Avec la caméra du téléphone, la table, la porte ou la paroi s'affiche dans votre maison.</p><Go /></span>
          </Link>
        )}
      </div>
    </section>
  );
}

function Impression() {
  const list = PLAQUE.filter(motif);
  const [m, setM] = useState(list[0]), [status, setStatus] = useState({ motif: list[0], printing: false }), [near, setNear] = useState(false), [failed, setFailed] = useState(false), box = useRef(null);
  useEffect(() => { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "300px" }); io.observe(box.current); return () => io.disconnect(); }, []);
  const fallback = <div className="plaque-secours" style={{ backgroundImage: `url(${url(`assets/prints/${m}.webp`)})` }} aria-hidden="true" />;
  return (
    <section className="section" aria-labelledby="imp-t">
      <div className="coupe sur-encre">
        <div className="scene" ref={box}><div className="plaque">{failed ? fallback : near ? <Suspense fallback={fallback}><Plaque motif={m} onStatus={setStatus} onFail={() => setFailed(true)} /></Suspense> : fallback}</div></div>
        <div className="texte">
          <h2 id="imp-t" className="t-h1">Regardez-le s'imprimer</h2>
          <p>L'impression numérique couvre le verre : il devient coloré et opaque. Choisissez un motif, tournez la plaque du doigt.</p>
          <div className="swatches" role="radiogroup" aria-label="Motif imprimé sur la plaque" onKeyDown={arrows(list, m, setM)}>
            {list.map((id) => <button key={id} type="button" className="swatch" role="radio" aria-checked={id === m} tabIndex={id === m ? 0 : -1} aria-label={motif(id).name} style={styleOf(swatchStyle(motif(id)))} onClick={() => setM(id)} />)}
          </div>
          <p className="etat" role="status"><i className={status.printing ? "actif" : ""} />{status.printing ? `Impression : ${motif(status.motif)?.name}` : motif(m)?.name}</p>
          <Link className="btn btn-outline-light" to="/savoir-faire">Comment on imprime</Link>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const walk = product("paroi-walk-in"), hamm = product("table-hammamet"), door = product("porte-battante"), chess = product("jeu-echecs-medina") || product("echiquier-verre");
  const slide = product("porte-douche-coulissante"), barn = product("porte-coulissante-applique"), tri = product("triptyque"), cat = (id) => `/boutique?cat=${id}`;
  const rooms = pieces(), pick = (...ids) => ids.map((id) => rooms.find((r) => r.id === id)).filter(Boolean);
  const ch = channels(), how = [ch.whatsapp && "WhatsApp", ch.email && "e-mail"].filter(Boolean).join(" ou ") || "message";
  const P = service("pickup"), L = service("delivery"), C = service("customSize"), I = service("customImage");
  const blocs = [
    P && { t: `${P.label} : ${P.text.replace(/\.$/, "").toLowerCase()}`, s: "Vous venez chercher votre commande quand elle est prête.", to: "/savoir-faire#reception", c: "--sidi" },
    L && { t: L.label, s: L.text, to: "/savoir-faire#reception", c: "--margoum" },
    C && { t: C.label, s: `${C.text} Nos conseils pour bien mesurer.`, to: "/conseils", c: "--sahara" },
    I && { t: "Votre photo ou votre logo sur verre", s: "Ajoutez l'image et voyez l'aperçu tout de suite.", to: "/personnaliser", c: "--aqua", k: "var(--encre)" },
    { t: "Le showroom se visite en VR", s: "Tous les produits à taille réelle, sur écran ou avec un casque.", to: "/showroom", c: "--verre" },
  ].filter(Boolean).slice(0, 4);
  const recep = [P && P.label.toLowerCase(), L && L.label.toLowerCase()].filter(Boolean).join(" ou ");
  return (
    <>
      <nav className="container cats" aria-label="Rayons">
        {categories().map((c) => { const p = products().find((x) => x.category === c.id); return <Link key={c.id} className="cat" to={cat(c.id)}>{p && <img src={cardImage(p, motifVif(p)).thumb} alt="" width="38" height="38" />}{c.short || c.name}</Link>; })}
        {I && <Link className="cat" to="/personnaliser"><span className="rond"><Icon name="image" /></span>Votre image</Link>}
        <Link className="cat" to="/showroom"><span className="rond"><Icon name="vr" /></span>Showroom VR</Link>
        <Link className="cat" to="/conseils"><span className="rond"><Icon name="ruler" /></span>Bien mesurer</Link>
      </nav>

      <section className="container" aria-label="À la une">
        <div className="mosaic">
          <Lead />
          {hamm && <Tile className="m1" to={productUrl(hamm)} p={hamm} title="Table Hammamet" sub={counts(hamm)} sizes="(min-width: 960px) 32vw, 50vw" />}
          {walk && <Tile className="m2" to={cat("douche")} p={walk} title="Une douche en couleur, à l'abri des regards" sizes="(min-width: 960px) 32vw, 50vw" />}
          {door && <Tile className="m3" to={cat("portes")} p={door} title="Des portes qu'on remarque" sizes="(min-width: 960px) 32vw, 50vw" />}
          {chess && <Tile className="m4" to={productUrl(chess)} p={chess} title={chess.name} sub="Plateau imprimé, 32 pièces en verre" sizes="(min-width: 960px) 32vw, 50vw" />}
        </div>
      </section>

      <Motifs />

      <section className="container section" aria-labelledby="ray-t">
        <h2 id="ray-t" className="visually-hidden">Trois rayons à découvrir</h2>
        <div className="camps">
          {[[slide, "olivier", "douche", "La douche prend de la couleur", "--verre"], [barn, "sahara", "portes", "Battante ou coulissante", "--sahara"], [tri, "marbre-noir", "tableaux", "Paysage, portrait, carré ou triptyque", "--encre"]].filter(([p]) => p).map(([p, m, c, t, col]) => {
            const im = sceneImage(p, p.motifs.includes(m) ? m : p.defaultMotif);
            return (
              <Link key={c} className="camp" to={cat(c)} style={{ "--c": `var(${col})` }}>
                <span className="photo"><img src={im.small || im.src} srcSet={im.srcset || undefined} sizes="(min-width: 760px) 40vw, 75vw" alt="" loading="lazy" width="1600" height="1200" style={{ objectPosition: focus(p.id) }} /></span>
                <span className="panneau"><h3 className="t-h2">{t}</h3><p>{category(c)?.description}</p><Go /></span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="container section" aria-labelledby="serv-t">
        <h2 id="serv-t" className="t-h2" style={{ marginBottom: 20 }}>De l'atelier à chez vous</h2>
        <div className="blocs">{blocs.map((b) => <Link key={b.t} className="bloc" to={b.to} style={{ "--c": `var(${b.c})`, "--t": b.k }}><span><strong>{b.t}</strong><span style={{ display: "block", marginTop: 8 }}>{b.s}</span></span><Go /></Link>)}</div>
      </section>

      <Vitrine />

      <section className="container section" aria-labelledby="piec-t">
        <div className="section-head"><h2 id="piec-t" className="t-h2">Des pièces à vivre</h2><Link className="link" to="/pieces">Toutes les pièces <Arrow /></Link></div>
        <div className="edito">
          {pick("chambre", "bureau", "coin-jeu").map((r, i) => {
            const im = pieceImage(r);
            return <Link key={r.id} className={`tile ${i ? "" : "grand"}`} to={`/pieces/${r.id}`}><img src={im.small} srcSet={im.srcset || undefined} sizes="(min-width: 960px) 50vw, 75vw" alt="" loading="lazy" width="1600" height="1200" style={{ objectPosition: r.lead ? focus(r.lead) : undefined }} /><span className="tile-text"><strong>{r.title}</strong><Arrow /></span></Link>;
          })}
        </div>
      </section>

      <Impression />

      {I && (
        <section className="container section" aria-labelledby="perso-t">
          <div className="coupe claire">
            <div className="scene"><img src={url("assets/votre-image.webp")} alt="Tableau en verre carré imprimé avec le logo Zarkech" loading="lazy" width="1600" height="1200" /><span className="etiquette">Rendu 3D</span></div>
            <div className="texte">
              <h2 id="perso-t" className="t-h1">Votre image sur verre</h2>
              <p>Une photo de famille, le logo de votre café, un dessin : ajoutez le fichier et voyez-le aussitôt sur le produit de votre choix.</p>
              <Link className="btn btn-ink" to="/personnaliser">Essayer avec mon image</Link>
            </div>
          </div>
        </section>
      )}

      <section className="container section" aria-labelledby="cmd-t">
        <h2 id="cmd-t" className="t-h2" style={{ marginBottom: 28 }}>Comment commander</h2>
        <ol className="etapes">
          {[["Choisissez", "Le produit, le motif et la taille. Vérifiez en 3D, puis chez vous avec la caméra."], ["Envoyez", `Le panier prépare un récapitulatif complet, envoyé par ${how}.`], ["Nous confirmons", settings().ordering?.note || "Nous vous recontactons pour confirmer la commande."], ["Recevez", recep ? `Au choix : ${recep}.` : "Retrait ou livraison, à convenir ensemble."]].map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}
        </ol>
      </section>
    </>
  );
}
