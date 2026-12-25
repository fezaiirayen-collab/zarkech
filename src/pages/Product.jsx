// Fiche produit : photos, 3D à 360°, « Chez moi » (réalité augmentée) et visite VR.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard.jsx";
import Rail from "../components/Rail.jsx";
import Reprint from "../components/Reprint.jsx";
import Vues from "../components/Vues.jsx";
import Zoom from "../components/Zoom.jsx";
import { Icon, Stepper, styleOf } from "../components/ui.jsx";
import { product, products, motif, productMotifs, imageUnique, verreTeinte, sizeOf, priceOf, formatPrice, imagesFor, modelUrl, swatchStyle, service, category, settings, url } from "../lib/data.js";
import { addToCart, toggleFavorite } from "../lib/store.js";
import { toast } from "../lib/ui.js";
import { importImage, getImage, pickFile, coverCanvas, loadImg } from "../lib/perso.js";
import { printSize } from "../lib/atelier/print.js";
import { mockup } from "../lib/mockup.js";
import { focus } from "../lib/pieces.js";
import { useFavorites } from "../hooks.js";
import NotFound from "./NotFound.jsx";

const ORDER = ["photo", "scene", "studio", "face", "detail", "motif"];
const KIND = { studio: "vue d'ensemble", face: "le motif à plat", detail: "détail du verre et des fixations", scene: "mise en situation", motif: "le motif", photo: "photo" };
const KIND_UNIQUE = { ...KIND, face: "vue de face", detail: "détail du cadre et du verre" }; // tableau vendu avec sa seule image
const KIND_VERRE = { ...KIND, face: "vue de face", detail: "détail du verre et des pieds" }; // verre teinté et transparent
const sorted = (l) => [...l].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));

export default function ProductPage() {
  const p = product(useParams().id);
  return p ? <Product key={p.id} p={p} /> : <NotFound />;
}

