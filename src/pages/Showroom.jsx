// Showroom virtuel : toutes les pièces à taille réelle dans une grande salle.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/ui.jsx";
import { cardImage, imageUnique, minPrice, motif, priceLabel, productUrl, sizeOf } from "../lib/data.js";
import { toast } from "../lib/ui.js";

export default function Showroom() {
  const wrap = useRef(null);
  const room = useRef(null);
  const [list, setList] = useState(null);
  const [sel, setSel] = useState(null);
  const [hint, setHint] = useState(true);
  const [xr, setXr] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true, inst = null;
    import("../lib/showroom3d.js")
      .then(({ mountShowroom }) => mountShowroom(wrap.current, { onLoaded: (l) => alive && setList(l), onSelect: (p) => alive && setSel(p), onXR: (v) => alive && setXr(v), onTouch: () => alive && setHint(false) }))
      .then((r) => { inst = r; if (!alive) r?.dispose(); else room.current = r; })
      .catch((e) => { console.error(e); if (alive) setFailed(true); });
    document.body.classList.add("is-showroom");
    return () => { alive = false; inst?.dispose(); document.body.classList.remove("is-showroom"); };
  }, []);

  const img = sel && cardImage(sel, sel.defaultMotif);
  return (
    <>
      <h1 className="visually-hidden">Showroom virtuel Zarkesh</h1>
      <div className="showroom-wrap" ref={wrap}>
        {!list && !failed && <div className="showroom-loading">Ouverture du showroom…</div>}
        {failed && <div className="showroom-loading"><div className="stack" style={{ textAlign: "center" }}><p>Le showroom 3D n'a pas pu s'ouvrir sur cet appareil.</p><Link className="btn btn-primary" to="/boutique">Voir la boutique</Link></div></div>}
        <div className="showroom-top">
          {hint && list && <span className="chip">Glissez pour regarder, touchez un produit</span>}
          {xr && <button className="btn btn-ink btn-sm" type="button" onClick={() => room.current?.enterXR().catch(() => toast("Le casque VR n'a pas pu démarrer la visite."))}><Icon name="vr" />Entrer en VR</button>}
        </div>
        {list && (
          <div className="showroom-ui">
            {sel && (
              <div className="showroom-card">
                <img src={img.thumb} alt="" width="64" height="64" />
                <div><strong>{sel.name}</strong><span>{imageUnique(sel) ? sizeOf(sel).label : motif(sel.defaultMotif)?.name}{minPrice(sel) != null && `, ${priceLabel(sel)}`}</span></div>
                <Link className="btn btn-ink btn-sm" to={productUrl(sel)}>Voir la fiche</Link>
              </div>
            )}
            <div className="chip-row" role="group" aria-label="Aller vers un produit">
              {list.map((p) => <button key={p.id} type="button" className="chip" aria-pressed={sel?.id === p.id} onClick={() => room.current?.focus(p.id)}>{p.name}</button>)}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
