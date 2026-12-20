// Page introuvable — et redirection des anciennes adresses (produit.html?p=…, boutique.html…).
import { Link, Navigate, useLocation } from "react-router-dom";

const LEGACY = { "index.html": "/", "boutique.html": "/boutique", "panier.html": "/panier", "favoris.html": "/favoris", "personnaliser.html": "/personnaliser", "showroom.html": "/showroom", "contact.html": "/contact", "savoir-faire.html": "/savoir-faire", "mentions-legales.html": "/mentions-legales" };

export default function NotFound() {
  const loc = useLocation();
  const file = loc.pathname.split("/").pop();
  if (file === "produit.html") {
    const q = new URLSearchParams(loc.search);
    const id = q.get("p");
    q.delete("p");
    return <Navigate replace to={id ? `/produit/${id}${q.toString() ? `?${q}` : ""}` : "/boutique"} />;
  }
  if (LEGACY[file]) return <Navigate replace to={`${LEGACY[file]}${loc.search}${loc.hash}`} />;
  return (
    <div className="container">
      <header className="page-head" style={{ paddingBlock: "64px 24px" }}>
        <h1 className="t-h1">Cette page n'existe pas</h1>
        <p className="muted measure">Le lien est peut-être ancien. Retrouvez tout le catalogue dans les produits.</p>
        <p style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}><Link className="btn btn-ink" to="/boutique">Voir les produits</Link><Link className="btn btn-secondary" to="/">Accueil</Link></p>
      </header>
    </div>
  );
}
