// Produits : une rangée de rayons, un bouton pour filtrer et trier. L'état vit dans l'adresse (lien partageable).
import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard.jsx";
import { Icon, Sheet, styleOf } from "../components/ui.jsx";
import { products, categories, category, motif, motifsAuChoix, minPrice, swatchStyle } from "../lib/data.js";
import { norm } from "../lib/ui.js";

export default function Shop() {
  const [params, setParams] = useSearchParams(), [open, setOpen] = useState(false);
  const get = (k) => params.get(k) || "", cat = get("cat"), fam = get("famille"), mot = get("motif"), q = get("q"), sort = get("tri");
  const c = category(cat), motifs = motifsAuChoix(), all = products(), close = useCallback(() => setOpen(false), []);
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
  const intro = c ? c.description : mot || fam ? "Le même motif, à la taille de chaque produit." : "";
  const actifs = [mot && motif(mot) && ["motif", `Motif : ${motif(mot).name}`], fam && ["famille", fam], q && ["q", `« ${q} »`]].filter(Boolean);
  const nb = `${list.length} produit${list.length > 1 ? "s" : ""}`;

  return (
    <div className="container">
      <header className="page-head ligne">
        <h1 className="t-h1">{title}</h1>
        <span className="t-small muted num" role="status">{nb}</span>
        {intro && <p className="muted measure" style={{ gridColumn: "1 / -1" }}>{intro}</p>}
      </header>

      <div className="outils">
        <nav className="chip-row" aria-label="Rayons">
          {[{ id: "", name: "Tout" }, ...categories()].map((x) => <button key={x.id || "tout"} type="button" className="chip" aria-pressed={cat === x.id} onClick={() => set({ cat: x.id })}>{x.short || x.name}</button>)}
        </nav>
        <button type="button" className={`round filtre ${mot || fam || sort ? "actif" : ""}`} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Filtrer et trier" title="Filtrer et trier"><Icon name="sliders" /></button>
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
        <div style={{ display: "grid", gap: 26 }}>
          <div style={{ display: "grid", gap: 10 }}>
            <strong>Trier</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{[["", "Mise en avant"], ["nom", "Nom, de A à Z"], ...(hasPrices ? [["prix", "Prix croissant"], ["prix-desc", "Prix décroissant"]] : [])].map(([v, t]) => <button key={v || "def"} type="button" className="chip" aria-pressed={sort === v} onClick={() => set({ tri: v })}>{t}</button>)}</div>
          </div>
          {families.map((f) => (
            <div key={f} style={{ display: "grid", gap: 10 }}>
              <strong>{f}</strong>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {motifs.filter((m) => m.family === f && all.some((p) => p.motifs.includes(m.id))).map((m) => (
                  <button key={m.id} type="button" className="chip" style={{ paddingLeft: 6 }} aria-pressed={mot === m.id} onClick={() => set({ motif: mot === m.id ? "" : m.id, famille: "" })}><span className="swatch swatch-sm" style={{ ...styleOf(swatchStyle(m)), borderRadius: "50%", width: 28, height: 28, outline: 0 }} />{m.name}</button>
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
