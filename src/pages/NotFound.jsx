// Page introuvable — et redirection des anciennes adresses (produit.html?p=…, boutique.html…).
import { Link, Navigate, useLocation } from "react-router-dom";
import { useTitle } from "../hooks.js";

const LEGACY = { "index.html": "/", "boutique.html": "/boutique", "panier.html": "/panier", "favoris.html": "/favoris", "personnaliser.html": "/personnaliser", "showroom.html": "/showroom", "contact.html": "/contact", "savoir-faire.html": "/savoir-faire", "mentions-legales.html": "/mentions-legales" };

export default function NotFound() {
  const loc = useLocation();
  const file = loc.pathname.split("/").pop();
  useTitle("Page introuvable");
  if (file === "produit.html") {
    const q = new URLSearchParams(loc.search);
    const id = q.get("p");
    q.delete("p");
    return <Navigate replace to={id ? `/produit/${id}${q.toString() ? `?${q}` : ""}` : "/boutique"} />;
  }
  if (LEGACY[file]) return <Navigate replace to={`${LEGACY[file]}${loc.search}${loc.hash}`} />;
  return (
    <div className="container">
      <header className="shop-head"><div className="shop-head-text">
        <h1 className="t-display">Cette page n'existe pas</h1>
        <p className="muted measure">Le lien est peut-être ancien. Nos pièces en verre imprimé vous attendent dans la boutique.</p>
        <p style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}><Link className="btn btn-primary" to="/boutique">Voir la boutique</Link><Link className="btn btn-secondary" to="/">Accueil</Link></p>
      </div></header>
    </div>
  );
}
