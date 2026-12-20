// Produits : rayons en photos, filtres par motif et par famille, tri. L'état vit dans l'adresse (lien partageable).
import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard.jsx";
import { Icon, Sheet, styleOf } from "../components/ui.jsx";
import { products, categories, category, motif, sceneImage, minPrice, swatchStyle, data } from "../lib/data.js";
import { focus } from "../lib/pieces.js";
import { norm } from "../lib/ui.js";

export default function Shop() {
  const [params, setParams] = useSearchParams(), [open, setOpen] = useState(false);
  const get = (k) => params.get(k) || "", cat = get("cat"), fam = get("famille"), mot = get("motif"), q = get("q"), sort = get("tri");
  const c = category(cat), motifs = data().catalogue.motifs, all = products(), close = useCallback(() => setOpen(false), []);
  const families = [...new Set(motifs.filter((m) => all.some((p) => p.motifs.includes(m.id))).map((m) => m.family))];
  const hasPrices = all.some((p) => minPrice(p) != null);
  const set = (changes) => { const n = new URLSearchParams(params); for (const [k, v] of Object.entries(changes)) v ? n.set(k, v) : n.delete(k); setParams(n, { replace: true, preventScrollReset: true }); };

  const { list, pick } = useMemo(() => {
    const words = norm(q).split(/\s+/).filter((w) => w.length > 1), ids = mot ? [mot] : fam ? motifs.filter((m) => m.family === fam).map((m) => m.id) : null;
    let l = all.filter((p) => (!cat || p.category === cat) && (!ids || p.motifs.some((m) => ids.includes(m))));
    if (words.length) l = l.filter((p) => { const hay = norm([p.name, p.short, p.description, category(p.category)?.name, ...p.motifs.map((m) => motif(m)?.name)].join(" ")); return words.every((w) => hay.includes(w)); });
    const order = { nom: (a, b) => a.name.localeCompare(b.name, "fr"), prix: (a, b) => (minPrice(a) ?? Infinity) - (minPrice(b) ?? Infinity), "prix-desc": (a, b) => (minPrice(b) ?? -1) - (minPrice(a) ?? -1) }[sort] || ((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    return { list: [...l].sort(order), pick: (p) => (ids && p.motifs.find((m) => ids.includes(m))) || (words.length && p.motifs.find((m) => words.some((w) => norm(motif(m)?.name).includes(w)))) || p.defaultMotif };
  }, [cat, fam, mot, q, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = c ? c.name : mot && motif(mot) ? `En ${motif(mot).name}` : fam ? `Motifs : ${fam.toLowerCase()}` : q ? `« ${q} »` : "Produits";
  const intro = c ? c.description : mot ? "Le même motif, imprimé à la taille de chaque produit." : "Cinq rayons, un même procédé : le verre est imprimé en couleurs, il n'est plus transparent.";
  const actifs = [mot && motif(mot) && ["motif", `Motif : ${motif(mot).name}`], fam && ["famille", fam], q && ["q", `« ${q} »`]].filter(Boolean);
  const nb = `${list.length} produit${list.length > 1 ? "s" : ""}`;

  return (
    <div className="container">
      <header className="page-head">
        <h1 className="t-h1">{title}</h1>
        <p className="muted measure">{intro}</p>
      </header>
      <nav className="familles" aria-label="Rayons">
        {categories().map((x) => {
          const p = all.find((y) => y.category === x.id && y.featured) || all.find((y) => y.category === x.id), im = p && sceneImage(p, p.defaultMotif);
          return p && <Link key={x.id} className="famille" to={cat === x.id ? "/boutique" : `/boutique?cat=${x.id}`} aria-current={cat === x.id ? "true" : undefined} preventScrollReset><span className="famille-img"><img src={im.small || im.src} alt="" width="800" height="600" style={{ objectPosition: focus(p.id) }} /></span>{x.name}</Link>;
        })}
      </nav>

      <div className="outils">
        <button type="button" className="chip" onClick={() => setOpen(true)} aria-haspopup="dialog"><Icon name="sliders" />Filtrer{mot || fam ? " (1)" : ""}</button>
        <div className="chip-row desktop-only" role="group" aria-label="Familles de motifs">
          {families.map((f) => <button key={f} type="button" className="chip" aria-pressed={fam === f} onClick={() => set({ famille: fam === f ? "" : f, motif: "" })}>{f}</button>)}
        </div>
        <span className="t-small muted num" style={{ marginLeft: "auto", whiteSpace: "nowrap" }} role="status">{nb}</span>
        <select className="select desktop-only" aria-label="Trier les produits" value={sort} onChange={(e) => set({ tri: e.target.value })}>
          <option value="">Mise en avant</option><option value="nom">Nom, de A à Z</option>
          {hasPrices && <option value="prix">Prix croissant</option>}{hasPrices && <option value="prix-desc">Prix décroissant</option>}
        </select>
      </div>
      {actifs.length > 0 && (
        <div className="actifs">
          {actifs.map(([k, t]) => <button key={k} type="button" className="chip" onClick={() => set({ [k]: "" })} aria-label={`Retirer le filtre ${t}`}>{t}<Icon name="close" /></button>)}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ motif: "", famille: "", q: "" })}>Tout effacer</button>
        </div>
      )}

      {list.length ? (
        <div className="grid-products">{list.map((p, i) => <ProductCard key={`${p.id}-${pick(p)}`} p={p} initialMotif={pick(p)} eager={i < 4} level="h2" />)}</div>
      ) : (
        <div className="vide"><h2 className="t-sub">Aucun produit ne correspond</h2><p>Retirez un filtre ou essayez un autre mot, comme « table » ou « marbre ».</p><Link className="btn btn-ink" to="/boutique">Voir tous les produits</Link></div>
      )}

      <Sheet open={open} onClose={close} title="Filtrer et trier">
        <div className="stack" style={{ display: "grid", gap: 24 }}>
          <div className="mobile-only" style={{ display: "grid", gap: 10 }}>
            <strong>Trier</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{[["", "Mise en avant"], ["nom", "Nom, de A à Z"], ...(hasPrices ? [["prix", "Prix croissant"], ["prix-desc", "Prix décroissant"]] : [])].map(([v, t]) => <button key={v || "def"} type="button" className="chip" aria-pressed={sort === v} onClick={() => set({ tri: v })}>{t}</button>)}</div>
          </div>
          {families.map((f) => (
            <div key={f} style={{ display: "grid", gap: 10 }}>
              <strong>{f}</strong>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {motifs.filter((m) => m.family === f && all.some((p) => p.motifs.includes(m.id))).map((m) => (
                  <button key={m.id} type="button" className="chip" style={{ paddingLeft: 6 }} aria-pressed={mot === m.id} onClick={() => set({ motif: mot === m.id ? "" : m.id, famille: "" })}><span className="swatch swatch-sm" style={{ ...styleOf(swatchStyle(m)), borderRadius: "50%", width: 28, height: 28 }} />{m.name}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="sheet-foot"><button type="button" className="btn btn-ink btn-block" onClick={close}>Voir {nb}</button></div>
      </Sheet>
    </div>
  );
}
