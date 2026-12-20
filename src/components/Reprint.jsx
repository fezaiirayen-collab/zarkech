// Photo qui se réimprime : quand l'image change, la fente oblique du logo la traverse
// et le nouveau motif apparaît derrière elle. La pièce reste identique, seul le verre change.
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const PENTE = 0.7855; // dx/dy des obliques du logo
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Reprint({ src, srcSet, sizes, alt, eager, position, onState, className = "" }) {
  const box = useRef(null), top = useRef(null), slit = useRef(null);
  const [base, setBase] = useState({ src, srcSet });
  const [front, setFront] = useState(null);
  const target = useRef(src);

  useEffect(() => {
    if (src === target.current) return;
    target.current = src;
    let alive = true;
    onState?.(true);
    const im = new Image();
    if (sizes) im.sizes = sizes;
    if (srcSet) im.srcset = srcSet;
    im.src = src;
    im.decode().catch(() => {}).then(() => {
      if (!alive) return;
      const r = box.current?.getBoundingClientRect();
      const seen = r && r.bottom > 0 && r.top < innerHeight && !document.hidden;
      if (still() || !seen) { setBase({ src, srcSet }); setFront(null); onState?.(false); } else setFront({ src, srcSet });
    });
    return () => { alive = false; };
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!front) return;
    const w = box.current.clientWidth, h = box.current.clientHeight, k = h * PENTE, band = Math.max(18, w * 0.034);
    const at = (x) => `polygon(0px 0px, ${x + k}px 0px, ${x}px ${h}px, 0px ${h}px)`;
    Object.assign(slit.current.style, { width: `${k + band}px`, clipPath: `polygon(${k}px 0, ${k + band}px 0, ${band}px 100%, 0 100%)` });
    const opt = { duration: 1050, easing: "cubic-bezier(.62, .02, .2, 1)", fill: "both" };
    const a = top.current.animate([{ clipPath: at(-k) }, { clipPath: at(w) }], opt);
    const b = slit.current.animate([{ transform: `translateX(${-k - band}px)` }, { transform: `translateX(${w}px)` }], opt);
    let done = false;
    const end = () => { if (done) return; done = true; setBase(front); setFront((f) => (f === front ? null : f)); onState?.(false); };
    a.onfinish = end;
    return () => { a.cancel(); b.cancel(); if (!done) { done = true; setBase(front); } };
  }, [front]); // eslint-disable-line react-hooks/exhaustive-deps

  const style = position ? { objectPosition: position } : undefined;
  return (
    <span className={`reprint ${className}`} ref={box}>
      <img src={base.src} srcSet={base.srcSet || undefined} sizes={sizes} alt={alt || ""} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} style={style} />
      {front && <img ref={top} src={front.src} srcSet={front.srcSet || undefined} sizes={sizes} alt="" style={style} />}
      {front && <span className="fente" ref={slit} aria-hidden="true" />}
    </span>
  );
}
