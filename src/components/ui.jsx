// Petits composants d'interface communs.
import { useEffect, useRef } from "react";
import { NAME, SYMBOLE } from "./logo-paths.js";

export function Icon({ name, className = "icon", style }) {
  return <svg className={className} style={style} aria-hidden="true" focusable="false"><use href={`#i-${name}`} /></svg>;
}

/** Logo Zarkesh pour l'en-tête, comme le logo fourni : le symbole, le nom dessous (rien à droite) ; il prend la couleur du texte */
const NOM_Y = 732.9; // haut du nom, mesuré depuis le haut du symbole (même dessin que public/assets/logo/logo.svg)
export function Logo() {
  return (
    <svg viewBox={`0 0 ${NAME.w / 10} ${NOM_Y + NAME.h / 10}`} aria-hidden="true" focusable="false">
      <path transform="translate(.7 0)" d={SYMBOLE.d} />
      <path transform={`translate(0 ${NOM_Y}) scale(.1)`} d={NAME.d} />
    </svg>
  );
}

/** Champ de formulaire : étiquette, saisie, message d'erreur relié */
export function Field({ id, label, def, err, type = "text", ...rest }) {
  return (
    <div className="field">
      <label htmlFor={`f-${id}`}>{label}</label>
      <input className="input" id={`f-${id}`} name={id} type={type} defaultValue={def || ""} aria-invalid={err ? "true" : undefined} aria-describedby={err ? `e-${id}` : undefined} {...rest} />
      {err && <span className="error" id={`e-${id}`}>{err}</span>}
    </div>
  );
}

/** Feuille qui monte du bas (téléphone) ou s'ouvre au centre (ordinateur) */
export function Sheet({ open, onClose, title, children }) {
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !panel.current) return;
      // le clavier reste dans la feuille
      const f = [...panel.current.querySelectorAll("a[href], button:not([disabled]), input, select, textarea")].filter((x) => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => (panel.current?.querySelector("[data-focus]") || panel.current?.querySelector("input, button, a"))?.focus(), 60);
    return () => { clearTimeout(t); document.documentElement.style.overflow = ""; document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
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

export function Stepper({ value, onChange, label = "Quantité" }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} aria-label="Diminuer la quantité"><Icon name="minus" /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(Math.min(99, value + 1))} aria-label="Augmenter la quantité"><Icon name="plus" /></button>
    </div>
  );
}

/** « background-image:url(...) » → objet de style React */
export function styleOf(css) {
  const out = {};
  for (const part of String(css || "").split(/;(?![^(]*\))/)) {
    const i = part.indexOf(":");
    if (i > 0) out[part.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = part.slice(i + 1).trim();
  }
  return out;
}
