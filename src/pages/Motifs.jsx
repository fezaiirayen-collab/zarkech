// Tous les motifs d'impression : une famille à la fois si on le souhaite, une grille simple.
import { useState } from "react";
import { Link } from "react-router-dom";
import { products, motifLarge, motifsAuChoix, service, url } from "../lib/data.js";

export default function Motifs() {
  const all = products(), list = motifsAuChoix().filter((m) => all.some((p) => p.motifs.includes(m.id)));
  const familles = [...new Set(list.map((m) => m.family))], [f, setF] = useState("");
  return (
    <div className="container">
      <header className="page-head" style={{ marginBottom: 14 }}>
        <h1 className="t-h1">Motifs</h1>
        <p className="muted measure">Touchez un motif pour voir les produits où il s'imprime.</p>
      </header>
      <div className="chip-row" role="group" aria-label="Familles de motifs">
        {["", ...familles].map((x) => <button key={x || "tous"} type="button" className="chip" aria-pressed={f === x} onClick={() => setF(x)}>{x || "Tous"}</button>)}
      </div>
      <div className="motifs">
        {list.filter((m) => !f || m.family === f).map((m) => <Link key={m.id} className="motif" to={`/boutique?motif=${m.id}`}><img src={motifLarge(m)} alt="" loading="lazy" width="480" height="480" />{m.name}</Link>)}
      </div>
      {service("customImage") && (
        <section className="section" aria-labelledby="perso-t">
          <Link className="annonce" to="/personnaliser">
            <img src={url("assets/votre-image-800.webp")} alt="" loading="lazy" width="800" height="600" />
            <span><h2 id="perso-t">Votre propre image</h2><p>Photo, logo ou dessin : elle s'imprime comme un motif.</p><span className="btn btn-primary" aria-hidden="true">Essayer avec mon image</span></span>
          </Link>
        </section>
      )}
    </div>
  );
}
