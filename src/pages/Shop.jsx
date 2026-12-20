// Boutique : catégories, familles de motifs, recherche et tri. L'état vit dans l'adresse (partageable).
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard.jsx";
import { Icon } from "../components/ui.jsx";
import { products, categories, category, motif, sceneImage, minPrice, data } from "../lib/data.js";
import { norm } from "../lib/ui.js";
import { useTitle } from "../hooks.js";

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const cat = params.get("cat") || "", fam = params.get("famille") || "", q = params.get("q") || "", sort = params.get("tri") || "";
  const c = category(cat);
  useTitle(c ? c.name : "Boutique");
  const motifs = data().catalogue.motifs;
  const families = [...new Set(motifs.filter((m) => !m.id.startsWith("echecs-")).map((m) => m.family))];
  const hasPrices = products().some((p) => minPrice(p) != null);
  const set = (k, v) => { const n = new URLSearchParams(params); v ? n.set(k, v) : n.delete(k); setParams(n, { replace: true }); };

  const { list, pick } = useMemo(() => {
    const words = norm(q).split(/\s+/).filter((w) => w.length > 1);
    const famMotifs = fam ? motifs.filter((m) => m.family === fam).map((m) => m.id) : null;
    let l = products().filter((p) => !cat || p.category === cat);
    if (famMotifs) l = l.filter((p) => p.motifs.some((m) => famMotifs.includes(m)));
    if (words.length) l = l.filter((p) => words.every((w) => norm([p.name, p.short, p.description, category(p.category)?.name, ...p.motifs.map((m) => motif(m)?.name)].join(" ")).includes(w)));
    if (sort === "nom") l = [...l].sort((a, b) => a.name.localeCompare(b.name, "fr"));
    else if (sort === "prix" || sort === "prix-desc") l = [...l].sort((a, b) => ((minPrice(a) ?? Infinity) - (minPrice(b) ?? Infinity)) * (sort === "prix" ? 1 : -1));
    else l = [...l].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    const pickFn = (p) => (words.length && p.motifs.find((m) => words.some((w) => norm(motif(m)?.name).includes(w)))) || (famMotifs && p.motifs.find((m) => famMotifs.includes(m))) || p.defaultMotif;
    return { list: l, pick: pickFn };
  }, [cat, fam, q, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const lead = c && (products().find((p) => p.category === c.id && p.featured) || products().find((p) => p.category === c.id));
  const banner = lead && sceneImage(lead, lead.defaultMotif);

  return (
    <div className="container">
      <header className={`shop-head ${banner ? "with-banner" : ""}`}>
        <div className="shop-head-text">
          <h1 className="t-display">{c ? c.name : fam ? `Motifs ${fam.toLowerCase()}` : "Boutique"}</h1>
          <p className="muted measure">{c ? c.description : "Toutes nos pièces en verre imprimé en couleurs."}</p>
        </div>
        {banner && <div className="media-card shop-banner"><img src={banner.small || banner.src} srcSet={banner.srcset} sizes="(min-width: 960px) 50vw, 100vw" alt={`${lead.name} en situation`} width="1600" height="1000" /><span className="render-note">Rendu 3D</span></div>}
      </header>
      <div className="toolbar">
        <div className="chip-row" role="group" aria-label="Catégories">
          {[["", "Tout"], ...categories().map((x) => [x.id, x.short || x.name])].map(([id, label]) => (
            <button key={id || "tout"} type="button" className="chip" aria-pressed={cat === id} onClick={() => set("cat", id)}>{label}</button>
          ))}
        </div>
        <label className="search-field">
          <Icon name="search" />
          <input type="search" defaultValue={q} placeholder="Rechercher" aria-label="Rechercher dans la boutique" onChange={(e) => set("q", e.target.value.trim())} />
        </label>
        <select className="select" aria-label="Trier les produits" value={sort} onChange={(e) => set("tri", e.target.value)}>
          <option value="">Mise en avant</option>
          <option value="nom">Nom, de A à Z</option>
          {hasPrices && <option value="prix">Prix croissant</option>}
          {hasPrices && <option value="prix-desc">Prix décroissant</option>}
        </select>
      </div>
      <div className="chip-row families" role="group" aria-label="Familles de motifs">
        {[["", "Tous les motifs"], ...families.map((f) => [f, f])].map(([id, label]) => (
          <button key={id || "tous"} type="button" className="chip" aria-pressed={fam === id} onClick={() => set("famille", id)}>{label}</button>
        ))}
      </div>
      <p className="t-small muted" aria-live="polite">{list.length} pièce{list.length > 1 ? "s" : ""}</p>
      {list.length ? (
        <div className="grid-products" style={{ marginTop: 16 }}>{list.map((p, i) => <ProductCard key={`${p.id}-${pick(p)}`} p={p} initialMotif={pick(p)} eager={i < 4} />)}</div>
      ) : (
        <div className="empty"><p className="t-sub">Aucune pièce ne correspond</p><p>Essayez un autre mot, ou retirez un filtre.</p><Link className="btn btn-secondary" to="/boutique">Voir toute la boutique</Link></div>
      )}
    </div>
  );
}
