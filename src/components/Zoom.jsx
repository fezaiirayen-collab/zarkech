// Photos en plein écran : on passe de l'une à l'autre au doigt, aux boutons ou au clavier ;
// toucher la photo l'agrandit à l'endroit touché, toucher encore la réduit.
import { useEffect, useRef, useState } from "react";
import { Icon } from "./ui.jsx";
import { prefersReducedMotion } from "../hooks.js";

const FOIS = 2;

export default function Zoom({ items, start = 0, onClose }) {
  const box = useRef(null), piste = useRef(null), [i, setI] = useState(start), [pres, setPres] = useState(false);

  useEffect(() => {
    const d = box.current, t = piste.current;
    if (!d.open) d.showModal();
    t.scrollTo({ left: start * t.clientWidth, behavior: "instant" });
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, [start]);

  const reduire = () => {
    for (const f of piste.current.children) { const im = f.querySelector("img"); im.style.width = im.style.height = ""; f.classList.remove("pres"); }
    setPres(false);
  };
  const aller = (d) => {
    const t = piste.current, n = Math.max(0, Math.min(items.length - 1, i + d));
    reduire();
    requestAnimationFrame(() => t.scrollTo({ left: n * t.clientWidth, behavior: prefersReducedMotion() ? "instant" : "smooth" }));
  };
  const toucher = (e) => {
    const f = e.currentTarget, im = f.querySelector("img");
    if (pres) return reduire();
    if (!im.naturalWidth) return;
    const b = im.getBoundingClientRect(), r = im.naturalWidth / im.naturalHeight, w = Math.min(b.width, b.height * r), h = w / r;
    const x = (e.clientX - b.x - (b.width - w) / 2) / w, y = (e.clientY - b.y - (b.height - h) / 2) / h;
    f.classList.add("pres");
    im.style.width = `${w * FOIS}px`; im.style.height = `${h * FOIS}px`;
    f.scrollTo({ left: x * w * FOIS - f.clientWidth / 2, top: y * h * FOIS - f.clientHeight / 2, behavior: "instant" });
    setPres(true);
  };
  // à la souris, la photo agrandie suit le pointeur
  const suivre = (e) => {
    if (!pres || e.pointerType !== "mouse") return;
    const f = e.currentTarget;
    f.scrollLeft = (e.clientX / f.clientWidth) * (f.scrollWidth - f.clientWidth);
    f.scrollTop = (e.clientY / f.clientHeight) * (f.scrollHeight - f.clientHeight);
  };
  const touche = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); aller(d); } };

  return (
    <dialog className="zoom" ref={box} aria-label="Photos en grand" onClose={onClose} onKeyDown={touche}>
      <div className={`zoom-piste ${pres ? "fixe" : ""}`} ref={piste} onScroll={(e) => { if (e.target === e.currentTarget) setI(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth))); }}>
        {items.map((it) => <figure key={it.src} onClick={toucher} onPointerMove={suivre}><img src={it.src} srcSet={it.srcset || undefined} sizes="100vw" alt={it.alt} draggable="false" /></figure>)}
      </div>
      <button className="icon-btn zoom-fermer" type="button" onClick={() => box.current.close()} aria-label="Fermer"><Icon name="close" /></button>
      {items.length > 1 && (
        <>
          <button className="round round-light zoom-prec" type="button" disabled={i === 0} onClick={() => aller(-1)} aria-label="Photo précédente"><Icon name="arrow-left" /></button>
          <button className="round round-light zoom-suiv" type="button" disabled={i === items.length - 1} onClick={() => aller(1)} aria-label="Photo suivante"><Icon name="arrow-right" /></button>
          <p className="zoom-compte num" role="status">{i + 1} sur {items.length}</p>
        </>
      )}
    </dialog>
  );
}
