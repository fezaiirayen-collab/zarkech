// Pièces aménagées : on change le motif, on touche un repère pour voir le produit.
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Reprint from "../components/Reprint.jsx";
import { Icon, styleOf } from "../components/ui.jsx";
import { product, motif, sizeOf, priceOf, formatPrice, cardImage, swatchStyle, motifImage, productUrl } from "../lib/data.js";
import { DUOS, pieces, piece, pieceImage, spot, focus } from "../lib/pieces.js";
import NotFound from "./NotFound.jsx";

export function Pieces() {
  const all = pieces();
  return (
    <div className="container">
      <header className="page-head" style={{ marginBottom: 28 }}>
        <h1 className="t-h1">Pièces aménagées</h1>
        <p className="muted measure">Entrez dans une pièce, changez le motif du verre, touchez un repère pour voir le produit.</p>
      </header>
      <div className="pieces">
        {all.map((r, i) => {
          const im = pieceImage(r);
          return (
            <Link key={r.id} className={`tile ${i < 4 ? "large" : ""}`} to={`/pieces/${r.id}`}>
              <img src={im.src} srcSet={im.srcset || undefined} sizes={i < 4 ? "(min-width: 960px) 48vw, 75vw" : "(min-width: 960px) 32vw, 75vw"} alt="" loading={i > 1 ? "lazy" : "eager"} width="1600" height="1200" style={{ objectPosition: r.duo ? undefined : focus(r.lead) }} />
              {i === 0 && <span className="etiquette">Rendu 3D</span>}
              <span className="tile-text"><span><h2>{r.name}</h2><span className="sous">{r.title}</span></span><Icon name="arrow-right" /></span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function Piece() {
  const { id } = useParams(), r = piece(id);
  if (!r) return <NotFound />;
  return <Room key={r.id} r={r} />;
}

function Room({ r }) {
  const duos = useMemo(() => DUOS.filter((d) => d.every(motif)), []), lead = r.lead && product(r.lead);
  const options = r.duo ? duos.map((d) => ({ key: d.join("--"), value: d, name: d.map((m) => motif(m).name).join(" et ") })) : lead.motifs.filter(motif).map((m) => ({ key: m, value: m, name: motif(m).name }));
  const demande = useSearchParams()[0].get("motif"); // motif choisi sur la page d'où l'on vient
  const [k, setK] = useState(options.some((o) => o.key === demande) ? demande : r.duo ? options[0].key : lead.defaultMotif), [open, setOpen] = useState(null);
  const cur = options.find((o) => o.key === k) || options[0], im = pieceImage(r, cur.value), others = pieces().filter((x) => x.id !== r.id).slice(0, 3);
  const motifOf = (it) => (r.duo ? cur.value[it.spot === "table" ? 0 : 1] : it.lead ? cur.value : it.motif);
  useEffect(() => { const esc = (e) => { if (e.key === "Escape") setOpen(null); }; document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc); }, []);
  const items = r.items.map((it) => { const p = product(it.product), m = motifOf(it), s = sizeOf(p, it.size); return { ...it, p, m, s, at: spot(r, it.spot), to: productUrl(p, m, it.size), img: cardImage(p, m).thumb, price: priceOf(p, s.id) }; });
  const keys = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (options.indexOf(cur) + d + options.length) % options.length; setK(options[i].key); e.currentTarget.querySelectorAll("button")[i].focus(); };
  return (
    <div className="container">
      <div className="piece">
        <div className="piece-vue" style={{ "--ratio": r.ratio || "4 / 3" }} onClick={(e) => { if (open != null && !e.target.closest(".repere, .bulle")) setOpen(null); }}>
          <Reprint src={im.src} srcSet={im.srcset} sizes="(min-width: 960px) 62vw, 75vw" eager alt={`${r.name} : ${items.map((i) => `${i.p.name} en ${motif(i.m)?.name}`).join(", ")}`} />
          <span className="etiquette">Rendu 3D</span>
          {items.map((i, n) => i.at && (
            <div key={i.product}>
              <button type="button" className="repere" style={{ left: `${i.at[0] * 100}%`, top: `${i.at[1] * 100}%` }} aria-expanded={open === n} aria-label={i.p.name} onClick={() => setOpen(open === n ? null : n)} />
              {open === n && <Link className="bulle" to={i.to} style={{ left: `${i.at[0] * 100}%`, top: `calc(${i.at[1] * 100}% ${i.at[1] > 0.6 ? "- 30px" : "+ 30px"})`, transform: `translate(${i.at[0] < 0.35 ? "-20%" : i.at[0] > 0.65 ? "-80%" : "-50%"}, ${i.at[1] > 0.6 ? "-100%" : "0"})` }}><img src={i.img} alt="" width="60" height="60" /><span><strong>{i.p.name}</strong>{motif(i.m)?.name}, {i.s.label}</span><Icon name="chevron-right" /></Link>}
            </div>
          ))}
        </div>
        <div className="piece-texte" style={{ display: "grid", gap: 24, paddingTop: 20 }}>
          <header style={{ display: "grid", gap: 10 }}><h1 className="t-h1">{r.title}</h1><p>{r.text}</p></header>
          <div className="option">
            <div className="option-tete"><span>{r.duo ? "Duo" : "Motif"} : <strong>{cur.name}</strong></span></div>
            <div className="swatches" role="radiogroup" aria-label={r.duo ? "Duo de motifs" : "Motif du verre"} onKeyDown={keys}>
              {options.map((o) => r.duo
                ? <button key={o.key} type="button" className="swatch" role="radio" aria-checked={o === cur} tabIndex={o === cur ? 0 : -1} aria-label={o.name} style={{ backgroundImage: `url(${motifImage(motif(o.value[0]))})` }} onClick={() => setK(o.key)}><i style={{ position: "absolute", inset: 0, background: `url(${motifImage(motif(o.value[1]))}) center / cover`, clipPath: "polygon(100% 0, 100% 100%, 10.7% 100%, 89.3% 0)" }} /></button>
                : <button key={o.key} type="button" className="swatch" role="radio" aria-checked={o === cur} tabIndex={o === cur ? 0 : -1} aria-label={o.name} style={styleOf(swatchStyle(motif(o.value)))} onClick={() => setK(o.key)} />)}
            </div>
          </div>
          <section aria-labelledby="dans-t">
            <h2 id="dans-t" className="t-sub" style={{ marginBottom: 12 }}>Dans cette pièce</h2>
            <ul className="liste-pieces">
              {items.map((i) => <li key={i.product}><Link className="ligne-produit" to={i.to}><img src={i.img} alt="" width="88" height="88" /><span><strong>{i.p.name}</strong><br /><span className="t-small muted">{motif(i.m)?.name}, {i.s.label}</span><br /><span className="t-small num" style={{ fontWeight: 700 }}>{i.price == null ? "Prix sur demande" : formatPrice(i.price)}</span></span><Icon name="chevron-right" /></Link></li>)}
            </ul>
          </section>
        </div>
      </div>
      <section className="section" aria-labelledby="autres-t">
        <div className="section-head"><h2 id="autres-t" className="t-h2">D'autres pièces</h2><Link className="link" to="/pieces">Toutes les pièces <Icon name="arrow-right" /></Link></div>
        <div className="camps">
          {others.map((o) => { const x = pieceImage(o); return <Link key={o.id} className="tile" style={{ aspectRatio: "4 / 3" }} to={`/pieces/${o.id}`}><img src={x.small} alt="" loading="lazy" width="800" height="600" style={{ objectPosition: o.lead ? focus(o.lead) : undefined }} /><span className="tile-text"><h3>{o.name}</h3><Icon name="arrow-right" /></span></Link>; })}
        </div>
      </section>
    </div>
  );
}
