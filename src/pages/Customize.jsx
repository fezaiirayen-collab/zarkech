// Votre image sur verre : choix de la pièce, import de l'image, aperçu immédiat, panier ou 3D.
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Icon } from "../components/ui.jsx";
import { products, sizeOf, priceOf, formatPrice, cardImage, service } from "../lib/data.js";
import { addToCart } from "../lib/store.js";
import { importImage, getImage, pickFile, loadImg } from "../lib/perso.js";
import { mockup } from "../lib/mockup.js";
import { toast } from "../lib/ui.js";
import { useTitle } from "../hooks.js";

export default function Customize() {
  useTitle("Votre image sur verre");
  const [params] = useSearchParams();
  const list = products().filter((p) => p.customImage);
  const [p, setP] = useState(list.find((x) => x.id === params.get("p")) || list.find((x) => x.id === "tableau-paysage") || list[0]);
  const [size, setSize] = useState(p?.defaultSize);
  const [perso, setPerso] = useState(null);
  const [drag, setDrag] = useState(false);
  const stage = useRef(null);

  useEffect(() => {
    const last = sessionStorage.getItem("zk-perso-current");
    if (last) getImage(last).then(async (img) => { if (img) setPerso({ ...img, img: await loadImg(img.url), lowRes: Math.max(img.width, img.height) < 1200 }); });
  }, []);
  useEffect(() => {
    if (!perso || !stage.current) return;
    const c = mockup(perso.img, p, sizeOf(p, size), 1200);
    c.setAttribute("role", "img");
    c.setAttribute("aria-label", `Aperçu de votre image sur ${p.name}`);
    stage.current.replaceChildren(c);
  }, [perso, p, size]);

  if (!service("customImage") || !p) {
    return <div className="container"><div className="empty" style={{ marginTop: 48 }}><p className="t-sub">La personnalisation n'est pas proposée pour le moment</p><p>Découvrez nos motifs imprimés dans la boutique.</p><Link className="btn btn-primary" to="/boutique">Voir la boutique</Link></div></div>;
  }
  const take = async (file) => {
    if (!file) return;
    try {
      const img = await importImage(file);
      setPerso({ ...img, img: await loadImg(img.url) });
      sessionStorage.setItem("zk-perso-current", img.id);
    } catch (err) { toast(err.message || "Cette image n'a pas pu être lue."); }
  };
  const price = priceOf(p, size);
  const ex = cardImage(p, p.defaultMotif);
  return (
    <div className="container">
      <header className="shop-head"><div className="shop-head-text">
        <h1 className="t-display">Votre image sur verre</h1>
        <p className="muted measure">Une photo, un logo, un dessin : choisissez la pièce, ajoutez votre image et voyez tout de suite le résultat. L'image remplit toute la surface du verre.</p>
      </div></header>
      <div className="perso-layout">
        <div>
          <div className="perso-stage" aria-live="polite">
            {perso ? <div className="perso-canvas" ref={stage} /> : <><img src={ex.src} srcSet={ex.srcset} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "contain" }} /><span className="render-note">Exemple avec un motif</span></>}
          </div>
          <p className="t-small muted" style={{ marginTop: 8 }}>Aperçu à plat. La 3D et la visite VR appliquent aussi votre image.</p>
        </div>
        <div className="stack" style={{ display: "grid", gap: 24 }}>
          <section className="option-group" aria-labelledby="s1"><h2 id="s1" className="t-sub">1. La pièce</h2>
            <div className="product-pick">{list.map((x) => { const im = cardImage(x, x.defaultMotif); return <button key={x.id} type="button" aria-pressed={x.id === p.id} onClick={() => { setP(x); setSize(x.defaultSize); }}><img src={im.src} alt="" loading="lazy" width="200" height="200" />{x.name}</button>; })}</div>
          </section>
          <section className="option-group" aria-labelledby="s2"><h2 id="s2" className="t-sub">2. Votre image</h2>
            {perso ? (
              <div><div className="perso-preview"><img src={perso.url} alt="" /><div><strong>{perso.name}</strong><br /><button className="btn btn-ghost btn-sm" type="button" style={{ padding: 0 }} onClick={() => pickFile().then(take)}>Changer d'image</button></div></div>
                {perso.lowRes && <p className="hint" style={{ marginTop: 8 }}>Image de petite taille : l'impression risque d'être floue sur une grande pièce.</p>}</div>
            ) : (
              <button className={`drop ${drag ? "drag" : ""}`} type="button" onClick={() => pickFile().then(take)} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}>
                <Icon name="upload" /><strong>Ajouter votre image</strong><span className="t-small muted">ou déposez-la ici · JPG, PNG, WebP</span>
              </button>
            )}
          </section>
          <section className="option-group" aria-labelledby="s3"><h2 id="s3" className="t-sub">3. La taille</h2>
            <div className="size-chips">{p.sizes.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={x.id === size} onClick={() => setSize(x.id)}>{x.label}</button>)}</div>
            <p className="t-small">{price == null ? "Prix sur demande, confirmé avec la commande." : `${formatPrice(price)} la pièce.`}</p>
          </section>
          <div className="buy-actions">
            <button className="btn btn-primary btn-block btn-lg" type="button" onClick={() => {
              if (!perso) { toast("Ajoutez d'abord votre image."); return; }
              addToCart({ product: p.id, motif: "perso", size, perso: perso.id, persoName: perso.name, options: {}, qty: 1 });
              toast(`${p.name} avec votre image ajouté au panier`);
            }}>Ajouter au panier</button>
            <Link className="btn btn-secondary btn-block" aria-disabled={!perso} to={`/produit/${p.id}?m=perso&t=${size}&vue=3d`} onClick={(e) => { if (!perso) { e.preventDefault(); toast("Ajoutez d'abord votre image."); } }}><Icon name="ar" />Voir en 3D et chez moi</Link>
          </div>
          <p className="hint">Gardez le fichier original : nous vous le demanderons après la commande pour une impression nette.</p>
        </div>
      </div>
    </div>
  );
}
