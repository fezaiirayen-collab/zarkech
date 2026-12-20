// Fiche produit : photos 2D, 3D à 360°, « Voir chez moi » (réalité augmentée) et visite VR.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import ProductCard, { styleOf } from "../components/ProductCard.jsx";
import { Icon, Stepper } from "../components/ui.jsx";
import { product, products, motif, productMotifs, sizeOf, priceOf, formatPrice, imagesFor, modelUrl, swatchStyle, service, category } from "../lib/data.js";
import { addToCart, toggleFavorite } from "../lib/store.js";
import { toast } from "../lib/ui.js";
import { importImage, getImage, pickFile, coverCanvas, loadImg } from "../lib/perso.js";
import { printSize } from "../lib/atelier/print.js";
import { mockup } from "../lib/mockup.js";
import { useFavorites, useTitle } from "../hooks.js";
import NotFound from "./NotFound.jsx";

const KIND = { studio: "vue d'ensemble", face: "le motif à plat", detail: "détail du verre et des fixations", scene: "mise en situation", motif: "le motif", photo: "photo" };
const NOTE = { photo: "Photo", motif: "Motif imprimé", perso: "Aperçu de votre image" };

export default function ProductPage() {
  const { id } = useParams();
  const p = product(id);
  if (!p) return <NotFound />;
  return <Product key={p.id} p={p} />;
}

