// Habillage : en-tête, barre d'onglets (application), menu, recherche, pied de page.
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { Icon, Logo, Sheet } from "./ui.jsx";
import { categories, products, product, category, motif, settings, cardImage, productUrl, data } from "../lib/data.js";
import { norm } from "../lib/ui.js";
import { useCart, useFavorites, useInstall } from "../hooks.js";

function useScrolled(limit) {
  const [s, set] = useState(false);
  useEffect(() => {
    const on = () => set(window.scrollY > limit());
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, [limit]);
  return s;
}

export default function Layout() {
  const loc = useLocation();
  const nav = useNavigate();
  const navType = useNavigationType();
  const home = loc.pathname === "/";
  const showroom = loc.pathname === "/showroom";
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [ios, setIos] = useState(false);
  const lines = useCart();
  const favs = useFavorites();
  const install = useInstall();
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const s = settings();
  const shop = s.shop?.name || "Zarkech";
  const overHero = !useScrolled(useCallback(() => window.innerHeight * 0.82, [])) && home;

  // nouvelle page : en haut ; retour arrière : le navigateur garde la position
  useLayoutEffect(() => { if (navType !== "POP") window.scrollTo(0, 0); setMenu(false); setSearch(false); }, [loc.pathname, navType]);

  const back = () => (window.history.state?.idx > 0 ? nav(-1) : nav(loc.pathname.startsWith("/produit") ? "/boutique" : "/"));
  const title = { "/boutique": "Boutique", "/panier": "Panier", "/favoris": "Favoris", "/personnaliser": "Votre image", "/showroom": "Showroom VR", "/contact": "Contact", "/savoir-faire": "Impression et entretien", "/mentions-legales": "Mentions légales" }[loc.pathname] || (loc.pathname.startsWith("/produit/") ? product(decodeURIComponent(loc.pathname.split("/")[2] || ""))?.name || "" : "");
  const doInstall = async () => { setMenu(false); if ((await install.prompt()) === "ios") setIos(true); };

  return (
    <div className={`app ${home ? "is-home" : "is-inner"} ${overHero ? "over-hero" : ""}`}>
      {data().preview && (
        <div className="preview-banner" role="status">Aperçu des modifications de l'administration, pas encore publiées. <button type="button" onClick={() => { sessionStorage.removeItem("zk-preview"); location.reload(); }}>Quitter l'aperçu</button></div>
      )}
      <header className="app-header">
        <div className="container bar">
          {!home && <button className="icon-btn header-back" type="button" onClick={back} aria-label="Retour"><Icon name="arrow-left" /></button>}
          <Link className="brand" to="/" aria-label={`${shop}, accueil`}><Logo /><span className="brand-name">{shop}</span></Link>
          {!home && <span className="header-title">{title}</span>}
          <nav className="nav-desktop" aria-label="Rayons">
            {categories().map((c) => <NavLink key={c.id} to={`/boutique?cat=${c.id}`} className={() => (loc.pathname === "/boutique" && new URLSearchParams(loc.search).get("cat") === c.id ? "active" : "")}>{c.short || c.name}</NavLink>)}
            <NavLink to="/personnaliser">Personnaliser</NavLink>
            <NavLink to="/showroom">Showroom VR</NavLink>
          </nav>
          <div className="header-actions">
            <button className="icon-btn" type="button" onClick={() => setSearch(true)} aria-label="Rechercher"><Icon name="search" /></button>
            <Link className="icon-btn only-desktop" to="/favoris" aria-label="Favoris"><Icon name="heart" />{favs.size > 0 && <span className="badge">{favs.size}</span>}</Link>
            <Link className="icon-btn only-desktop" to="/panier" aria-label="Panier"><Icon name="bag" />{count > 0 && <span className="badge">{count > 99 ? "99+" : count}</span>}</Link>
            <button className="icon-btn only-mobile" type="button" onClick={() => setMenu(true)} aria-label="Menu"><Icon name="menu" /></button>
          </div>
        </div>
      </header>

      <main id="main"><Outlet /></main>

      {!showroom && <Footer onInstall={install.can ? doInstall : null} />}

      <nav className="tabbar" aria-label="Navigation de l'application">
        {[["/", "home", "Accueil"], ["/boutique", "grid", "Boutique"], ["/showroom", "cube", "Showroom"], ["/favoris", "heart", "Favoris"], ["/panier", "bag", "Panier"]].map(([to, ic, label]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => (isActive || (to === "/boutique" && loc.pathname.startsWith("/produit")) ? "active" : "")}>
            <Icon name={ic} /><span>{label}</span>
            {to === "/panier" && count > 0 && <span className="badge">{count > 99 ? "99+" : count}</span>}
          </NavLink>
        ))}
      </nav>

      <Sheet open={menu} onClose={() => setMenu(false)} title="Menu">
        <ul className="menu-list">
          {categories().map((c) => <li key={c.id}><Link to={`/boutique?cat=${c.id}`}>{c.name}</Link></li>)}
          <li><Link to="/personnaliser"><Icon name="image" />Votre image sur verre</Link></li>
          <li><Link to="/savoir-faire"><Icon name="layers" />Impression et entretien</Link></li>
          <li><Link to="/contact"><Icon name="phone" />Contact</Link></li>
          {install.can && <li><button type="button" onClick={doInstall}><Icon name="download" />Installer l'application</button></li>}
          <li><Link to="/mentions-legales"><Icon name="info" />Mentions légales</Link></li>
        </ul>
      </Sheet>
      <SearchSheet open={search} onClose={() => setSearch(false)} />
      <Sheet open={ios} onClose={() => setIos(false)} title="Installer l'application">
        <ol className="stack" style={{ listStyle: "decimal", paddingLeft: 20 }}>
          <li>Dans Safari, touchez le bouton Partager <Icon name="share" /></li>
          <li>Choisissez « Sur l'écran d'accueil ».</li>
          <li>Touchez « Ajouter » : l'icône Zarkech apparaît avec vos applications.</li>
        </ol>
      </Sheet>
    </div>
  );
}

function SearchSheet({ open, onClose }) {
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const hits = useMemo(() => {
    const words = norm(q).trim().split(/\s+/).filter((w) => w.length > 1);
    if (!words.length) return [];
    return products().filter((p) => {
      const hay = norm([p.name, p.short, category(p.category)?.name, ...p.motifs.map((m) => motif(m)?.name)].join(" "));
      return words.every((w) => hay.includes(w));
    }).slice(0, 8).map((p) => {
      const m = p.motifs.find((id) => words.some((w) => norm(motif(id)?.name).includes(w))) || p.defaultMotif;
      return { p, m };
    });
  }, [q]);
  return (
    <Sheet open={open} onClose={onClose} title="Rechercher">
      <form className="search-field" role="search" onSubmit={(e) => { e.preventDefault(); nav(`/boutique?q=${encodeURIComponent(q)}`); }}>
        <Icon name="search" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Table, marbre, douche, zellige…" autoComplete="off" aria-label="Rechercher un produit ou un motif" />
      </form>
      <div className="search-results" aria-live="polite">
        {hits.map(({ p, m }) => (
          <Link key={p.id} to={productUrl(p, m)}><img src={cardImage(p, m).src} alt="" width="56" height="56" loading="lazy" /><span><strong>{p.name}</strong><br /><span className="t-small muted">{motif(m)?.name}</span></span></Link>
        ))}
        {q.trim().length > 1 && !hits.length && <p className="muted t-small">Aucun produit pour « {q} ». Essayez « table », « douche » ou un motif comme « marbre ».</p>}
      </div>
    </Sheet>
  );
}

function Footer({ onInstall }) {
  const s = settings();
  const c = s.contact || {};
  const wa = String(c.whatsapp || "").replace(/[^\d]/g, "");
  const contact = [
    wa && <li key="wa"><a href={`https://wa.me/${wa}`} rel="noopener">WhatsApp</a></li>,
    c.phone && <li key="ph"><a href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a></li>,
    c.email && <li key="em"><a href={`mailto:${c.email}`}>{c.email}</a></li>,
    s.shop?.address && <li key="ad">{s.shop.address}{s.shop.city ? `, ${s.shop.city}` : ""}</li>,
    c.instagram && <li key="ig"><a href={c.instagram} rel="noopener">Instagram</a></li>,
    c.facebook && <li key="fb"><a href={c.facebook} rel="noopener">Facebook</a></li>,
  ].filter(Boolean);
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <p className="footer-claim">Choisissez le motif.<br />Nous l'imprimons sur verre.</p>
          <Link className="btn btn-primary" to="/boutique">Voir la boutique</Link>
        </div>
        <div className="footer-grid">
          <div className="stack">
            <Link className="brand" to="/"><Logo /><span>{s.shop?.name || "Zarkech"}</span></Link>
            <p className="muted measure">Tables, parois de douche, portes, tableaux et échiquiers en verre imprimé.</p>
            {onInstall && <button className="btn btn-secondary btn-sm" type="button" onClick={onInstall}><Icon name="download" />Installer l'application</button>}
          </div>
          <div><h2>Boutique</h2><ul>{categories().map((cat) => <li key={cat.id}><Link to={`/boutique?cat=${cat.id}`}>{cat.name}</Link></li>)}</ul></div>
          <div><h2>Aide</h2><ul>
            <li><Link to="/personnaliser">Votre image sur verre</Link></li>
            <li><Link to="/savoir-faire">Impression et entretien</Link></li>
            <li><Link to="/savoir-faire#reception">Livraison et retrait</Link></li>
            <li><Link to="/contact">Contact</Link></li>
          </ul></div>
          <div><h2>Nous joindre</h2><ul>{contact.length ? contact : <li className="muted">Coordonnées bientôt en ligne.</li>}</ul></div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {s.shop?.name || "Zarkech"}</span>
          <span>Images des produits : rendus 3D</span>
          <Link to="/mentions-legales">Mentions légales</Link>
        </div>
      </div>
    </footer>
  );
}
