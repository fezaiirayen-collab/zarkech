// Carte produit : les pastilles changent l'image pour montrer le vrai motif.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "./ui.jsx";
import { cardImage, priceLabel, productMotifs, swatchStyle, productUrl, motif } from "../lib/data.js";
import { toggleFavorite, addToCart } from "../lib/store.js";
import { toast } from "../lib/ui.js";
import { useFavorites } from "../hooks.js";

export default function ProductCard({ p, initialMotif, eager }) {
  const [m, setM] = useState(initialMotif && p.motifs.includes(initialMotif) ? initialMotif : p.defaultMotif);
  const fav = useFavorites().has(p.id);
  const img = cardImage(p, m);
  const motifs = productMotifs(p);
  const to = productUrl(p, m);
  return (
    <article className="product-card">
      <Link className="pc-media" to={to} tabIndex={-1} aria-hidden="true">
        <img src={img.src} srcSet={img.srcset} sizes="(min-width: 1100px) 22vw, (min-width: 640px) 31vw, 48vw" alt="" loading={eager ? "eager" : "lazy"} width="600" height="600" />
      </Link>
      <button className="fav-btn pc-fav" type="button" aria-pressed={fav} aria-label={`${fav ? "Retirer des favoris" : "Ajouter aux favoris"} : ${p.name}`}
        onClick={() => { const on = toggleFavorite(p.id); toast(on ? "Ajouté aux favoris" : "Retiré des favoris"); }}>
        <Icon name="heart" />
      </button>
      <div className="pc-body">
        <h3><Link to={to}>{p.name}</Link></h3>
        <p className="pc-meta">{motif(m)?.name}</p>
        <p className="pc-price">{priceLabel(p)}</p>
        <div className="pc-dots">
          {motifs.slice(0, 5).map((mo) => (
            <button key={mo.id} type="button" className="swatch swatch-sm" aria-pressed={mo.id === m} aria-label={`Voir en ${mo.name}`} style={styleOf(swatchStyle(mo))}
              onClick={() => setM(mo.id)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setM(mo.id); }} />
          ))}
          {motifs.length > 5 && <span className="t-caption muted" aria-hidden="true">+{motifs.length - 5}</span>}
        </div>
      </div>
      <button className="round round-sm pc-add" type="button" aria-label={`Ajouter ${p.name} au panier`}
        onClick={() => { addToCart({ product: p.id, motif: m, size: p.defaultSize, options: {}, qty: 1 }); toast(`${p.name} ajouté au panier`); }}>
        <Icon name="plus" />
      </button>
    </article>
  );
}

/** « background-image:url(...) » → objet de style React */
export function styleOf(css) {
  const out = {};
  for (const part of css.split(/;(?![^(]*\))/)) {
    const i = part.indexOf(":");
    if (i < 0) continue;
    const k = part.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    out[k] = part.slice(i + 1).trim();
  }
  return out;
}