function Product({ p }) {
  const [params, setParams] = useSearchParams();
  const allowPerso = !!(p.customImage && service("customImage"));
  const allowCustom = !!(p.customSize && service("customSize"));
  const allowPose = !!(p.installable && service("installation"));
  const isTable = ["table-rect", "table-dining", "table-round", "chessboard"].includes(p.model.type);
  const qm = params.get("m"), qt = params.get("t");
  const [m, setM] = useState(p.motifs.includes(qm) || (qm === "perso" && allowPerso) ? qm : p.defaultMotif);
  const [size, setSize] = useState(p.sizes.some((s) => s.id === qt) || (qt === "sur-mesure" && allowCustom) ? qt : p.defaultSize);
  const [custom, setCustom] = useState({ w: "", h: "" });
  const [pose, setPose] = useState(false);
  const [qty, setQty] = useState(1);
  const [perso, setPerso] = useState(null);
  const [view, setView] = useState(params.get("vue") === "3d" ? "3d" : "photos");
  const [slide, setSlide] = useState(0);
  const fav = useFavorites().has(p.id);
  // barre d'achat du téléphone : seulement quand le bouton principal n'est plus à l'écran
  const mainBuy = useRef(null);
  const [barOn, setBarOn] = useState(false);
  useEffect(() => {
    const el = mainBuy.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setBarOn(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useTitle(p.name);

  const s = sizeOf(p, size === "sur-mesure" ? p.defaultSize : size);
  const base = m === "perso" ? p.defaultMotif : m;
  const mName = m === "perso" ? "Votre image" : motif(m)?.name || m;
  const price = size === "sur-mesure" ? null : priceOf(p, size);
  const priceMain = size === "sur-mesure" ? "Sur devis" : price == null ? "Prix sur demande" : formatPrice(price);
  const priceNote = size === "sur-mesure" || price == null ? "Prix confirmé avec la commande" : qty > 1 ? `${qty} × ${formatPrice(price)} = ${formatPrice(price * qty)}` : "Prix pour une pièce";

  // l'adresse suit les choix (lien partageable)
  useEffect(() => {
    const n = new URLSearchParams();
    if (m !== p.defaultMotif) n.set("m", m);
    if (size !== p.defaultSize) n.set("t", size);
    setParams(n, { replace: true });
  }, [m, size]); // eslint-disable-line react-hooks/exhaustive-deps

  // dernière image du client (même session)
  useEffect(() => {
    if (!allowPerso) return;
    const last = sessionStorage.getItem("zk-perso-current");
    if (last) getImage(last).then(async (img) => { if (img) setPerso({ ...img, img: await loadImg(img.url), lowRes: Math.max(img.width, img.height) < 1200 }); });
  }, [allowPerso]);

  // ---------- Galerie ----------
  const items = useMemo(() => {
    if (m === "perso") return perso ? [{ kind: "perso" }] : imagesFor(p, p.defaultMotif).list.filter((i) => i.kind === "face");
    return imagesFor(p, m).list;
  }, [m, perso, p]);
  const gallery = useRef(null);
  const persoBox = useRef(null);
  useEffect(() => { gallery.current?.scrollTo({ left: 0 }); setSlide(0); }, [items]);
  useEffect(() => {
    const el = persoBox.current;
    if (!el || !perso || m !== "perso") return;
    const c = mockup(perso.img, p, s);
    c.setAttribute("role", "img");
    c.setAttribute("aria-label", `${p.name} avec votre image, vue à plat`);
    el.replaceChildren(c);
  }, [perso, m, s, p]);

  // ---------- 3D et réalité augmentée ----------
  const box3d = useRef(null);
  const viewer = useRef(null);
  const viewerReady = useRef(null);
  const [loading3d, setLoading3d] = useState(false);
  const orbit = p.placement === "wall" ? "0deg 86deg auto" : isTable ? "32deg 58deg auto" : "28deg 80deg auto";
  const modelSrc = useCallback(async () => {
    const ready = modelUrl(p, s.id, base);
    if (ready) return ready;
    const { buildGlbUrl } = await import("../lib/glb.js");
    return buildGlbUrl(p, s, motif(base));
  }, [p, s, base]);
  const persoCanvas = useCallback((flip) => { const ps = printSize(p, s); return coverCanvas(perso.img, ps.cmW, ps.cmH, 1024, flip); }, [p, s, perso]);
  const ensureViewer = useCallback(() => {
    if (!viewerReady.current) viewerReady.current = import("../lib/viewer3d.js").then(({ createViewer }) => createViewer(box3d.current, `${p.name} en 3D`)).then((v) => (viewer.current = v));
    return viewerReady.current;
  }, [p]);
  const pending = useRef(null);
  const update3d = useCallback(async () => {
    if (!viewer.current) return;
    setLoading3d(true);
    const run = (async () => {
      try {
        const studio = imagesFor(p, base).list.find((i) => i.kind === "studio");
        await viewer.current.set({ src: await modelSrc(), poster: studio ? studio.small || studio.src : "", placement: p.placement, orbit, arModes: m === "perso" ? "webxr quick-look" : "scene-viewer webxr quick-look" });
        if (m === "perso" && perso) await viewer.current.applyImage(persoCanvas(true));
      } catch (err) { console.error(err); toast("La 3D n'a pas pu être chargée. Vérifiez votre connexion."); }
      finally { setLoading3d(false); }
    })();
    pending.current = run;
    return run;
  }, [p, base, modelSrc, orbit, m, perso, persoCanvas]);
  useEffect(() => { if (viewer.current) update3d(); }, [update3d]);
  useEffect(() => { if (view === "3d") ensureViewer().then(() => update3d()); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  // sur téléphone, la 3D se prépare en arrière-plan : « Chez moi » s'ouvre au premier appui
  useEffect(() => {
    if (!matchMedia("(pointer: coarse)").matches) return;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
    idle(() => ensureViewer().then(() => update3d()).catch(() => {}));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const startAR = async () => {
    if (m === "perso" && !perso) { toast("Ajoutez d'abord votre image."); return; }
    await ensureViewer();
    if (!viewer.current.el.getAttribute("src")) await update3d(); else if (pending.current) await pending.current;
    if (viewer.current.canAR) viewer.current.activateAR();
    else { const { showPhoneDialog } = await import("../lib/viewer3d.js"); showPhoneDialog(location.href, p.name); }
  };
  const startVR = async () => {
    if (m === "perso" && !perso) { toast("Ajoutez d'abord votre image."); return; }
    try {
      const { openVR } = await import("../lib/vr.js");
      await openVR({ product: p, size: s, src: await modelSrc(), canvas: m === "perso" ? persoCanvas(false) : null, title: `${p.name} · ${mName}` });
    } catch (err) { console.error(err); toast("La visite VR n'a pas pu démarrer sur cet appareil."); }
  };

  // ---------- Image du client ----------
  const takeImage = async (file) => {
    if (!file) return;
    try {
      const img = await importImage(file);
      setPerso({ ...img, img: await loadImg(img.url) });
      sessionStorage.setItem("zk-perso-current", img.id);
      setM("perso");
      toast("Image ajoutée : voyez-la en 3D ou chez vous.");
    } catch (err) { toast(err.message || "Cette image n'a pas pu être lue."); }
  };

  // ---------- Panier ----------
  const add = () => {
    if (m === "perso" && !perso) { toast("Ajoutez d'abord votre image."); return; }
    let c = null;
    if (size === "sur-mesure") {
      const w = Number(String(custom.w).replace(",", "."));
      const needH = !(p.model.type === "table-round" || p.model.type === "chessboard");
      const h = needH ? Number(String(custom.h).replace(",", ".")) : w;
      const ok = (v) => Number.isFinite(v) && v >= 10 && v <= 400;
      if (!ok(w) || !ok(h)) { toast("Indiquez les mesures en centimètres, entre 10 et 400."); return; }
      c = { w: Math.round(w), h: Math.round(h) };
    }
    addToCart({ product: p.id, motif: m, size: s.id, custom: c, perso: m === "perso" ? perso.id : null, persoName: m === "perso" ? perso.name : "", options: { pose }, qty });
    toast(`${p.name} ajouté au panier`);
  };

  const dims = p.model.type === "table-round" ? `Ø ${s.w} cm, hauteur ${s.h} cm` : s.d ? `${s.w} × ${s.d} cm, hauteur ${s.h} cm` : s.h ? `${s.w} × ${s.h} cm` : `${s.w} × ${s.w} cm`;
  const specs = [["Collection", category(p.category)?.name || ""], ["Dimensions", size === "sur-mesure" ? "Sur mesure" : dims], ["Motif", mName], ["Impression", "Numérique : le verre devient coloré et opaque"], ...p.specs.filter(([k]) => k !== "Hauteur")];
  const svc = [service("pickup"), service("delivery"), allowCustom && service("customSize"), allowPerso && service("customImage")].filter(Boolean);
  const related = [...products().filter((x) => x.category === p.category && x.id !== p.id), ...products().filter((x) => x.category !== p.category && x.featured)].slice(0, 4);

  return (
    <div className="container has-buy-bar">
      <div className="product">
        <div className="viewer">
          <div className="viewer-stage">
            <div className="gallery" ref={gallery} tabIndex={0} aria-label="Images du produit, faites défiler"
              onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
              {items.map((it, i) => (
                <figure key={`${it.kind}-${i}`} className={it.kind === "scene" ? "cover" : ""}>
                  {it.kind === "perso" ? <div className="perso-canvas" ref={persoBox} /> : (
                    <img src={it.small || it.src} srcSet={it.srcset || undefined} sizes="(min-width: 960px) 62vw, 100vw" alt={`${p.name}, ${mName} : ${KIND[it.kind] || "photo"}`} loading={i === 0 ? "eager" : "lazy"} width="1200" height="1200" />
                  )}
                  <span className="render-note">{NOTE[it.kind] || "Rendu 3D"}</span>
                </figure>
              ))}
            </div>
            {items.length > 1 && <div className="gallery-dots" aria-hidden="true">{items.map((_, i) => <span key={i} className={i === slide ? "on" : ""} />)}</div>}
            <div className="viewer-3d" ref={box3d} hidden={view !== "3d"}>{loading3d && <div className="v3d-loading">Chargement de la 3D…</div>}</div>
            <div className="viewer-tabs" role="group" aria-label="Affichage du produit">
              <button className="chip" type="button" aria-pressed={view === "photos"} onClick={() => setView("photos")}><Icon name="image" />Photos</button>
              <button className="chip" type="button" aria-pressed={view === "3d"} onClick={() => setView("3d")}><Icon name="rotate" />3D</button>
              <button className="chip" type="button" onClick={startAR}><Icon name="ar" />Chez moi</button>
              <button className="chip" type="button" onClick={startVR}><Icon name="vr" />VR</button>
            </div>
          </div>
          <div className="thumbs">
            {items.map((it, i) => (
              <button key={i} type="button" aria-current={i === slide} aria-label={`Voir ${KIND[it.kind] || "l'image"}`}
                onClick={() => { setView("photos"); gallery.current.scrollTo({ left: i * gallery.current.clientWidth, behavior: "smooth" }); }}>
                {it.kind === "perso" ? <img src={perso?.url} alt="" /> : <img src={it.small || it.src} alt="" loading="lazy" />}
              </button>
            ))}
            <button type="button" className="thumb-3d" onClick={() => setView("3d")} aria-label="Voir en 3D"><Icon name="rotate" />3D</button>
          </div>
        </div>

        <aside className="buy" aria-label="Choix et commande">
          <div className="stack">
            <h1>{p.name}</h1>
            <p className="muted">{p.short}</p>
          </div>
          <div className="price-line"><span className="price-big">{priceMain}</span><span className="t-small muted">{priceNote}</span></div>

          <div className="option-group">
            <div className="option-head"><span>Motif : <strong>{mName}</strong></span><span className="muted">{p.motifs.length} motifs</span></div>
            <div className="swatches" role="radiogroup" aria-label="Motif imprimé">
              {productMotifs(p).map((x) => <button key={x.id} type="button" className="swatch" role="radio" aria-checked={m === x.id} aria-label={x.name} style={styleOf(swatchStyle(x))} onClick={() => setM(x.id)} />)}
              {allowPerso && <button type="button" className="swatch swatch-perso" role="radio" aria-checked={m === "perso"} aria-label="Votre image" onClick={() => { if (m === "perso" && !perso) pickFile().then(takeImage); else setM("perso"); }}><Icon name="image" /></button>}
            </div>
            {allowPerso && m === "perso" && (
              <div className="perso-box" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); takeImage(e.dataTransfer.files[0]); }}>
                {perso ? (
                  <>
                    <div className="perso-preview"><img src={perso.url} alt="" /><div><strong>{perso.name}</strong><br /><button className="btn btn-ghost btn-sm" type="button" style={{ padding: 0 }} onClick={() => pickFile().then(takeImage)}>Changer d'image</button></div></div>
                    {perso.lowRes && <p className="hint">Image de petite taille : l'impression risque d'être floue sur une grande pièce.</p>}
                  </>
                ) : (
                  <>
                    <p className="t-small"><strong>Imprimez votre photo, votre logo ou votre dessin.</strong> L'image remplit toute la surface du verre.</p>
                    <button className="btn btn-ink" type="button" onClick={() => pickFile().then(takeImage)}><Icon name="upload" />Ajouter votre image</button>
                    <p className="hint">JPG, PNG ou WebP. Vous enverrez le fichier original après la commande.</p>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="option-group">
            <div className="option-head"><span>Taille : <strong>{size === "sur-mesure" ? "Sur mesure" : s.label}</strong></span></div>
            <div className="size-chips" role="radiogroup" aria-label="Taille">
              {p.sizes.map((x) => <button key={x.id} type="button" className="chip" role="radio" aria-checked={size === x.id} aria-pressed={size === x.id} onClick={() => setSize(x.id)}>{x.label}</button>)}
              {allowCustom && <button type="button" className="chip" role="radio" aria-checked={size === "sur-mesure"} aria-pressed={size === "sur-mesure"} onClick={() => setSize("sur-mesure")}><Icon name="ruler" />Sur mesure</button>}
            </div>
            {size === "sur-mesure" && (
              <div>
                <div className="custom-size">
                  <div className="field"><label htmlFor="cw">{p.model.type === "table-round" ? "Diamètre (cm)" : "Largeur (cm)"}</label><input className="input" id="cw" inputMode="numeric" value={custom.w} placeholder={String(s.w)} onChange={(e) => setCustom({ ...custom, w: e.target.value })} /></div>
                  {!(p.model.type === "table-round" || p.model.type === "chessboard") && <div className="field"><label htmlFor="ch">{isTable ? "Profondeur (cm)" : "Hauteur (cm)"}</label><input className="input" id="ch" inputMode="numeric" value={custom.h} placeholder={String(s.d || s.h || "")} onChange={(e) => setCustom({ ...custom, h: e.target.value })} /></div>}
                </div>
                <p className="hint" style={{ marginTop: 8 }}>Mesures à confirmer avec nous avant l'impression. La 3D et la réalité augmentée montrent la taille {s.label}.</p>
              </div>
            )}
          </div>

          {allowPose && <label className="check"><input type="checkbox" checked={pose} onChange={(e) => setPose(e.target.checked)} /> <span>{service("installation").label} <span className="muted t-small">({service("installation").text})</span></span></label>}

          <div className="option-group"><div className="option-head"><span>Quantité</span></div><Stepper value={qty} onChange={setQty} label="Quantité" /></div>

          <div className="buy-actions">
            <button ref={mainBuy} className="btn btn-primary btn-block btn-lg" type="button" onClick={add}>Ajouter au panier</button>
            <button className="btn btn-secondary btn-block" type="button" onClick={startAR}><Icon name="ar" />Voir chez moi, à taille réelle</button>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-ghost" type="button" aria-pressed={fav} onClick={() => toast(toggleFavorite(p.id) ? "Ajouté aux favoris" : "Retiré des favoris")}><Icon name="heart" style={{ fill: fav ? "currentColor" : "none" }} />{fav ? "Dans vos favoris" : "Favori"}</button>
              <button className="btn btn-ghost" type="button" onClick={() => { const d = { title: p.name, text: `${p.name} en ${mName} : ${p.short}`, url: location.href }; navigator.share ? navigator.share(d).catch(() => {}) : navigator.clipboard?.writeText(location.href).then(() => toast("Lien copié")); }}><Icon name="share" />Partager</button>
            </div>
          </div>
          {svc.length > 0 && <ul className="service-list">{svc.map((x) => <li key={x.label}><Icon name={x.label.startsWith("Retrait") ? "store" : x.label.startsWith("Livraison") ? "truck" : "check"} /><span><strong>{x.label}</strong> · {x.text}</span></li>)}</ul>}
        </aside>
      </div>

      <div className="product-info">
        <section className="stack" aria-labelledby="desc-title">
          <h2 id="desc-title" className="t-sub">Description</h2>
          <p className="measure">{p.description}</p>
          {p.care && <><h3 className="t-sub" style={{ marginTop: 24 }}>Entretien</h3><p className="measure">{p.care}</p></>}
          <p className="t-small muted">Les images de cette page sont des rendus 3D réalisés à partir des dimensions du produit.</p>
        </section>
        <section aria-labelledby="specs-title">
          <h2 id="specs-title" className="t-sub" style={{ marginBottom: 12 }}>Caractéristiques</h2>
          <dl className="specs">{specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </section>
      </div>

      {related.length > 0 && (
        <section className="section" aria-labelledby="rel-title">
          <div className="section-head"><h2 id="rel-title" className="t-heading">Vous aimerez aussi</h2></div>
          <div className="grid-products">{related.map((x) => <ProductCard key={x.id} p={x} />)}</div>
        </section>
      )}

      <div className={`buy-bar ${barOn ? "" : "is-off"}`} aria-hidden={!barOn}>
        <div className="price-big">{priceMain}<small>{mName} · {size === "sur-mesure" ? "Sur mesure" : s.label}</small></div>
        <button className="btn btn-primary" type="button" onClick={add}>Ajouter au panier</button>
      </div>
      <Link to="/boutique" className="visually-hidden">Retour à la boutique</Link>
    </div>
  );
}
