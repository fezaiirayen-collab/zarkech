// Votre image sur verre : choix de la pièce, ajout de l'image, aperçu immédiat, panier ou 3D.
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Icon } from "../components/ui.jsx";
import { products, sizeOf, priceOf, formatPrice, cardImage, service, url } from "../lib/data.js";
import { addToCart } from "../lib/store.js";
import { importImage, getImage, pickFile, loadImg } from "../lib/perso.js";
import { mockup } from "../lib/mockup.js";
import { toast } from "../lib/ui.js";

const Vignette = ({ p }) => { const im = cardImage(p, p.defaultMotif); return <img src={im.thumb} srcSet={im.thumb === im.src ? undefined : `${im.thumb} 200w, ${im.src} 600w`} sizes="(min-width: 960px) 96px, 30vw" alt="" loading="lazy" width="200" height="200" />; };

export default function Customize() {
  const [params] = useSearchParams(), list = products().filter((p) => p.customImage);
  const [p, setP] = useState(list.find((x) => x.id === params.get("p")) || list.find((x) => x.id === "tableau-paysage") || list[0]);
  const [size, setSize] = useState(p?.defaultSize), [perso, setPerso] = useState(null), [drag, setDrag] = useState(false), stage = useRef(null);

  useEffect(() => {
    const last = sessionStorage.getItem("zk-perso-current");
    if (last) getImage(last).then(async (img) => { if (img) setPerso({ ...img, img: await loadImg(img.url), lowRes: Math.max(img.width, img.height) < 1200 }); });
  }, []);
  useEffect(() => {
    if (!perso || !stage.current) return;
    const c = mockup(perso.img, p, sizeOf(p, size), 1200);
    c.setAttribute("role", "img"); c.setAttribute("aria-label", `Aperçu de votre image sur ${p.name}`);
    stage.current.replaceChildren(c);
  }, [perso, p, size]);

  if (!service("customImage") || !p) return <div className="container"><div className="vide" style={{ marginTop: 48 }}><h1 className="t-sub">La personnalisation n'est pas proposée pour le moment</h1><p>Découvrez nos motifs imprimés.</p><Link className="btn btn-ink" to="/motifs">Voir les motifs</Link></div></div>;
  const take = async (file) => {
    if (!file) return;
    try { const img = await importImage(file); setPerso({ ...img, img: await loadImg(img.url) }); sessionStorage.setItem("zk-perso-current", img.id); } catch (err) { toast(err.message || "Cette image n'a pas pu être lue."); }
  };
  const price = priceOf(p, size);
  return (
    <div className="container">
      <header className="page-head" style={{ marginBottom: 28 }}><h1 className="t-h1">Votre image sur verre</h1><p className="muted measure">Une photo, un logo, un dessin : choisissez le produit, ajoutez votre image et voyez tout de suite le résultat. L'image remplit toute la surface du verre.</p></header>
      <div className="atelier">
        <div className="plateau">
          <div className="cadre">{perso ? <div className="perso-canvas" ref={stage} /> : <><img src={url("assets/votre-image.webp")} alt="Exemple : tableau carré imprimé avec le logo Zarkech" width="1600" height="1200" /><span className="etiquette">Exemple avec notre logo</span></>}</div>
          <p className="t-small muted" style={{ marginTop: 10 }}>{perso ? "Aperçu à plat. La 3D et la visite VR appliquent aussi votre image." : "Ajoutez une image pour la voir ici, sur le produit choisi."}</p>
        </div>
        <div style={{ display: "grid", gap: 32 }}>
          <section className="option" aria-labelledby="s1"><h2 id="s1" className="t-sub">Votre image</h2>
            {perso ? (
              <div><div className="perso-preview"><img src={perso.url} alt="" /><div><strong>{perso.name}</strong><br /><button className="btn btn-ghost btn-sm" type="button" style={{ padding: 0, minHeight: 32 }} onClick={() => pickFile().then(take)}>Changer d'image</button></div></div>{perso.lowRes && <p className="hint" style={{ marginTop: 8 }}>Image de petite taille : l'impression risque d'être floue en grand format.</p>}</div>
            ) : (
              <button className={`depot ${drag ? "survol" : ""}`} type="button" onClick={() => pickFile().then(take)} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}><Icon name="upload" /><strong>Ajouter votre image</strong><span className="t-small muted">ou déposez-la ici : JPG, PNG, WebP</span></button>
            )}
          </section>
          <section className="option" aria-labelledby="s2"><h2 id="s2" className="t-sub">Le produit</h2>
            <div className="choix">{list.map((x) => <button key={x.id} type="button" aria-pressed={x.id === p.id} onClick={() => { setP(x); setSize(x.defaultSize); }}><Vignette p={x} />{x.name}</button>)}</div>
          </section>
          <section className="option" aria-labelledby="s3"><h2 id="s3" className="t-sub">La taille</h2>
            <div className="tailles">{p.sizes.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={x.id === size} onClick={() => setSize(x.id)}>{x.label}</button>)}</div>
            <p className="t-small num">{price == null ? "Prix sur demande, confirmé avec la commande." : `${formatPrice(price)} l'unité.`}</p>
          </section>
          <div className="achat-actions">
            <button className="btn btn-primary btn-lg btn-block" type="button" onClick={() => { if (!perso) { toast("Ajoutez d'abord votre image."); return; } addToCart({ product: p.id, motif: "perso", size, perso: perso.id, persoName: perso.name, options: {}, qty: 1 }); toast(`${p.name} avec votre image ajouté au panier`); }}><Icon name="bag" />Ajouter au panier</button>
            <Link className="btn btn-secondary btn-block" aria-disabled={!perso} to={`/produit/${p.id}?m=perso&t=${size}&vue=3d`} onClick={(e) => { if (!perso) { e.preventDefault(); toast("Ajoutez d'abord votre image."); } }}><Icon name="ar" />Voir en 3D et chez moi</Link>
            <p className="hint">Gardez le fichier original : nous vous le demanderons après la commande pour une impression nette.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
