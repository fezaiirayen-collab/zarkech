// Plaque de verre en 3D qui s'imprime : on choisit un motif, on tourne la plaque du doigt.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { styleOf } from "./ui.jsx";
import { motif, swatchStyle, url } from "../lib/data.js";

const Plaque = lazy(() => import("../hero/Plaque.jsx"));
const MOTIFS = ["zellige", "marbre-noir", "lagon", "sidi-bou", "sahara", "margoum"];

export default function Impression() {
  const list = MOTIFS.filter(motif), box = useRef(null);
  const [m, setM] = useState(list[0]), [status, setStatus] = useState({ motif: list[0], printing: false }), [near, setNear] = useState(false), [failed, setFailed] = useState(false);
  useEffect(() => { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "300px" }); io.observe(box.current); return () => io.disconnect(); }, []);
  const keys = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const k = (list.indexOf(m) + d + list.length) % list.length;
    setM(list[k]);
    e.currentTarget.querySelectorAll("button")[k]?.focus();
  };
  const fixe = <div className="plaque-secours" style={{ backgroundImage: `url(${url(`assets/prints/${m}.webp`)})` }} aria-hidden="true" />;
  return (
    <section className="impression" aria-labelledby="imp-t">
      <div className="scene" ref={box}><div className="plaque">{failed || !near ? fixe : <Suspense fallback={fixe}><Plaque motif={m} onStatus={setStatus} onFail={() => setFailed(true)} /></Suspense>}</div></div>
      <div className="texte">
        <h2 id="imp-t" className="t-h2">Regardez-le s'imprimer</h2>
        <p className="muted">Choisissez un motif, tournez la plaque du doigt.</p>
        <div className="swatches" role="radiogroup" aria-label="Motif imprimé sur la plaque" onKeyDown={keys}>
          {list.map((id) => <button key={id} type="button" className="swatch" role="radio" aria-checked={id === m} tabIndex={id === m ? 0 : -1} aria-label={motif(id).name} style={styleOf(swatchStyle(motif(id)))} onClick={() => setM(id)} />)}
        </div>
        <p className="etat" role="status"><i className={status.printing ? "actif" : ""} />{status.printing ? `Impression : ${motif(status.motif)?.name}` : motif(m)?.name}</p>
      </div>
    </section>
  );
}
