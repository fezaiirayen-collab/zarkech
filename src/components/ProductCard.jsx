// Carte produit : photo studio, nom, nombre de motifs ou de finitions (la taille pour un tableau à image unique), prix s'il est saisi. À la souris, la photo montre le produit dans une pièce.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "./ui.jsx";
import { cardImage, sceneImage, imageUnique, verreTeinte, minPrice, priceLabel, productMotifs, productUrl, sizeOf } from "../lib/data.js";
import { toggleFavorite } from "../lib/store.js";
import { toast } from "../lib/ui.js";
import { useFavorites } from "../hooks.js";

const SIZES = "(min-width: 1100px) 22vw, (min-width: 720px) 31vw, 46vw";

export default function ProductCard({ p, initialMotif, eager, sizes = SIZES, level: H = "h3" }) {
  const m = initialMotif && p.motifs.includes(initialMotif) ? initialMotif : p.defaultMotif, n = productMotifs(p).length;
  const [near, setNear] = useState(false); // la mise en situation ne se charge qu'à l'approche de la souris
  const fav = useFavorites().has(p.id), img = cardImage(p, m), room = sceneImage(p, m), to = productUrl(p, m);
  return (
    <article className="card" onPointerEnter={(e) => { if (e.pointerType === "mouse") setNear(true); }}>
      {/* la photo ouvre la fiche ; au clavier et au lecteur d'écran, le lien est le nom du produit */}
      <Link className="photo" to={to} tabIndex={-1} aria-hidden="true">
        <img src={img.src} srcSet={img.srcset || undefined} sizes={sizes} alt="" loading={eager ? "eager" : "lazy"} width="600" height="600" />
        {near && room?.kind === "scene" && <img className="piece" src={room.small} alt="" width="800" height="600" />}
      </Link>
      <button className="icon-btn coeur" type="button" aria-pressed={fav} aria-label={`${fav ? "Retirer des favoris" : "Ajouter aux favoris"} : ${p.name}`} onClick={() => toast(toggleFavorite(p.id) ? "Ajouté aux favoris" : "Retiré des favoris")}><Icon name="heart" /></button>
      <div className="corps">
        <H><Link to={to}>{p.name}</Link></H>
        <p className="type num">{imageUnique(p) ? sizeOf(p).label : `${n} ${verreTeinte(p) ? "finition" : "motif"}${n > 1 ? "s" : ""}`}</p>
        {minPrice(p) != null && <p className="prix num">{priceLabel(p)}</p>}
      </div>
    </article>
  );
}
