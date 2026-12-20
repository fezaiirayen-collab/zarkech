// Accueil : le verre s'imprime sous vos yeux, puis la collection s'ouvre.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
const HeroGlass = lazy(() => import("../hero/HeroGlass.jsx"));
import ProductCard, { styleOf } from "../components/ProductCard.jsx";
import { Icon, Reveal } from "../components/ui.jsx";
import { products, product, categories, motif, swatchStyle, sceneImage, cardImage, imagesFor, productUrl, service, settings, url, data } from "../lib/data.js";
import { channels } from "../lib/order.js";
import { useTitle, prefersReducedMotion } from "../hooks.js";

const HERO_MOTIFS = ["zellige", "marbre-noir", "lagon", "sidi-bou", "sahara", "margoum", "jasmin", "marbre-vert"];

function Hero() {
  const list = HERO_MOTIFS.map(motif).filter(Boolean);
  const [m, setM] = useState(list[0]?.id);
  const [status, setStatus] = useState({ motif: list[0]?.id, printing: true });
  const [failed, setFailed] = useState(false);
  const touched = useRef(false);

  // tant que personne ne choisit, un nouveau motif s'imprime toutes les quelques secondes
  useEffect(() => {
    if (prefersReducedMotion() || failed) return;
    const id = setInterval(() => {
      if (touched.current || document.hidden) return;
      setM((cur) => list[(list.findIndex((x) => x.id === cur) + 1) % list.length].id);
    }, 5200);
    return () => clearInterval(id);
  }, [failed]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (id) => { touched.current = true; setM(id); };
  const keys = (e) => {
    if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
    e.preventDefault();
    const i = list.findIndex((x) => x.id === m);
    const next = list[(i + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length];
    pick(next.id);
    e.currentTarget.querySelector(`[data-m="${next.id}"]`)?.focus();
  };
  const name = motif(status.motif)?.name || "";

  return (
    <section className="hero3d" aria-labelledby="hero-title">
      {failed
        ? <div className="hero3d-canvas hero3d-fallback" style={{ backgroundImage: `url(${url(`assets/prints/${m}.webp`)})` }} aria-hidden="true" />
        : <Suspense fallback={<div className="hero3d-canvas" aria-hidden="true" />}><HeroGlass motif={m} onStatus={setStatus} onFail={() => setFailed(true)} /></Suspense>}
      <div className="container hero3d-inner">
        <div className="hero3d-copy">
          <h1 id="hero-title" className="hero3d-title">Le verre,<br />imprimé<br />en couleurs.</h1>
          <p className="hero3d-lead">Tables, parois de douche, portes, tableaux et échiquiers. L'impression numérique rend le verre coloré et opaque : choisissez un motif et regardez-le s'imprimer.</p>
          <div className="hero3d-actions">
            <Link className="btn btn-primary btn-lg" to="/boutique">Voir la boutique <Icon name="arrow-right" /></Link>
            <Link className="btn btn-outline-light btn-lg" to="/showroom"><Icon name="vr" />Showroom VR</Link>
          </div>
        </div>
        <div className="hero3d-picker">
          <p className="hero3d-status" aria-live="polite"><span className={`dot ${status.printing ? "busy" : ""}`} />{status.printing ? `Impression · ${name}` : `${name} · imprimé sur verre`}</p>
          <div className="swatches on-dark" role="radiogroup" aria-label="Choisir le motif imprimé sur la plaque" onKeyDown={keys}>
            {list.map((x) => (
              <button key={x.id} data-m={x.id} type="button" className="swatch" role="radio" aria-checked={x.id === m} tabIndex={x.id === m ? 0 : -1} aria-label={x.name} style={styleOf(swatchStyle(x))} onClick={() => pick(x.id)} />
            ))}
          </div>
        </div>
      </div>
      <a className="hero3d-scroll" href="#collection" aria-label="Découvrir la collection"><Icon name="chevron-down" /></a>
    </section>
  );
}

function MotifRibbon() {
  const list = data().catalogue.motifs.filter((m) => !m.id.startsWith("echecs-"));
  const row = list.map((m) => (
    <Link key={m.id} className="ribbon-item" to={`/boutique?q=${encodeURIComponent(m.name)}`} tabIndex={-1}>
      <span className="swatch" style={styleOf(swatchStyle(m))} />{m.name}
    </Link>
  ));
  return (
    <section className="ribbon" aria-label="Nos motifs imprimés">
      <div className="ribbon-track">{row}<span aria-hidden="true" className="ribbon-copy">{row}</span></div>
    </section>
  );
}

function Categories() {
  return (
    <Reveal as="section" className="container section" id="collection" aria-labelledby="cats-title">
      <div className="section-head">
        <div>
          <h2 id="cats-title" className="t-heading">Cinq familles, une même idée</h2>
          <p className="muted">Toutes nos pièces sont en verre imprimé en couleurs.</p>
        </div>
        <Link className="link-arrow only-desktop" to="/boutique">Toute la boutique <Icon name="arrow-right" /></Link>
      </div>
      <div className="bento">
        {categories().map((c, i) => {
          const list = products().filter((p) => p.category === c.id);
          const lead = list.find((p) => p.featured) || list[0];
          const s = lead && sceneImage(lead, lead.defaultMotif);
          return (
            <Link key={c.id} className={`media-card bento-${i}`} to={`/boutique?cat=${c.id}`}>
              {s && <img src={s.small || s.src} srcSet={s.srcset} sizes="(min-width: 960px) 50vw, 100vw" alt="" loading="lazy" width="1600" height="1000" />}
              <span className="media-text"><span className="bento-count">{list.length} pièce{list.length > 1 ? "s" : ""}</span><h3>{c.name}</h3></span>
              <span className="bento-go" aria-hidden="true"><Icon name="arrow-right" /></span>
            </Link>
          );
        })}
      </div>
    </Reveal>
  );
}

function SeeBefore() {
  const p = product("paroi-walk-in") || products()[0];
  const imgs = imagesFor(p, p.defaultMotif).list;
  const pick = (k) => imgs.find((i) => i.kind === k) || imgs[0];
  const steps = [
    { k: "studio", icon: "image", t: "Les photos", d: "Vue d'ensemble, motif à plat, détail du verre et mise en situation : quatre images par motif." },
    { k: "detail", icon: "rotate", t: "La 3D à 360°", d: "Tournez la pièce, approchez-vous des fixations et du chant du verre." },
    { k: "scene", icon: "ar", t: "Chez vous, à taille réelle", d: "Avec la caméra du téléphone, la paroi ou la table se pose dans votre pièce, dans la taille choisie." },
    { k: "face", icon: "vr", t: "En visite VR", d: "Entrez dans une pièce aménagée autour du produit, ou dans notre showroom virtuel." },
  ];
  const [active, setActive] = useState(0);
  const refs = useRef([]);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.i)); }), { rootMargin: "-45% 0px -45% 0px" });
    refs.current.forEach((r) => r && io.observe(r));
    return () => io.disconnect();
  }, []);
  return (
    <section className="container section story" aria-labelledby="story-title">
      <div className="story-media">
        {steps.map((s, i) => { const im = pick(s.k); return im && <img key={s.k} className={i === active ? "on" : ""} src={im.small || im.src} srcSet={im.srcset} sizes="(min-width: 960px) 50vw, 100vw" alt={i === active ? `${p.name} : ${s.t.toLowerCase()}` : ""} loading="lazy" />; })}
        <span className="render-note">Rendu 3D</span>
        <Link className="story-cta btn btn-primary" to={productUrl(p) + (productUrl(p).includes("?") ? "&" : "?") + "vue=3d"}>Essayer sur la {p.name.toLowerCase()}</Link>
      </div>
      <div className="story-steps">
        <h2 id="story-title" className="t-heading">Voyez la pièce avant de la commander</h2>
        {steps.map((s, i) => (
          <div key={s.k} className={`story-step ${i === active ? "on" : ""}`} data-i={i} ref={(r) => (refs.current[i] = r)}>
            <span className="round"><Icon name={s.icon} /></span>
            <div><h3>{s.t}</h3><p>{s.d}</p></div>
            {pick(s.k) && <img className="story-inline" src={pick(s.k).small || pick(s.k).src} alt="" loading="lazy" />}
          </div>
        ))}
      </div>
    </section>
  );
}

