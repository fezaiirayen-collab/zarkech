// Carte produit : photo studio, mise en situation au survol, échantillons de motif qui changent l'image.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon, styleOf } from "./ui.jsx";
import { cardImage, sceneImage, priceLabel, productMotifs, swatchStyle, productUrl } from "../lib/data.js";
import { toggleFavorite, addToCart } from "../lib/store.js";
import { toast } from "../lib/ui.js";
import { useFavorites } from "../hooks.js";

const SIZES = "(min-width: 1100px) 22vw, (min-width: 720px) 31vw, 48vw";

export default function ProductCard({ p, initialMotif, eager, sizes = SIZES, level: H = "h3" }) {
  const [m, setM] = useState(initialMotif && p.motifs.includes(initialMotif) ? initialMotif : p.defaultMotif);
  const [near, setNear] = useState(false); // la mise en situation ne se charge qu'à l'approche de la souris
  const fav = useFavorites().has(p.id), img = cardImage(p, m), room = sceneImage(p, m), motifs = productMotifs(p), to = productUrl(p, m);
  return (
    <article className="card" onPointerEnter={(e) => { if (e.pointerType === "mouse") setNear(true); }}>
      {/* la photo ouvre la fiche ; au clavier et au lecteur d'écran, le lien est le nom du produit */}
      <Link className="photo" to={to} tabIndex={-1} aria-hidden="true">
        <img src={img.src} srcSet={img.srcset || undefined} sizes={sizes} alt="" loading={eager ? "eager" : "lazy"} width="600" height="600" />
        {near && room?.kind === "scene" && <img className="piece" src={room.small} alt="" width="800" height="600" />}
      </Link>
      <button className="icon-btn coeur" type="button" aria-pressed={fav} aria-label={`${fav ? "Retirer des favoris" : "Ajouter aux favoris"} : ${p.name}`} onClick={() => toast(toggleFavorite(p.id) ? "Ajouté aux favoris" : "Retiré des favoris")}><Icon name="heart" /></button>
      <div className="corps">
        <H style={{ fontSize: 16 }}><Link to={to}>{p.name}</Link></H>
        <p className="type">{p.short}</p>
        <div className="prix-ligne">
          <p className="prix num">{priceLabel(p)}</p>
          <button className="round ajout" type="button" aria-label={`Ajouter ${p.name} au panier`} onClick={() => { addToCart({ product: p.id, motif: m, size: p.defaultSize, options: {}, qty: 1 }); toast(`${p.name} ajouté au panier`); }}><Icon name="bag" /></button>
        </div>
      </div>
      <div className="teintes">
        {motifs.slice(0, 5).map((mo) => <button key={mo.id} type="button" className="swatch swatch-sm" aria-pressed={mo.id === m} aria-label={`${p.name} en ${mo.name}`} title={mo.name} style={styleOf(swatchStyle(mo))} onClick={() => setM(mo.id)} />)}
        {motifs.length > 5 && <span className="t-caption muted">+{motifs.length - 5}</span>}
      </div>
    </article>
  );
}
