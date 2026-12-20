// Nuancier : tous les motifs d'impression en une mosaïque, chaque famille ouverte par un carreau de couleur.
import { Link } from "react-router-dom";
import { Icon } from "../components/ui.jsx";
import { products, motifLarge, data, service, url } from "../lib/data.js";

const TONS = ["--encre", "--sidi", "--verre", "--sahara", "--aqua", "--acier"];

export default function Motifs() {
  const all = products(), list = data().catalogue.motifs.filter((m) => all.some((p) => p.motifs.includes(m.id)));
  const families = [...new Set(list.map((m) => m.family))];
  // le dernier carreau prend les cases libres de la rangée, en 2, 4 ou 6 colonnes
  const reste = (c) => c - ((families.length + list.length) % c);
  return (
    <div className="container">
      <header className="page-head" style={{ marginBottom: 28 }}>
        <h1 className="t-h1">Tous les motifs</h1>
        <p className="muted measure">Chaque motif s'imprime à la taille du verre. Touchez-en un pour voir les tables, les portes, les parois et les tableaux où nous le proposons.</p>
      </header>
      <div className="nuancier">
        {families.map((f, i) => {
          const ton = TONS[i % TONS.length];
          return (
            <section key={f} aria-labelledby={`fam-${i}`} style={{ "--c": `var(${ton})`, "--t": ton === "--aqua" ? "var(--encre)" : undefined }}>
              <h2 id={`fam-${i}`}>{f}</h2>
              {list.filter((m) => m.family === f).map((m) => {
                const n = all.filter((p) => p.motifs.includes(m.id)).length;
                return <Link key={m.id} className="motif" to={`/boutique?motif=${m.id}`}><span className="plan"><img src={motifLarge(m)} alt="" loading="lazy" width="480" height="480" /></span><strong>{m.name}</strong><span className="t-small muted num">{n} produit{n > 1 ? "s" : ""}</span></Link>;
              })}
            </section>
          );
        })}
        {service("customImage") && (
          <Link className="tile" to="/personnaliser" style={{ "--r2": reste(2), "--r4": reste(4), "--r6": reste(6) }}>
            <img src={url("assets/votre-image-800.webp")} alt="" loading="lazy" width="800" height="600" />
            <span className="tile-text"><span><strong>Votre image</strong><span className="sous">Photo, logo ou dessin</span></span><Icon name="arrow-right" /></span>
          </Link>
        )}
      </div>
    </div>
  );
}
