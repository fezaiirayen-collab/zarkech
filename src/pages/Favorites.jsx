// Favoris : toutes les pièces, ou rangées par rayon.
import { useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard.jsx";
import { Icon } from "../components/ui.jsx";
import { categories, product, cardImage } from "../lib/data.js";
import { useCompte, useFavorites } from "../hooks.js";

export default function Favorites() {
  const list = [...useFavorites()].map(product).filter(Boolean), [view, setView] = useState("tout"), [cat, setCat] = useState(""), moi = useCompte();
  const groups = categories().map((c) => ({ c, l: list.filter((p) => p.category === c.id) })).filter((g) => g.l.length), shown = cat ? list.filter((p) => p.category === cat) : list;
  return (
    <div className="container">
      <header className="page-head" style={{ marginBottom: 24 }}>
        <h1 className="t-h1">Favoris</h1>
        {list.length > 0 && <p className="muted num">{list.length} produit{list.length > 1 ? "s" : ""}, gardé{list.length > 1 ? "s" : ""} {moi ? "dans votre compte" : "sur cet appareil"}</p>}
      </header>
      {!list.length ? (
        <div className="vide">
          <Icon name="heart" />
          <h2 className="t-sub">Aucun favori pour l'instant</h2>
          <p>Touchez le cœur sur un produit pour le retrouver ici.</p>
          <Link className="btn btn-ink" to="/boutique">Voir les produits</Link>
          <div className="vide-liens"><Link className="chip" to="/pieces">Pièces aménagées</Link><Link className="chip" to="/motifs">Tous les motifs</Link></div>
        </div>
      ) : (
        <>
          {groups.length > 1 && (
            <div className="segment" role="tablist" aria-label="Affichage" style={{ marginBottom: 24 }}>
              <button type="button" role="tab" aria-selected={view === "tout"} onClick={() => { setView("tout"); setCat(""); }}>Tous les produits</button>
              <button type="button" role="tab" aria-selected={view === "rayons"} onClick={() => setView("rayons")}>Par rayon</button>
            </div>
          )}
          {view === "rayons" && groups.length > 1 ? (
            <div className="collections">
              {groups.map(({ c, l }) => (
                <section key={c.id} className="collection" aria-label={c.name}>
                  <div className="tete"><div><h2 className="t-sub">{c.name}</h2><span className="t-small muted num">{l.length} produit{l.length > 1 ? "s" : ""}</span></div><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setView("tout"); setCat(c.id); }}>Tout voir</button></div>
                  <div className="vignettes">{l.slice(0, 4).map((p) => <Link key={p.id} to={`/produit/${p.id}`} aria-label={p.name}><img src={cardImage(p, p.defaultMotif).src} alt="" width="140" height="140" loading="lazy" /></Link>)}</div>
                </section>
              ))}
            </div>
          ) : (
            <>
              {cat && <div className="actifs"><button type="button" className="chip" onClick={() => setCat("")}>{categories().find((c) => c.id === cat)?.name}, tout afficher</button></div>}
              <div className="grid-products">{shown.map((p) => <ProductCard key={p.id} p={p} level="h2" />)}</div>
            </>
          )}
        </>
      )}
    </div>
  );
}
