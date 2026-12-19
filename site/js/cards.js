// Carte produit (accueil, boutique, favoris, suggestions).
// Les pastilles changent l'image de la carte : le client voit le vrai motif avant d'ouvrir la fiche.
import { icon, esc, toast } from "./ui.js";
import { url, cardImage, priceLabel, productMotifs, swatchStyle, productUrl, motif, product } from "./data.js";
import { favorites, toggleFavorite, addToCart } from "./store.js";

export function productCard(p, opts = {}) {
  const m = opts.motif && p.motifs.includes(opts.motif) ? opts.motif : p.defaultMotif;
  const img = cardImage(p, m);
  const fav = favorites().has(p.id);
  const motifs = productMotifs(p);
  const dots = motifs.slice(0, 5).map((mo) =>
    `<button type="button" class="swatch swatch-sm" data-motif="${mo.id}" aria-pressed="${mo.id === m}" aria-label="Voir en ${esc(mo.name)}" style="${swatchStyle(mo)}"></button>`).join("");
  const more = motifs.length > 5 ? `<span class="t-caption muted" aria-hidden="true">+${motifs.length - 5}</span>` : "";
  const href = url(productUrl(p, m));
  return `<article class="product-card" data-product="${p.id}" data-motif="${m}">
    <a class="pc-media" href="${href}" tabindex="-1" aria-hidden="true"><img src="${img.src}" srcset="${img.srcset}" sizes="(min-width: 1100px) 22vw, (min-width: 640px) 31vw, 48vw" alt="" loading="${opts.eager ? "eager" : "lazy"}" width="600" height="600"></a>
    <button class="fav-btn pc-fav" type="button" data-fav aria-pressed="${fav}" aria-label="${fav ? "Retirer des favoris" : "Ajouter aux favoris"} : ${esc(p.name)}">${icon("heart")}</button>
    <div class="pc-body">
      <h3><a href="${href}" data-link>${esc(p.name)}</a></h3>
      <p class="pc-meta" data-meta>${esc(motif(m)?.name || "")}</p>
      <p class="pc-price">${esc(priceLabel(p))}</p>
      <div class="pc-dots">${dots}${more}</div>
    </div>
    <button class="round round-sm pc-add" type="button" data-add aria-label="Ajouter ${esc(p.name)} au panier">${icon("plus")}</button>
  </article>`;
}

/** Active favoris, ajout rapide et pastilles sur toutes les cartes d'un conteneur */
export function bindCards(root) {
  root.addEventListener("click", (e) => {
    const card = e.target.closest(".product-card");
    if (!card) return;
    const p = product(card.dataset.product);
    if (!p) return;
    if (e.target.closest("[data-fav]")) {
      const btn = e.target.closest("[data-fav]");
      const on = toggleFavorite(p.id);
      btn.setAttribute("aria-pressed", on);
      btn.setAttribute("aria-label", `${on ? "Retirer des favoris" : "Ajouter aux favoris"} : ${p.name}`);
      toast(on ? "Ajouté aux favoris" : "Retiré des favoris", on ? { href: url("favoris.html"), label: "Voir" } : null);
    }
    if (e.target.closest("[data-add]")) {
      addToCart({ product: p.id, motif: card.dataset.motif, size: p.defaultSize, options: {}, qty: 1 });
      toast(`${p.name} ajouté au panier`, { href: url("panier.html"), label: "Voir le panier" });
    }
    const dot = e.target.closest("[data-motif]");
    if (dot && dot !== card) setCardMotif(card, p, dot.dataset.motif);
  });
  root.addEventListener("pointerover", (e) => {
    const dot = e.target.closest(".pc-dots [data-motif]");
    if (!dot || e.pointerType !== "mouse") return;
    const card = dot.closest(".product-card");
    setCardMotif(card, product(card.dataset.product), dot.dataset.motif);
  });
}

function setCardMotif(card, p, m) {
  if (!p || card.dataset.motif === m) return;
  card.dataset.motif = m;
  const img = cardImage(p, m);
  const el = card.querySelector(".pc-media img");
  el.srcset = img.srcset; el.src = img.src;
  const href = url(productUrl(p, m));
  card.querySelectorAll("a").forEach((a) => (a.href = href));
  card.querySelector("[data-meta]").textContent = motif(m)?.name || "";
  card.querySelectorAll(".pc-dots [data-motif]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.motif === m));
}