function OneMotif() {
  const pickBest = useMemo(() => {
    const counts = new Map();
    for (const p of products()) for (const m of p.motifs) if (!m.startsWith("echecs")) counts.set(m, (counts.get(m) || 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  }, []);
  if (!pickBest || pickBest[1] < 3) return null;
  const m = motif(pickBest[0]);
  const list = products().filter((p) => p.motifs.includes(m.id)).slice(0, 6);
  return (
    <Reveal as="section" className="section rail-section" aria-labelledby="one-title">
      <div className="container section-head">
        <div>
          <h2 id="one-title" className="t-heading">{m.name}, d'une pièce à l'autre</h2>
          <p className="muted measure">Le même motif imprimé sur une table, une paroi, une porte ou un tableau. Chaque pièce reçoit son tirage, à sa taille.</p>
        </div>
      </div>
      <div className="rail">
        {list.map((p) => { const img = cardImage(p, m.id); return (
          <Link key={p.id} className="rail-card" to={productUrl(p, m.id)}>
            <img src={img.src} srcSet={img.srcset} sizes="(min-width: 960px) 26vw, 72vw" alt={`${p.name} en ${m.name}`} loading="lazy" width="600" height="600" />
            <span>{p.name}</span>
          </Link>
        ); })}
      </div>
    </Reveal>
  );
}

export default function Home() {
  useTitle("");
  const featured = products().filter((p) => p.featured).slice(0, 8);
  const tri = product("triptyque") || product("tableau-paysage");
  const triImg = tri && sceneImage(tri, tri.defaultMotif);
  const end = product("table-hammamet") || products()[1];
  const endImg = end && sceneImage(end, end.defaultMotif);
  const ch = channels();
  const how = [ch.whatsapp && "WhatsApp", ch.email && "e-mail"].filter(Boolean).join(" ou ") || "message";
  const reception = [service("pickup") && `${service("pickup").label.toLowerCase()} (${service("pickup").text.replace(/\.$/, "").toLowerCase()})`, service("delivery") && service("delivery").label.toLowerCase()].filter(Boolean).join(" ou ");
  const steps = [
    ["Choisissez", "Le produit, le motif ou votre image, et la taille. Vérifiez le rendu en 3D et chez vous."],
    ["Envoyez", `Le panier prépare le récapitulatif complet, envoyé par ${how}.`],
    ["Nous confirmons", settings().ordering?.note || "Nous vous recontactons pour confirmer la commande."],
    ["Recevez", reception ? `Au choix : ${reception}.` : "Retrait ou livraison, à convenir ensemble."],
  ];
  return (
    <>
      <Hero />
      <MotifRibbon />
      <Categories />
      <SeeBefore />
      <OneMotif />
      <Reveal as="section" className="container section" aria-labelledby="sel-title">
        <div className="section-head">
          <div><h2 id="sel-title" className="t-heading">Sélection</h2><p className="muted">Touchez les pastilles : l'image prend le motif.</p></div>
          <Link className="link-arrow only-desktop" to="/boutique">Tout voir <Icon name="arrow-right" /></Link>
        </div>
        <div className="grid-products">{featured.map((p, i) => <ProductCard key={p.id} p={p} eager={i < 2} />)}</div>
      </Reveal>
      {service("customImage") && (
        <Reveal as="section" className="container section" aria-labelledby="perso-title">
          <div className="close-band">
            <div className="cta-card pink-card">
              <div className="stack"><h2 id="perso-title" className="t-heading">Votre image sur verre</h2><p>Une photo, un logo, un dessin : nous l'imprimons sur la pièce de votre choix. Ajoutez votre image et voyez l'aperçu tout de suite.</p></div>
              <Link className="cta-action" to="/personnaliser">Essayer avec mon image <span className="round"><Icon name="arrow-right" /></span></Link>
            </div>
            <Link className="media-card" to="/personnaliser">
              {triImg && <img src={triImg.small || triImg.src} srcSet={triImg.srcset} sizes="(min-width: 960px) 64vw, 100vw" alt={`${tri.name} dans un salon`} loading="lazy" width="1600" height="1000" />}
              <span className="render-note">Rendu 3D</span>
            </Link>
          </div>
        </Reveal>
      )}
      <Reveal as="section" className="section" aria-labelledby="show-title">
        <Link className="showroom-band" to="/showroom">
          <img src={url("assets/showroom.webp")} alt="" loading="lazy" width="1600" height="800" />
          <span className="container showroom-band-text">
            <h2 id="show-title" className="t-display">Le showroom en VR</h2>
            <p>Promenez-vous parmi toutes nos pièces, à taille réelle. Avec un casque VR, vous y entrez pour de bon.</p>
            <span className="btn btn-primary">Entrer dans le showroom <Icon name="arrow-right" /></span>
          </span>
        </Link>
      </Reveal>
      <Reveal as="section" className="container section" aria-labelledby="steps-title">
        <div className="section-head"><h2 id="steps-title" className="t-heading">Comment commander</h2></div>
        <ol className="steps">{steps.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
      </Reveal>
      <Reveal as="section" className="container section" aria-labelledby="end-title">
        <div className="close-band">
          <div className="cta-card">
            <h2 id="end-title" className="t-heading">Trouvez votre pièce</h2>
            <Link className="cta-action" to="/boutique">Voir la boutique <span className="round"><Icon name="arrow-right" /></span></Link>
          </div>
          <Link className="media-card" to={end ? productUrl(end) : "/boutique"}>
            {endImg && <img src={endImg.small || endImg.src} srcSet={endImg.srcset} sizes="(min-width: 960px) 64vw, 100vw" alt={`${end.name} dans une salle à manger`} loading="lazy" width="1600" height="1000" />}
            <span className="render-note">Rendu 3D</span>
          </Link>
        </div>
      </Reveal>
    </>
  );
}
