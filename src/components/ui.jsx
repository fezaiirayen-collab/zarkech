// Petits composants d'interface communs.
import { useEffect, useRef } from "react";
import { useReveal } from "../hooks.js";

export function Icon({ name, className = "icon", style }) {
  return <svg className={className} style={style} aria-hidden="true" focusable="false"><use href={`#i-${name}`} /></svg>;
}

export function Logo() {
  return <svg viewBox="0 0 64 64" aria-hidden="true"><use href="#i-logo" /></svg>;
}

/** Bloc qui apparaît en glissant vers le haut quand il entre à l'écran */
export function Reveal({ as: Tag = "div", className = "", children, ...rest }) {
  const ref = useReveal();
  return <Tag ref={ref} className={`reveal ${className}`} {...rest}>{children}</Tag>;
}

/** Feuille qui monte du bas (téléphone) ou s'ouvre au centre (ordinateur) */
export function Sheet({ open, onClose, title, children }) {
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    setTimeout(() => panel.current?.querySelector("input, button, a")?.focus(), 60);
    return () => { document.documentElement.style.overflow = ""; document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [open, onClose]);
  return (
    <div className="sheet" data-open={open ? "" : undefined} hidden={!open} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet-panel" ref={panel}>
        <div className="sheet-grip" />
        <div className="sheet-head">
          <strong className="t-sub">{title}</strong>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Stepper({ value, onChange, label }) {
  return (
    <div className="stepper" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} aria-label="Retirer une pièce"><Icon name="minus" /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(Math.min(99, value + 1))} aria-label="Ajouter une pièce"><Icon name="plus" /></button>
    </div>
  );
}
