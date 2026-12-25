// Habillage : en-tête, menu des produits, recherche, onglets de l'application, pied de page.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { Icon, Logo, Sheet, styleOf } from "./ui.jsx";
import { categories, products, product, category, motif, imageUnique, sizeOf, settings, service, cardImage, productUrl, swatchStyle, data, url } from "../lib/data.js";
import { vitrine } from "../lib/pieces.js";
import { toggleFavorite } from "../lib/store.js";
import { norm, toast } from "../lib/ui.js";
import { useCart, useCompte, useFavorites, useInstall } from "../hooks.js";

const TITLES = { "/boutique": "Produits", "/panier": "Panier", "/favoris": "Favoris", "/compte": "Mon compte", "/personnaliser": "Votre image", "/showroom": "Showroom", "/contact": "Contact", "/savoir-faire": "Impression sur verre", "/conseils": "Conseils", "/motifs": "Motifs", "/pieces": "Pièces", "/mentions-legales": "Mentions légales", "/conditions-de-vente": "Conditions de vente" };
const vignette = (c, all) => { const v = vitrine(c.id, all); return v && cardImage(v.p, v.m).thumb; };

export default function Layout() {
  const loc = useLocation(), nav = useNavigate(), navType = useNavigationType();
  const path = loc.pathname.replace(/(.)\/$/, "$1");
  const home = path === "/", showroom = path === "/showroom";
  const current = path.startsWith("/produit/") ? product(decodeURIComponent(path.split("/")[2] || "")) : null;
  const [menu, setMenu] = useState(false), [search, setSearch] = useState(false), [mega, setMega] = useState(false), [ios, setIos] = useState(false);
  const count = useCart().reduce((n, l) => n + l.qty, 0), favs = useFavorites(), install = useInstall(), moi = useCompte();
  const shop = settings().shop?.name || "Zarkesh";
  const top = useRef(null);
  // téléphone : le titre rejoint l'en-tête quand celui de la page est sorti de l'écran (pas de titre en double)
  const [y, setY] = useState(0);
  useEffect(() => { const on = () => setY(scrollY < 56 ? 0 : scrollY < 460 ? 1 : 2); on(); addEventListener("scroll", on, { passive: true }); return () => removeEventListener("scroll", on); }, []);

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

  return (
    <div className={`app ${home ? "home" : "inner"}`}>
      <a className="visually-hidden" href="#main">Aller au contenu</a>
      {data().preview && (
        <div className="apercu" role="status">Aperçu des modifications, pas encore publiées <button type="button" onClick={() => { sessionStorage.removeItem("zk-preview"); location.reload(); }}>Quitter l'aperçu</button></div>
      )}
      <header className="top" ref={top}>
        <div className="container top-in">
          {!home && <button className="icon-btn back" type="button" onClick={back} aria-label="Retour"><Icon name="arrow-left" /></button>}
          <Link className="logo" to="/" aria-label={`${shop}, accueil`}><Logo /></Link>
          {home
            ? <button className="search-field search-pill mobile-only" type="button" onClick={() => setSearch(true)}><Icon name="search" />Rechercher</button>
            : <span className={`top-title ${y < (current ? 2 : showroom || path.startsWith("/pieces/") ? 0 : 1) ? "cache" : ""}`}>{title}</span>}
          <nav className="nav" aria-label="Navigation principale">
            <button type="button" aria-expanded={mega} aria-controls="mega" className={path === "/boutique" || current ? "active" : ""} onClick={() => setMega((v) => !v)}>Produits <Icon name="chevron-down" /></button>
            <NavLink to="/pieces">Pièces</NavLink>
            <NavLink to="/motifs">Motifs</NavLink>
            {service("customImage") && <NavLink to="/personnaliser">Votre image</NavLink>}
            <NavLink to="/showroom">Showroom</NavLink>
            {mega && <Mega />}
          </nav>
          <DesktopSearch key={path} />
          <div className="top-actions">
            {current ? (
              <>
                <button className="icon-btn mobile-only" type="button" onClick={share} aria-label="Partager"><Icon name="share" /></button>
                <button className="icon-btn mobile-only coeur" type="button" aria-pressed={favs.has(current.id)} aria-label={favs.has(current.id) ? "Retirer des favoris" : "Ajouter aux favoris"} onClick={() => toast(toggleFavorite(current.id) ? "Ajouté aux favoris" : "Retiré des favoris")}><Icon name="heart" /></button>
              </>
            ) : !home && <button className="icon-btn mobile-only" type="button" onClick={() => setSearch(true)} aria-label="Rechercher"><Icon name="search" /></button>}
            {/* compte : à côté du menu sur téléphone (les fiches produit gardent Partager et Favori), avant les favoris sur ordinateur */}
            <Link className={`icon-btn${current ? " desktop-only" : ""}`} to="/compte" aria-label={moi ? `Mon compte, ${moi.name}` : "Se connecter ou créer un compte"}><Icon name="user" />{moi && <span className="connecte" aria-hidden="true" />}</Link>
            {!current && <button className="icon-btn mobile-only" type="button" onClick={() => setMenu(true)} aria-label="Menu"><Icon name="menu" /></button>}
            <Link className="icon-btn desktop-only" to="/favoris" aria-label={`Favoris${favs.size ? `, ${favs.size}` : ""}`}><Icon name="heart" />{favs.size > 0 && <span className="badge">{favs.size}</span>}</Link>
            <Link className="icon-btn desktop-only" to="/panier" aria-label={`Panier${count ? `, ${count}` : ""}`}><Icon name="bag" />{count > 0 && <span className="badge">{count > 99 ? "99+" : count}</span>}</Link>
          </div>
        </div>
      </header>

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
          <li className="menu-compte"><Link to="/compte"><span className="rond"><Icon name="user" /></span>{moi ? <span>Mon compte<small>{moi.name}</small></span> : "Se connecter ou créer un compte"}<Icon name="chevron-right" /></Link></li>
          {categories().map((c) => <li key={c.id}><Link to={`/boutique?cat=${c.id}`}><img src={vignette(c, products())} alt="" width="44" height="44" loading="lazy" />{c.name}<Icon name="chevron-right" /></Link></li>)}
          {[["piece", "Pièces", "/pieces", "suite"], ["palette", "Motifs", "/motifs"], service("customImage") && ["image", "Votre image sur verre", "/personnaliser"], ["ruler", "Bien mesurer", "/conseils"], ["layers", "Impression et entretien", "/savoir-faire"], ["phone", "Contact", "/contact"]].filter(Boolean).map(([ic, t, to, cl]) => <li key={to} className={cl}><Link to={to}><span className="rond"><Icon name={ic} /></span>{t}<Icon name="chevron-right" /></Link></li>)}
          {install.can && <li><button type="button" onClick={doInstall}><span className="rond"><Icon name="download" /></span>Installer l'application</button></li>}
        </ul>
      </Sheet>
      <SearchSheet open={search} onClose={closeSearch} />
      <Sheet open={ios} onClose={closeIos} title="Installer l'application">
        <ol className="stack" style={{ listStyle: "decimal", paddingLeft: 20 }}>
          <li>Dans Safari, touchez le bouton Partager.</li>
          <li>Choisissez « Sur l'écran d'accueil ».</li>
          <li>Touchez « Ajouter » : l'icône Zarkesh apparaît avec vos applications.</li>
        </ol>
      </Sheet>
    </div>
  );
}

function Mega() {
  const all = products(), nb = (n) => `${n} produit${n > 1 ? "s" : ""}`;
  return (
    <div className="mega" id="mega">
      {categories().map((c) => <Link key={c.id} to={`/boutique?cat=${c.id}`}><img src={vignette(c, all)} alt="" width="56" height="56" /><span>{c.short || c.name}<small>{nb(all.filter((p) => p.category === c.id).length)}</small></span></Link>)}
      <Link to="/boutique"><span className="rond"><Icon name="grid" /></span><span>Tout voir<small>{nb(all.length)}</small></span></Link>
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
      <p className="sugg-title">Rayons</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{categories().map((c) => <Link key={c.id} className="chip" to={`/boutique?cat=${c.id}`} onClick={onPick}>{c.short || c.name}</Link>)}</div>
      <p className="sugg-title" style={{ marginTop: 22 }}>Motifs</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{pop.map((m) => <Link key={m.id} className="cat" to={`/boutique?motif=${m.id}`} onClick={onPick}><span className="rond" style={styleOf(`${swatchStyle(m)};background-size:cover`)} />{m.name}</Link>)}</div>
    </>
  );
  if (!hits.length) return <p className="muted t-small" role="status">Aucun produit pour « {q} ». Essayez « table », « douche » ou un motif comme « marbre ».</p>;
  return (
    <div className="hits" role="status">
      {hits.map(({ p, m }) => <Link key={p.id} to={productUrl(p, m)} onClick={onPick}><img src={cardImage(p, m).thumb} alt="" width="56" height="56" loading="lazy" /><span><strong>{p.name}</strong><br /><span className="t-small muted">{imageUnique(p) ? sizeOf(p).label : motif(m)?.name}</span></span></Link>)}
    </div>
  );
}
function DesktopSearch() {
  const [q, setQ] = useState(""), [open, setOpen] = useState(false), box = useRef(null), inp = useRef(null), nav = useNavigate(), hits = useHits(q);
  return (
    <div className="search" ref={box} onBlur={(e) => { if (!box.current.contains(e.relatedTarget)) setOpen(false); }} onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); e.target.blur?.(); } }}>
      <form className="search-field" role="search" onSubmit={(e) => { e.preventDefault(); setOpen(false); nav(`/boutique${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`); }}>
        <Icon name="search" />
        <input ref={inp} type="search" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Rechercher" autoComplete="off" aria-label="Rechercher un produit ou un motif" />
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
    <footer className="pied">
      <div className="container pied-in">
        <div className="marque">
          <Link to="/" aria-label={`${s.shop?.name || "Zarkesh"}, accueil`}><img src={url("assets/logo/logo.svg")} alt="Zarkesh" width="623" height="819" loading="lazy" /></Link>
          <p>Tables, douches, portes, tableaux et échiquiers en verre imprimé en couleurs.</p>
          {contact.length > 0 && <ul className="telephone-seul">{contact}</ul>}
          {onInstall && <button className="btn btn-sm" type="button" onClick={onInstall}><Icon name="download" />Installer l'application</button>}
        </div>
        <div className="colonnes">
          <div><h2>Produits</h2><ul>{categories().map((cat) => <li key={cat.id}><Link to={`/boutique?cat=${cat.id}`}>{cat.name}</Link></li>)}</ul></div>
          <div><h2>Inspiration</h2><ul><li><Link to="/pieces">Pièces</Link></li><li><Link to="/motifs">Motifs</Link></li>{service("customImage") && <li><Link to="/personnaliser">Votre image sur verre</Link></li>}<li><Link to="/showroom">Showroom VR</Link></li></ul></div>
          <div><h2>Aide</h2><ul><li><Link to="/conseils">Bien mesurer</Link></li><li><Link to="/savoir-faire">Impression et entretien</Link></li><li><Link to="/savoir-faire#reception">Livraison et retrait</Link></li><li><Link to="/contact">Contact</Link></li></ul></div>
          <div><h2>Nous joindre</h2><ul>{contact.length ? contact : <li>Coordonnées bientôt en ligne</li>}</ul></div>
        </div>
      </div>
      <div className="container fin">
        <span>© {new Date().getFullYear()} {s.shop?.name || "Zarkesh"}</span>
        <span className="liens"><Link className="telephone-seul" to="/contact">Contact</Link>{s.legal?.terms && <Link to="/conditions-de-vente">Conditions de vente</Link>}<Link to="/mentions-legales">Mentions légales</Link></span>
      </div>
    </footer>
  );
}
