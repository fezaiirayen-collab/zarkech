// Bande à défiler : au doigt sur téléphone, avec deux flèches sur ordinateur.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./ui.jsx";
import { prefersReducedMotion } from "../hooks.js";

export default function Rail({ className = "", label, head, children }) {
  const ref = useRef(null), [pos, setPos] = useState({ start: true, end: false });
  const read = useCallback(() => {
    const el = ref.current;
    if (el) setPos({ start: el.scrollLeft < 4, end: el.scrollLeft > el.scrollWidth - el.clientWidth - 4 });
  }, []);
  useEffect(() => {
    read();
    const ro = new ResizeObserver(read);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [read, children]);
  const go = (d) => ref.current.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  return (
    <>
      {head && (
        <div className="section-head">
          {head}
          {!(pos.start && pos.end) && (
            <div className="rail-nav">
              <button className="round" type="button" onClick={() => go(-1)} disabled={pos.start} aria-label="Précédent"><Icon name="arrow-left" /></button>
              <button className="round" type="button" onClick={() => go(1)} disabled={pos.end} aria-label="Suivant"><Icon name="arrow-right" /></button>
            </div>
          )}
        </div>
      )}
      <div className={`rail bleed ${className}`} ref={ref} onScroll={read} role="group" aria-label={label} tabIndex={0}>{children}</div>
    </>
  );
}