function Product({ p }) {
  const [params, setParams] = useSearchParams(), qm = params.get("m"), qt = params.get("t");
  const allowPerso = !!(p.customImage && service("customImage")), allowCustom = !!(p.customSize && service("customSize")), allowPose = !!(p.installable && service("installation"));
  const isTable = ["table-rect", "table-verre", "table-dining", "table-round", "chessboard"].includes(p.model.type), oneSide = p.model.type === "table-round" || p.model.type === "chessboard";
  const [m, setM] = useState(p.motifs.includes(qm) || (qm === "perso" && allowPerso) ? qm : p.defaultMotif);
  const [size, setSize] = useState(p.sizes.some((s) => s.id === qt) || (qt === "sur-mesure" && allowCustom) ? qt : p.defaultSize);
  const [custom, setCustom] = useState({ w: "", h: "" }), [pose, setPose] = useState(false), [qty, setQty] = useState(1), [perso, setPerso] = useState(null);
  const [view, setView] = useState(params.get("vue") === "3d" ? "3d" : "photos"), [slide, setSlide] = useState(0), [zoom, setZoom] = useState(null);
  const fav = useFavorites().has(p.id), c = category(p.category), unique = imageUnique(p), teinte = verreTeinte(p), kind = unique ? KIND_UNIQUE : teinte ? KIND_VERRE : KIND;

  // barre d'achat du téléphone : seulement quand le bouton principal n'est plus à l'écran
  const mainBuy = useRef(null), [barOn, setBarOn] = useState(false);
  useEffect(() => { const io = new IntersectionObserver(([e]) => setBarOn(!e.isIntersecting && e.boundingClientRect.top < 0)); io.observe(mainBuy.current); return () => io.disconnect(); }, []);

  const s = sizeOf(p, size === "sur-mesure" ? p.defaultSize : size), base = m === "perso" ? p.defaultMotif : m;
  const mName = m === "perso" ? "Votre image" : motif(m)?.name || m, sizeName = size === "sur-mesure" ? "Sur mesure" : s.label;
  const titre = unique ? p.name : `${p.name}, ${mName}`, choix = unique ? sizeName : `${mName}, ${sizeName}`, uneTaille = p.sizes.length === 1 && !allowCustom;
  const price = size === "sur-mesure" ? null : priceOf(p, size), priceMain = size === "sur-mesure" ? "Sur devis" : price == null ? "Prix sur demande" : formatPrice(price);
  const priceNote = price == null ? "Nous le confirmons avec votre commande." : qty > 1 ? `${qty} exemplaires : ${formatPrice(price * qty)}` : "";

  // l'adresse suit les choix (lien partageable)
  useEffect(() => {
    const n = new URLSearchParams();
    if (m !== p.defaultMotif) n.set("m", m);
    if (size !== p.defaultSize) n.set("t", size);
    setParams(n, { replace: true, preventScrollReset: true });
  }, [m, size]); // eslint-disable-line react-hooks/exhaustive-deps

  // dernière image du client (même session)
  useEffect(() => {
    const last = allowPerso && sessionStorage.getItem("zk-perso-current");
    if (last) getImage(last).then(async (img) => { if (img) setPerso({ ...img, img: await loadImg(img.url), lowRes: Math.max(img.width, img.height) < 1200 }); });
  }, [allowPerso]);

  // ---------- Photos ----------
  const items = useMemo(() => (m === "perso" ? (perso ? [{ kind: "perso" }] : imagesFor(p, p.defaultMotif).list.filter((i) => i.kind === "face")) : sorted(imagesFor(p, m).list)), [m, perso, p]);
  const gallery = useRef(null), persoBox = useRef(null);
  const kinds = items.map((i) => i.kind).join();
  useEffect(() => { gallery.current?.scrollTo({ left: 0 }); setSlide(0); }, [kinds]);
  useEffect(() => {
    if (!persoBox.current || !perso || m !== "perso") return;
    const cv = mockup(perso.img, p, s);
    cv.setAttribute("role", "img"); cv.setAttribute("aria-label", `${p.name} avec votre image, vue à plat`);
    persoBox.current.replaceChildren(cv);
  }, [perso, m, s, p]);

  // ---------- 3D et réalité augmentée ----------
  const box3d = useRef(null), viewer = useRef(null), viewerReady = useRef(null), pending = useRef(null), [loading3d, setLoading3d] = useState(false);
  const orbit = p.placement === "wall" ? "0deg 86deg auto" : isTable ? "32deg 58deg auto" : "28deg 80deg auto";
  const modelSrc = useCallback(async () => modelUrl(p, s.id, base) || (teinte && modelUrl(p, p.defaultSize, base)) || (await import("../lib/glb.js")).buildGlbUrl(p, s, motif(base)), [p, s, base, teinte]);
  const persoCanvas = useCallback((flip) => { const ps = printSize(p, s); return coverCanvas(perso.img, ps.cmW, ps.cmH, 1024, flip); }, [p, s, perso]);
  const ensureViewer = useCallback(() => {
    if (!viewerReady.current) viewerReady.current = import("../lib/viewer3d.js").then(({ createViewer }) => createViewer(box3d.current, `${p.name} en 3D`)).then((v) => (viewer.current = v));
    return viewerReady.current;
  }, [p]);
  const update3d = useCallback(async () => {
    if (!viewer.current) return;
    setLoading3d(true);
    pending.current = (async () => {
      try {
        const st = imagesFor(p, base).list.find((i) => i.kind === "studio");
        await viewer.current.set({ src: await modelSrc(), poster: st ? st.small || st.src : "", placement: p.placement, orbit, taille: s.id, plat: isTable, teinte, reflets: p.salon ? url(`assets/salons/${p.salon}/reflets.hdr`) : "", arModes: m === "perso" ? "webxr quick-look" : "scene-viewer webxr quick-look" });
        if (m === "perso" && perso) await viewer.current.applyImage(persoCanvas(true));
      } catch (err) { console.error(err); toast("La 3D n'a pas pu être chargée. Vérifiez votre connexion."); } finally { setLoading3d(false); }
    })();
    return pending.current;
  }, [p, base, modelSrc, orbit, m, perso, persoCanvas]);
  useEffect(() => { if (viewer.current) update3d(); }, [update3d]);
  useEffect(() => { if (view === "3d") ensureViewer().then(() => update3d()).catch(() => toast("La 3D n'a pas pu être chargée. Vérifiez votre connexion.")); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  // sur téléphone, la 3D se prépare en arrière-plan : « Chez moi » s'ouvre au premier appui
  useEffect(() => {
    if (!matchMedia("(pointer: coarse)").matches) return;
    (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => ensureViewer().then(() => update3d()).catch(() => {}));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const needImage = () => { if (m === "perso" && !perso) { toast("Ajoutez d'abord votre image."); return true; } return false; };
  const startAR = async () => {
    if (needImage()) return;
    try {
      await ensureViewer();
      if (!viewer.current.el.getAttribute("src")) await update3d(); else if (pending.current) await pending.current;
      if (viewer.current.canAR) viewer.current.activateAR(); else (await import("../lib/viewer3d.js")).showPhoneDialog(location.href, p.name);
    } catch (err) { console.error(err); toast("La 3D n'a pas pu être chargée. Vérifiez votre connexion."); }
  };
  const startVR = async () => {
    if (needImage()) return;
    try { await (await import("../lib/vr.js")).openVR({ product: p, size: s, src: await modelSrc(), motif: base, canvas: m === "perso" ? persoCanvas(false) : null, title: unique ? p.name : `${p.name} · ${mName}` }); } catch (err) { console.error(err); toast("La visite VR n'a pas pu démarrer sur cet appareil."); }
  };

  // ---------- Image du client ----------
  const takeImage = async (file) => {
    if (!file) return;
    try {
      const img = await importImage(file);
      setPerso({ ...img, img: await loadImg(img.url) }); sessionStorage.setItem("zk-perso-current", img.id); setM("perso");
      toast("Image ajoutée : voyez-la en 3D ou chez vous.");
    } catch (err) { toast(err.message || "Cette image n'a pas pu être lue."); }
  };

  // ---------- Panier ----------
  const add = () => {
    if (needImage()) return;
    let cm = null;
    if (size === "sur-mesure") {
      const w = Number(String(custom.w).replace(",", ".")), h = oneSide ? w : Number(String(custom.h).replace(",", ".")), ok = (v) => Number.isFinite(v) && v >= 10 && v <= 400;
      if (!ok(w) || !ok(h)) { toast("Indiquez les mesures en centimètres, entre 10 et 400."); document.getElementById(ok(w) ? "ch" : "cw")?.focus(); return; }
      cm = { w: Math.round(w), h: Math.round(h) };
    }
    addToCart({ product: p.id, motif: m, size: s.id, custom: cm, perso: m === "perso" ? perso.id : null, persoName: m === "perso" ? perso.name : "", options: { pose }, qty });
    toast(`${p.name} ajouté au panier`);
  };

  const dims = p.model.type === "table-round" ? `Ø ${s.w} cm, hauteur ${s.h} cm` : s.d ? `${s.w} × ${s.d} cm, hauteur ${s.h} cm` : s.h ? `${s.w} × ${s.h} cm` : `${s.w} × ${s.w} cm`;
  const specs = [["Dimensions", size === "sur-mesure" ? "Sur mesure" : dims], ...(unique ? [] : teinte ? [["Finition", mName], ["Verre", "Transparent : on voit à travers"]] : [["Motif", mName], ["Impression", "Numérique : le verre devient coloré et opaque"]]), ...p.specs.filter(([k]) => k !== "Hauteur")];
  const same = m !== "perso" ? products().filter((x) => x.id !== p.id && x.motifs.includes(m)) : [], related = same.length >= 3 ? same : [...same, ...products().filter((x) => x.id !== p.id && !same.includes(x) && (x.category === p.category || x.featured))].slice(0, 8);
  const P = service("pickup"), L = service("delivery");

  return (
    <div className="container has-barre">
      <nav className="fil" aria-label="Fil d'Ariane"><Link to="/boutique">Produits</Link><span aria-hidden="true">/</span>{c && <Link to={`/boutique?cat=${c.id}`}>{c.name}</Link>}<span aria-hidden="true">/</span><span>{p.name}</span></nav>
      <div className="fiche">
        <div className={`visu ${view === "3d" ? "en-3d" : ""}`}>
          <Vues vue={view} onPhotos={() => setView("photos")} on3d={() => setView("3d")} onChezMoi={startAR} onVR={startVR} />
          <div className="galerie">
          <div className="pellicule" ref={gallery} tabIndex={0} role="group" aria-label="Photos du produit" onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
            {items.map((it, i) => (
              <figure key={it.kind + (it.kind === "photo" ? i : "")}>
                {it.kind === "perso" ? <div className="perso-canvas" ref={persoBox} />
                  : i === 0 ? <Reprint src={it.src} srcSet={it.srcset} sizes="(min-width: 960px) 60vw, 75vw" eager position={it.kind === "scene" ? focus(p.id) : undefined} alt={`${titre} : ${kind[it.kind]}`} />
                    : <img src={it.small || it.src} srcSet={it.srcset || undefined} sizes="(min-width: 960px) 30vw, 55vw" alt={`${titre} : ${kind[it.kind]}`} loading="lazy" width="1200" height="1200" />}
                {it.kind !== "perso" && <button className="agrandir" type="button" aria-label={`Agrandir : ${kind[it.kind]}`} onClick={() => setZoom(i)} />}
                {i === 0 && it.kind !== "photo" && <span className="etiquette">{it.kind === "perso" ? "Aperçu de votre image" : it.kind === "motif" ? "Motif imprimé" : "Rendu 3D"}</span>}
              </figure>
            ))}
          </div>
          {zoom != null && <Zoom start={zoom} onClose={() => setZoom(null)} items={items.map((it) => ({ ...it, alt: `${titre} : ${kind[it.kind]}` }))} />}
          {items.length > 1 && <div className="curseur" aria-hidden="true"><i style={{ transform: `translateX(${(slide / items.length) * 100}%) scaleX(${1 / items.length})` }} /></div>}
          <div className={`vue3d ${loading3d ? "charge" : ""}`} ref={box3d} hidden={view !== "3d"}>{loading3d && <div className="v3d-loading" role="status">Chargement de la 3D…</div>}</div>
          </div>
        </div>

        <section className="achat" aria-label="Choix et commande">
          <div className="achat-tete">
            <h1>{p.name}</h1>
            <button className="icon-btn coeur desktop-only" type="button" aria-pressed={fav} aria-label={fav ? "Retirer des favoris" : "Ajouter aux favoris"} onClick={() => toast(toggleFavorite(p.id) ? "Ajouté aux favoris" : "Retiré des favoris")}><Icon name="heart" /></button>
            <p className="muted">{p.short}</p>
            <p className="prix-grand num">{priceMain}</p>
            {priceNote && <p className="t-small muted num">{priceNote}</p>}
          </div>

          {!unique && <div className="option">
            <div className="option-tete"><span>{teinte ? "Finition" : "Motif"} : <strong>{mName}</strong></span></div>
            <div className="swatches" role="radiogroup" aria-label={teinte ? "Finition du verre" : "Motif imprimé"}>
              {productMotifs(p).map((x) => <button key={x.id} type="button" className="swatch" role="radio" aria-checked={m === x.id} aria-label={x.name} title={x.name} style={styleOf(swatchStyle(x))} onClick={() => setM(x.id)} />)}
              {allowPerso && <button type="button" className="swatch swatch-perso" role="radio" aria-checked={m === "perso"} aria-label="Votre image" title="Votre image" onClick={() => { if (m === "perso" && !perso) pickFile().then(takeImage); else setM("perso"); }}><Icon name="image" /></button>}
            </div>
            {allowPerso && m === "perso" && (
              <div className="perso-box" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); takeImage(e.dataTransfer.files[0]); }}>
                {perso ? (
                  <>
                    <div className="perso-preview"><img src={perso.url} alt="" /><div><strong>{perso.name}</strong><br /><button className="btn btn-ghost btn-sm" type="button" style={{ padding: 0, minHeight: 32 }} onClick={() => pickFile().then(takeImage)}>Changer d'image</button></div></div>
                    {perso.lowRes && <p className="hint">Image de petite taille : l'impression risque d'être floue en grand format.</p>}
                  </>
                ) : (
                  <>
                    <p className="t-small"><strong>Imprimez votre photo, votre logo ou votre dessin.</strong> L'image remplit toute la surface du verre.</p>
                    <button className="btn btn-ink" type="button" onClick={() => pickFile().then(takeImage)}><Icon name="upload" />Ajouter votre image</button>
                    <p className="hint">JPG, PNG ou WebP. Gardez le fichier original : nous vous le demanderons après la commande.</p>
                  </>
                )}
              </div>
            )}
          </div>}

          <div className="option">
            <div className="option-tete"><span>Taille : <strong>{sizeName}</strong></span>{allowCustom && <Link className="t-small" to="/conseils">Bien mesurer</Link>}</div>
            {!uneTaille && <div className="tailles" role="radiogroup" aria-label="Taille">
              {p.sizes.map((x) => <button key={x.id} type="button" className="chip" role="radio" aria-checked={size === x.id} onClick={() => setSize(x.id)}>{x.label}</button>)}
              {allowCustom && <button type="button" className="chip" role="radio" aria-checked={size === "sur-mesure"} onClick={() => setSize("sur-mesure")}><Icon name="ruler" />Sur mesure</button>}
            </div>}
            {size === "sur-mesure" && (
              <div style={{ display: "grid", gap: 8 }}>
                <div className="mesures">
                  <div className="field"><label htmlFor="cw">{p.model.type === "table-round" ? "Diamètre (cm)" : oneSide ? "Côté (cm)" : "Largeur (cm)"}</label><input className="input" id="cw" inputMode="decimal" value={custom.w} placeholder={String(s.w)} onChange={(e) => setCustom({ ...custom, w: e.target.value })} /></div>
                  {!oneSide && <div className="field"><label htmlFor="ch">{isTable ? "Profondeur (cm)" : "Hauteur (cm)"}</label><input className="input" id="ch" inputMode="decimal" value={custom.h} placeholder={String(s.d || s.h || "")} onChange={(e) => setCustom({ ...custom, h: e.target.value })} /></div>}
                </div>
                <p className="hint">Nous confirmons les mesures avec vous avant l'impression. La 3D montre la taille {s.label}.</p>
              </div>
            )}
          </div>

          {allowPose && <label className="check"><input type="checkbox" checked={pose} onChange={(e) => setPose(e.target.checked)} /><span>{service("installation").label}<br /><span className="t-small muted">{service("installation").text}</span></span></label>}
          <div className="option-inline"><span>Quantité</span><Stepper value={qty} onChange={setQty} /></div>

          <div className="achat-actions">
            <button ref={mainBuy} className="btn btn-primary btn-lg btn-block" type="button" onClick={add}><Icon name="bag" />Ajouter au panier</button>
            {(P || L) && <p className="reassure">{[P && P.label, L && L.label].filter(Boolean).map((t, i) => (i ? t.toLowerCase() : t)).join(" ou ")}</p>}
          </div>
        </section>
      </div>

      <div className="fiche fiche-details">
        <div className="plis">
          <details open><summary><h2 className="t-sub">Description</h2><Icon name="chevron-down" /></summary><div className="contenu stack"><p className="measure">{p.description}</p><p className="t-small muted">Les images de cette page sont des rendus 3D réalisés à partir des dimensions du produit.</p></div></details>
          <details><summary><h2 className="t-sub">Dimensions et matière</h2><Icon name="chevron-down" /></summary><div className="contenu"><dl className="specs">{specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div></details>
          {p.care && <details><summary><h2 className="t-sub">Entretien</h2><Icon name="chevron-down" /></summary><div className="contenu"><p className="measure">{p.care}</p></div></details>}
          <details><summary><h2 className="t-sub">Commande, retrait et livraison</h2><Icon name="chevron-down" /></summary><div className="contenu stack"><p className="measure">{settings().ordering?.note || "Nous vous recontactons pour confirmer la commande."}</p>{P && <p><strong>{P.label}</strong> : {P.text}</p>}{L && <p><strong>{L.label}</strong> : {L.text}</p>}</div></details>
        </div>
      </div>

      {related.length > 0 && (
        <section className="section" aria-label="Autres produits">
          <Rail className="produits-rail" label="Autres produits" head={<h2 className="t-h2">{same.length >= 3 ? `Aussi en ${mName}` : "Autres produits"}</h2>}>{related.map((x) => <ProductCard key={`${x.id}-${m}`} p={x} initialMotif={m} sizes="(min-width: 640px) 250px, 64vw" />)}</Rail>
        </section>
      )}

      <div className={`barre-achat ${barOn ? "" : "off"}`} aria-hidden={!barOn}>
        <div className="infos"><strong className="num">{priceMain}</strong><small>{choix}</small></div>
        <button className="btn btn-primary" type="button" onClick={add}>Ajouter au panier</button>
      </div>
    </div>
  );
}
