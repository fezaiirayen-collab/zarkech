// Habillage : bandeau, en-tête, menu des produits, recherche, onglets de l'application, pied de page.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { Icon, Logo, Sheet, styleOf } from "./ui.jsx";
import { categories, products, product, category, motif, settings, service, cardImage, sceneImage, productUrl, swatchStyle, data, url } from "../lib/data.js";
import { motifVif } from "../lib/pieces.js";
import { toggleFavorite } from "../lib/store.js";
import { norm, toast } from "../lib/ui.js";
import { useCart, useFavorites, useInstall } from "../hooks.js";

const TITLES = { "/boutique": "Produits", "/panier": "Panier", "/favoris": "Favoris", "/personnaliser": "Votre image", "/showroom": "Showroom", "/contact": "Contact", "/savoir-faire": "Impression et entretien", "/conseils": "Conseils", "/motifs": "Motifs", "/pieces": "Pièces", "/mentions-legales": "Mentions légales", "/conditions-de-vente": "Conditions de vente" };
const leadOf = (c) => products().find((p) => p.category === c.id && p.featured) || products().find((p) => p.category === c.id);

export default function Layout() {
  const loc = useLocation(), nav = useNavigate(), navType = useNavigationType();
  const path = loc.pathname.replace(/(.)\/$/, "$1");
  const home = path === "/", showroom = path === "/showroom";
  const current = path.startsWith("/produit/") ? product(decodeURIComponent(path.split("/")[2] || "")) : null;
  const [menu, setMenu] = useState(false), [search, setSearch] = useState(false), [mega, setMega] = useState(false), [ios, setIos] = useState(false);
  const count = useCart().reduce((n, l) => n + l.qty, 0), favs = useFavorites(), install = useInstall();
  const shop = settings().shop?.name || "Zarkech";
  const top = useRef(null);
  // accueil sur téléphone : la grande recherche défile, une loupe la remplace dans l'en-tête
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const on = () => setScrolled(scrollY > 70); on(); addEventListener("scroll", on, { passive: true }); return () => removeEventListener("scroll", on); }, []);

  // nouvelle page : en haut ; retour arrière : le navigateur garde la position
  useLayoutEffect(() => {
    if (navType !== "POP" && !loc.hash) window.scrollTo(0, 0);
    setMenu(false); setSearch(false); setMega(false);
  }, [loc.pathname, loc.search, navType]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (loc.hash) document.getElementById(loc.hash.slice(1))?.scrollIntoView(); }, [loc.pathname, loc.hash]);
  // le menu des produits se ferme au clic à côté et avec Échap
  useEffect(() => {
    if (!mega) return;
    const out = (e) => { if (!top.current?.contains(e.target)) setMega(false); }, key = (e) => { if (e.key === "Escape") setMega(false); };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", key); };
  }, [mega]);

  const closeMenu = useCallback(() => setMenu(false), []), closeSearch = useCallback(() => setSearch(false), []), closeIos = useCallback(() => setIos(false), []);
  const back = () => (window.history.state?.idx > 0 ? nav(-1) : nav(path.startsWith("/produit") ? "/boutique" : path.startsWith("/pieces/") ? "/pieces" : "/"));
  const doInstall = async () => { setMenu(false); if ((await install.prompt()) === "ios") setIos(true); };
  const share = () => {
    const d = { title: current.name, text: `${current.name} : ${current.short}`, url: location.href };
    if (navigator.share) navigator.share(d).catch(() => {}); else navigator.clipboard?.writeText(location.href).then(() => toast("Lien copié"));
  };
  const title = TITLES[path] || current?.name || (path.startsWith("/pieces/") ? "Pièces" : "");
  const perks = [service("pickup") && ["store", `${service("pickup").label} gratuit`.replace("gratuit", /gratuit/i.test(service("pickup").text) ? "gratuit" : "").trim()], service("delivery") && ["truck", service("delivery").label], service("customSize") && ["ruler", service("customSize").label]].filter(Boolean);

  return (
    <div className={`app ${home ? "home" : "inner"}`}>
      <a className="visually-hidden" href="#main">Aller au contenu</a>
      {data().preview && (
        <div className="apercu" role="status">Aperçu des modifications, pas encore publiées <button type="button" onClick={() => { sessionStorage.removeItem("zk-preview"); location.reload(); }}>Quitter l'aperçu</button></div>
      )}
      <div className="util sur-encre">
        <div className="container">
          {perks.map(([ic, t]) => <span key={t}><Icon name={ic} />{t}</span>)}
          <div className="fin"><Link to="/conseils">Conseils</Link><Link to="/contact">Contact</Link></div>
        </div>
      </div>
      <header className="top" ref={top}>
        <div className="container top-in">
          {!home && <button className="icon-btn back" type="button" onClick={back} aria-label="Retour"><Icon name="arrow-left" /></button>}
          <Link className="logo" to="/" aria-label={`${shop}, accueil`}><Logo /></Link>
          <span className="top-title">{!home && title}</span>
          <nav className="nav" aria-label="Navigation principale">
            <button type="button" aria-expanded={mega} aria-controls="mega" className={path === "/boutique" || current ? "active" : ""} onClick={() => setMega((v) => !v)}>Produits <Icon name="chevron-down" /></button>
            <NavLink to="/pieces">Pièces</NavLink>
            <NavLink to="/motifs">Motifs</NavLink>
            {service("customImage") && <NavLink to="/personnaliser">Votre image</NavLink>}
            <NavLink to="/showroom">Showroom VR</NavLink>
          </nav>
          <DesktopSearch key={path} />
          <div className="top-actions">
            {current ? (
              <>
                <button className="icon-btn mobile-only" type="button" onClick={share} aria-label="Partager"><Icon name="share" /></button>
                <button className="icon-btn mobile-only coeur" type="button" aria-pressed={favs.has(current.id)} aria-label={favs.has(current.id) ? "Retirer des favoris" : "Ajouter aux favoris"} onClick={() => toast(toggleFavorite(current.id) ? "Ajouté aux favoris" : "Retiré des favoris")}><Icon name="heart" /></button>
              </>
            ) : (
              <>
                {(!home || scrolled) && <button className="icon-btn mobile-only" type="button" onClick={() => setSearch(true)} aria-label="Rechercher"><Icon name="search" /></button>}
                <button className="icon-btn mobile-only" type="button" onClick={() => setMenu(true)} aria-label="Menu"><Icon name="menu" /></button>
              </>
            )}
            <Link className="icon-btn desktop-only" to="/favoris" aria-label={`Favoris${favs.size ? `, ${favs.size}` : ""}`}><Icon name="heart" />{favs.size > 0 && <span className="badge">{favs.size}</span>}</Link>
            <Link className="icon-btn desktop-only" to="/panier" aria-label={`Panier${count ? `, ${count}` : ""}`}><Icon name="bag" />{count > 0 && <span className="badge">{count > 99 ? "99+" : count}</span>}</Link>
          </div>
        </div>
        {mega && <Mega />}
      </header>
      {home && <div className="container accueil-recherche"><button className="search-field search-pill" type="button" onClick={() => setSearch(true)}><Icon name="search" />Que cherchez-vous ?</button></div>}

      <main id="main" tabIndex={-1} style={{ outline: "none" }}><Outlet /></main>

      {!showroom && <Footer onInstall={install.can ? doInstall : null} />}

      <nav className="tabbar" aria-label="Navigation de l'application">
        {[["/", "home", "Accueil"], ["/boutique", "grid", "Produits"], ["/showroom", "cube", "Showroom"], ["/favoris", "heart", "Favoris"], ["/panier", "bag", "Panier"]].map(([to, ic, label]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => (isActive || (to === "/boutique" && current) ? "active" : "")}>
            <Icon name={ic} /><span>{label}</span>
            {to === "/panier" && count > 0 && <span className="badge">{count > 99 ? "99+" : count}</span>}
          </NavLink>
        ))}
      </nav>

      <Sheet open={menu} onClose={closeMenu} title="Menu">
        <ul className="menu-list">
          {categories().map((c) => { const p = leadOf(c); return <li key={c.id}><Link to={`/boutique?cat=${c.id}`}>{p && <img src={cardImage(p, motifVif(p)).thumb} alt="" width="44" height="44" loading="lazy" />}{c.name}<Icon name="chevron-right" /></Link></li>; })}
          <li><Link to="/pieces"><Icon name="home" />Pièces aménagées<Icon name="chevron-right" /></Link></li>
          <li><Link to="/motifs"><Icon name="palette" />Tous les motifs<Icon name="chevron-right" /></Link></li>
          {service("customImage") && <li><Link to="/personnaliser"><Icon name="image" />Votre image sur verre<Icon name="chevron-right" /></Link></li>}
          <li><Link to="/conseils"><Icon name="ruler" />Bien mesurer<Icon name="chevron-right" /></Link></li>
          <li><Link to="/savoir-faire"><Icon name="layers" />Impression et entretien<Icon name="chevron-right" /></Link></li>
          <li><Link to="/contact"><Icon name="phone" />Contact<Icon name="chevron-right" /></Link></li>
          {install.can && <li><button type="button" onClick={doInstall}><Icon name="download" />Installer l'application</button></li>}
        </ul>
      </Sheet>
      <SearchSheet open={search} onClose={closeSearch} />
      <Sheet open={ios} onClose={closeIos} title="Installer l'application">
        <ol className="stack" style={{ listStyle: "decimal", paddingLeft: 20 }}>
          <li>Dans Safari, touchez le bouton Partager.</li>
          <li>Choisissez « Sur l'écran d'accueil ».</li>
          <li>Touchez « Ajouter » : l'icône Zarkech apparaît avec vos applications.</li>
        </ol>
      </Sheet>
    </div>
  );
}

