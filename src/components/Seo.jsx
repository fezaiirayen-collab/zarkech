// Tient à jour le titre, la description et l'image de partage quand on change de page.
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { data, category, motif, url } from "../lib/data.js";
import { metaFor } from "../lib/seo.js";

const set = (sel, make, attr, value) => {
  let el = document.head.querySelector(sel);
  if (!value) { el?.remove(); return; }
  if (!el) { el = make(); document.head.appendChild(el); }
  el.setAttribute(attr, value);
};
const meta = (key, name) => () => { const m = document.createElement("meta"); m.setAttribute(key, name); return m; };

export default function Seo() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    const m = metaFor(pathname, data()), q = new URLSearchParams(search), shop = data().settings.shop?.name || "Zarkesh";
    // un rayon ou un motif filtré porte son propre titre
    const sub = pathname.startsWith("/boutique") && (category(q.get("cat"))?.name || (motif(q.get("motif")) && `Motif ${motif(q.get("motif")).name}`));
    const title = sub ? `${sub} · ${shop}` : m.title, image = url(m.image), here = new URL(url(pathname.replace(/^\//, ""))).href;
    document.title = title;
    set('meta[name="description"]', meta("name", "description"), "content", m.description);
    set('meta[name="robots"]', meta("name", "robots"), "content", m.noindex ? "noindex" : "");
    set('link[rel="canonical"]', () => Object.assign(document.createElement("link"), { rel: "canonical" }), "href", here);
    for (const [k, v] of [["og:title", title], ["og:description", m.description], ["og:image", image], ["og:url", here]]) set(`meta[property="${k}"]`, meta("property", k), "content", v);
  }, [pathname, search]);
  return null;
}
