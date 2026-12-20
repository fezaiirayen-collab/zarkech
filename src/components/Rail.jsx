// Bande à défiler : glisser au doigt, flèches sur ordinateur, barre de progression.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./ui.jsx";

export default function Rail({ className = "", label, head, children, bar = true }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ x: 0, w: 1, start: true, end: false });
  const read = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setPos({ x: max > 4 ? el.scrollLeft / max : 0, w: Math.min(1, el.clientWidth / el.scrollWidth), start: el.scrollLeft < 4, end: el.scrollLeft > max - 4 });
  }, []);
  useEffect(() => {
    read();
    const ro = new ResizeObserver(read);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [read, children]);
  const go = (d) => ref.current.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const fits = pos.start && pos.end;
  return (
    <>
      {head && (
        <div className="section-head">
          {head}
          {!fits && (
            <div className="rail-nav">
              <button className="round round-light" style={{ boxShadow: "inset 0 0 0 1.5px var(--encre)" }} type="button" onClick={() => go(-1)} disabled={pos.start} aria-label="Précédent"><Icon name="arrow-left" /></button>
              <button className="round" type="button" onClick={() => go(1)} disabled={pos.end} aria-label="Suivant"><Icon name="arrow-right" /></button>
            </div>
          )}
        </div>
      )}
      <div className={`rail bleed ${className}`} ref={ref} onScroll={read} role="group" aria-label={label} tabIndex={0}>{children}</div>
      {bar && !fits && <div className="rail-bar" aria-hidden="true"><i style={{ transform: `translateX(${pos.x * (1 - pos.w) * 100}%) scaleX(${pos.w})` }} /></div>}
    </>
  );
}
