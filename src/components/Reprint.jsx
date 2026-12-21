// Photo qui se réimprime : quand l'image change, une barre verticale, comme celles du logo, la traverse
// et le nouveau motif apparaît derrière elle. La pièce reste identique, seul le verre change.
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Reprint({ src, srcSet, sizes, alt, eager, position, onState, className = "" }) {
  const box = useRef(null), top = useRef(null), barre = useRef(null);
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
    const w = box.current.clientWidth, l = Math.max(8, Math.round(w * 0.018));
    barre.current.style.width = `${l}px`;
    const opt = { duration: 1050, easing: "cubic-bezier(.62, .02, .2, 1)", fill: "both" };
    const a = top.current.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], opt);
    const b = barre.current.animate([{ transform: `translateX(${-l}px)` }, { transform: `translateX(${w}px)` }], opt);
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
      {front && <span className="barre" ref={barre} aria-hidden="true" />}
    </span>
  );
}