function Mega() {
  return (
    <div className="mega desktop-only" id="mega">
      <div className="container mega-in">
        {categories().map((c) => {
          const list = products().filter((p) => p.category === c.id), p = leadOf(c), im = p && sceneImage(p, p.defaultMotif);
          return (
            <div className="mega-col" key={c.id}>
              <Link to={`/boutique?cat=${c.id}`}>{im && <img src={im.small || im.src} alt="" width="800" height="600" />}{c.name}</Link>
              <ul>{list.map((x) => <li key={x.id}><Link to={productUrl(x)}>{x.name}</Link></li>)}</ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Produits et motifs qui répondent à une recherche */
function useHits(q) {
  return useMemo(() => {
    const words = norm(q).trim().split(/\s+/).filter((w) => w.length > 1);
    if (!words.length) return null;
    return products().filter((p) => {
      const hay = norm([p.name, p.short, category(p.category)?.name, ...p.motifs.map((m) => motif(m)?.name)].join(" "));
      return words.every((w) => hay.includes(w));
    }).slice(0, 7).map((p) => ({ p, m: p.motifs.find((id) => words.some((w) => norm(motif(id)?.name).includes(w))) || p.defaultMotif }));
  }, [q]);
}
function Hits({ q, hits, onPick }) {
  const pop = ["zellige", "marbre-noir", "lagon", "sidi-bou", "sahara", "jasmin"].map(motif).filter(Boolean);
  if (!hits) return (
    <>
      <p className="sugg-title">Motifs</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{pop.map((m) => <Link key={m.id} className="cat" to={`/boutique?motif=${m.id}`} onClick={onPick}><span className="rond" style={styleOf(`${swatchStyle(m)};background-size:cover`)} />{m.name}</Link>)}</div>
      <p className="sugg-title" style={{ marginTop: 20 }}>Rayons</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{categories().map((c) => <Link key={c.id} className="chip" to={`/boutique?cat=${c.id}`} onClick={onPick}>{c.short || c.name}</Link>)}</div>
    </>
  );
  if (!hits.length) return <p className="muted t-small" role="status">Aucun produit pour « {q} ». Essayez « table », « douche » ou un motif comme « marbre ».</p>;
  return (
    <div className="hits" role="status">
      {hits.map(({ p, m }) => <Link key={p.id} to={productUrl(p, m)} onClick={onPick}><img src={cardImage(p, m).thumb} alt="" width="56" height="56" loading="lazy" /><span><strong>{p.name}</strong><br /><span className="t-small muted">{motif(m)?.name}</span></span></Link>)}
    </div>
  );
}
function DesktopSearch() {
  const [q, setQ] = useState(""), [open, setOpen] = useState(false), box = useRef(null), inp = useRef(null), nav = useNavigate(), hits = useHits(q);
  return (
    <div className="search" ref={box} onBlur={(e) => { if (!box.current.contains(e.relatedTarget)) setOpen(false); }} onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); e.target.blur?.(); } }}>
      <form className="search-field" role="search" onSubmit={(e) => { e.preventDefault(); setOpen(false); nav(`/boutique${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`); }}>
        <Icon name="search" />
        <input ref={inp} type="search" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Que cherchez-vous ?" autoComplete="off" aria-label="Rechercher un produit ou un motif" />
        {q && <button className="search-clear" type="button" aria-label="Effacer la recherche" onClick={() => { setQ(""); inp.current?.focus(); }}><Icon name="close" /></button>}
      </form>
      {open && <div className="search-panel" tabIndex={-1}><Hits q={q} hits={hits} onPick={() => setOpen(false)} /></div>}
    </div>
  );
}
function SearchSheet({ open, onClose }) {
  const [q, setQ] = useState(""), inp = useRef(null), nav = useNavigate(), hits = useHits(q);
  return (
    <Sheet open={open} onClose={onClose} title="Rechercher">
      <form className="search-field" role="search" style={{ marginBottom: 20 }} onSubmit={(e) => { e.preventDefault(); nav(`/boutique?q=${encodeURIComponent(q)}`); }}>
        <Icon name="search" />
        <input ref={inp} data-focus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Table, marbre, douche, zellige…" autoComplete="off" aria-label="Rechercher un produit ou un motif" />
        {q && <button className="search-clear" type="button" aria-label="Effacer la recherche" onClick={() => { setQ(""); inp.current?.focus(); }}><Icon name="close" /></button>}
      </form>
      <Hits q={q} hits={hits} onPick={onClose} />
    </Sheet>
  );
}

function Footer({ onInstall }) {
  const s = settings(), c = s.contact || {}, wa = String(c.whatsapp || "").replace(/[^\d]/g, "");
  const contact = [
    wa && <li key="wa"><a href={`https://wa.me/${wa}`} rel="noopener">WhatsApp</a></li>,
    c.phone && <li key="ph"><a href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a></li>,
    c.email && <li key="em"><a href={`mailto:${c.email}`}>{c.email}</a></li>,
    s.shop?.address && <li key="ad">{s.shop.address}{s.shop.city ? `, ${s.shop.city}` : ""}</li>,
    s.shop?.hours && <li key="ho">{s.shop.hours}</li>,
    c.instagram && <li key="ig"><a href={c.instagram} rel="noopener">Instagram</a></li>,
    c.facebook && <li key="fb"><a href={c.facebook} rel="noopener">Facebook</a></li>,
  ].filter(Boolean);
  return (
    <footer className="pied sur-encre">
      <div className="container pied-in">
        <div className="marque">
          <Link to="/" aria-label={`${s.shop?.name || "Zarkech"}, accueil`}><img src={url("assets/logo/logo-clair.svg")} alt="Zarkech Glass Innovation" width="644" height="596" loading="lazy" /></Link>
          <p>Tables, parois de douche, portes, tableaux et échiquiers en verre imprimé en couleurs.</p>
          {onInstall && <button className="btn btn-outline-light btn-sm" type="button" onClick={onInstall}><Icon name="download" />Installer l'application</button>}
        </div>
        <div className="colonnes">
          <div><h2>Produits</h2><ul>{categories().map((cat) => <li key={cat.id}><Link to={`/boutique?cat=${cat.id}`}>{cat.name}</Link></li>)}</ul></div>
          <div><h2>Inspiration</h2><ul><li><Link to="/pieces">Pièces aménagées</Link></li><li><Link to="/motifs">Tous les motifs</Link></li>{service("customImage") && <li><Link to="/personnaliser">Votre image sur verre</Link></li>}<li><Link to="/showroom">Showroom VR</Link></li></ul></div>
          <div><h2>Aide</h2><ul><li><Link to="/conseils">Bien mesurer</Link></li><li><Link to="/savoir-faire">Impression et entretien</Link></li><li><Link to="/savoir-faire#reception">Livraison et retrait</Link></li><li><Link to="/contact">Contact</Link></li></ul></div>
          <div><h2>Nous joindre</h2><ul>{contact.length ? contact : <li>Coordonnées bientôt en ligne</li>}</ul></div>
        </div>
      </div>
      <div className="container fin">
        <span>© {new Date().getFullYear()} {s.shop?.name || "Zarkech"}</span>
        <span>Images des produits : rendus 3D</span>
        <span style={{ display: "flex", gap: 20 }}>{s.legal?.terms && <Link to="/conditions-de-vente">Conditions de vente</Link>}<Link to="/mentions-legales">Mentions légales</Link></span>
      </div>
    </footer>
  );
}
