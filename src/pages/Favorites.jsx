import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard.jsx";
import { product } from "../lib/data.js";
import { useFavorites, useTitle } from "../hooks.js";

export default function Favorites() {
  useTitle("Favoris");
  const list = [...useFavorites()].map(product).filter(Boolean);
  return (
    <div className="container">
      <header className="shop-head"><div className="shop-head-text"><h1 className="t-display">Favoris</h1>
        {list.length > 0 && <p className="muted">{list.length} pièce{list.length > 1 ? "s" : ""} gardée{list.length > 1 ? "s" : ""} sur cet appareil</p>}</div></header>
      {list.length ? <div className="grid-products">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div> : (
        <div className="empty"><p className="t-sub">Aucun favori pour l'instant</p><p>Touchez le cœur sur une pièce pour la retrouver ici.</p><Link className="btn btn-primary" to="/boutique">Voir la boutique</Link></div>
      )}
    </div>
  );
}
