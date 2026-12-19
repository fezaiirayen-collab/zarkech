// Votre image sur verre : choix de la pièce, import de l'image, aperçu immédiat, panier ou 3D.
import { ready } from "../app.js";
import { $, $$, esc, icon, toast } from "../ui.js";
import { url, products, sizeOf, priceOf, formatPrice, cardImage, service } from "../data.js";
import { addToCart } from "../store.js";
import { importImage, getImage, pickFile, loadImg } from "../perso.js";
import { mockup } from "../mockup.js";

await ready;
const root = $("[data-root]");

if (!service("customImage")) {
  root.innerHTML = `<div class="empty"><p class="t-sub">La personnalisation n'est pas proposée pour le moment</p><p>Découvrez nos motifs imprimés dans la boutique.</p><a class="btn btn-primary" href="${url("boutique.html")}">Voir la boutique</a></div>`;
} else {
  const list = products().filter((p) => p.customImage);
  const q = new URLSearchParams(location.search);
  const st = { p: list.find((p) => p.id === q.get("p")) || list.find((p) => p.id === "tableau-paysage") || list[0], size: null, perso: null };
  st.size = st.p.defaultSize;
  const last = sessionStorage.getItem("zk-perso-current");
  if (last) {
    const img = await getImage(last);
    if (img) st.perso = { ...img, img: await loadImg(img.url), lowRes: Math.max(img.width, img.height) < 1200 };
  }

  root.innerHTML = `
    <div class="perso-layout">
      <div>
        <div class="perso-stage" data-stage aria-live="polite"></div>
        <p class="t-small muted" style="margin-top:8px">Aperçu à plat. La 3D et la visite VR appliquent aussi votre image.</p>
      </div>
      <div class="stack" style="display:grid;gap:24px">
        <section class="option-group" aria-labelledby="s1"><h2 id="s1" class="t-sub">1. La pièce</h2><div class="product-pick" data-pick></div></section>
        <section class="option-group" aria-labelledby="s2"><h2 id="s2" class="t-sub">2. Votre image</h2><div data-drop></div></section>
        <section class="option-group" aria-labelledby="s3"><h2 id="s3" class="t-sub">3. La taille</h2><div class="size-chips" data-sizes></div><p class="t-small" data-price></p></section>
        <div class="buy-actions">
          <button class="btn btn-primary btn-block" type="button" data-add>Ajouter au panier</button>
          <a class="btn btn-secondary btn-block" data-3d href="#">${icon("ar")}Voir en 3D et chez moi</a>
        </div>
        <p class="hint">Gardez le fichier original : nous vous le demanderons après la commande pour une impression nette.</p>
      </div>
    </div>`;

  const render = () => {
    $("[data-pick]").innerHTML = list.map((p) => {
      const img = cardImage(p, p.defaultMotif);
      return `<button type="button" data-p="${p.id}" aria-pressed="${p.id === st.p.id}"><img src="${img.src}" alt="" loading="lazy" width="200" height="200">${esc(p.name)}</button>`;
    }).join("");
    $("[data-sizes]").innerHTML = st.p.sizes.map((s) => `<button type="button" class="chip" data-s="${s.id}" aria-pressed="${s.id === st.size}">${esc(s.label)}</button>`).join("");
    const price = priceOf(st.p, st.size);
    $("[data-price]").textContent = price == null ? "Prix sur demande, confirmé avec la commande." : `${formatPrice(price)} la pièce.`;
    $("[data-drop]").innerHTML = st.perso
      ? `<div class="perso-preview"><img src="${st.perso.url}" alt=""><div><strong>${esc(st.perso.name)}</strong><br><button class="btn btn-ghost btn-sm" type="button" data-upload style="padding:0">Changer d'image</button></div></div>${st.perso.lowRes ? '<p class="hint" style="margin-top:8px">Image de petite taille : l\'impression risque d\'être floue sur une grande pièce.</p>' : ""}`
      : `<button class="drop" type="button" data-upload>${icon("upload")}<strong>Ajouter votre image</strong><span class="t-small muted">ou déposez-la ici · JPG, PNG, WebP</span></button>`;
    const stage = $("[data-stage]");
    stage.innerHTML = "";
    if (st.perso) {
      const c = mockup(st.perso.img, st.p, sizeOf(st.p, st.size), 1200);
      c.setAttribute("role", "img");
      c.setAttribute("aria-label", `Aperçu de votre image sur ${st.p.name}`);
      stage.appendChild(c);
    } else {
      const img = cardImage(st.p, st.p.defaultMotif);
      stage.innerHTML = `<img src="${img.src}" srcset="${img.srcset}" alt="${esc(st.p.name)}" style="width:100%;height:100%;object-fit:contain"><span class="render-note">Exemple avec un motif</span>`;
    }
    $("[data-3d]").href = url(`produit.html?p=${st.p.id}&m=perso&t=${st.size}&vue=3d`);
    $("[data-3d]").setAttribute("aria-disabled", st.perso ? "false" : "true");
  };

  const take = async (file) => {
    if (!file) return;
    try {
      const img = await importImage(file);
      st.perso = { ...img, img: await loadImg(img.url) };
      sessionStorage.setItem("zk-perso-current", img.id);
      render();
    } catch (err) { toast(err.message || "Cette image n'a pas pu être lue."); }
  };

  root.addEventListener("click", async (e) => {
    const pb = e.target.closest("[data-p]");
    if (pb) { st.p = list.find((p) => p.id === pb.dataset.p); st.size = st.p.defaultSize; render(); return; }
    const sb = e.target.closest("[data-s]");
    if (sb) { st.size = sb.dataset.s; render(); return; }
    if (e.target.closest("[data-upload]")) { take(await pickFile()); return; }
    if (e.target.closest("[data-3d]") && !st.perso) { e.preventDefault(); toast("Ajoutez d'abord votre image."); return; }
    if (e.target.closest("[data-add]")) {
      if (!st.perso) { toast("Ajoutez d'abord votre image."); return; }
      addToCart({ product: st.p.id, motif: "perso", size: st.size, perso: st.perso.id, persoName: st.perso.name, options: {}, qty: 1 });
      toast(`${st.p.name} avec votre image ajouté au panier`, { href: url("panier.html"), label: "Voir le panier" });
    }
  });
  root.addEventListener("dragover", (e) => { if (e.target.closest("[data-drop]")) { e.preventDefault(); $(".drop")?.classList.add("drag"); } });
  root.addEventListener("dragleave", () => $(".drop")?.classList.remove("drag"));
  root.addEventListener("drop", (e) => { if (!e.target.closest("[data-drop]")) return; e.preventDefault(); take(e.dataTransfer.files[0]); });
  render();
  void $$;
}
