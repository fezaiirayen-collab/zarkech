// Accueil : la table change de motif sous vos doigts, puis la collection s'ouvre.
import { ready } from "../app.js";
import { $, esc, icon } from "../ui.js";
import { url, products, product, categories, motif, productMotifs, swatchStyle, sceneImage, cardImage, productUrl, service, settings } from "../data.js";
import { productCard, bindCards } from "../cards.js";
import { channels } from "../order.js";

await ready;

// ---------- Ouverture : essayer un motif sur la table ----------
const hero = product("table-basse-carthage") || products().find((p) => p.featured) || products()[0];
if (hero) {
  const img = $("[data-hero-img]");
  const swatches = $("[data-hero-swatches]");
  const motifs = productMotifs(hero).slice(0, 6);
  let current = hero.defaultMotif;
  swatches.innerHTML = motifs.map((m) =>
    `<button type="button" class="swatch" role="radio" aria-checked="${m.id === current}" aria-label="${esc(m.name)}" data-motif="${m.id}" style="${swatchStyle(m)}"></button>`).join("");
  let shown = img; // image actuellement visible
  const show = (id) => {
    if (id === current) return;
    current = id;
    const s = sceneImage(hero, id);
    swatches.querySelectorAll("[data-motif]").forEach((b) => b.setAttribute("aria-checked", b.dataset.motif === id));
    $("[data-hero-motif]").textContent = motif(id)?.name || "";
    $("[data-hero-link]").href = url(productUrl(hero, id) + "&vue=3d");
    if (!s) return;
    const prev = shown;
    const next = prev.cloneNode();
    next.removeAttribute("fetchpriority");
    next.classList.remove("in");
    next.classList.add("is-next");
    next.srcset = s.srcset; next.src = s.small || s.src;
    next.alt = `${hero.name} en ${motif(id)?.name || ""} dans un salon`;
    prev.after(next);
    shown = next;
    const done = () => {
      next.classList.add("in");
      setTimeout(() => { prev.remove(); next.classList.remove("is-next", "in"); }, 460);
    };
    next.decode ? next.decode().then(done, done) : (next.onload = done);
  };
  swatches.addEventListener("click", (e) => { const b = e.target.closest("[data-motif]"); if (b) show(b.dataset.motif); });
  swatches.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
    const ids = motifs.map((m) => m.id);
    const i = (ids.indexOf(current) + (e.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length;
    show(ids[i]);
    swatches.querySelector(`[data-motif="${ids[i]}"]`).focus();
  });
  $("[data-hero-name]").textContent = hero.name;
  $("[data-hero-motif]").textContent = motif(current)?.name || "";
  $("[data-hero-link]").href = url(productUrl(hero, current) + "&vue=3d");
}

const terms = [service("pickup") && `${service("pickup").label} : ${service("pickup").text.replace(/\.$/, "").toLowerCase()}`, service("delivery") && service("delivery").label].filter(Boolean);
$("[data-hero-terms]").textContent = terms.join(" · ");

// ---------- Catégories (index de la collection, tailles variées) ----------
const cats = categories();
$("[data-cats]").innerHTML = cats.map((c) => {
  const list = products().filter((p) => p.category === c.id);
  const lead = list.find((p) => p.featured) || list[0];
  const s = lead && sceneImage(lead, lead.defaultMotif);
  return `<a class="media-card" href="${url(`boutique.html?cat=${c.id}`)}">
    ${s ? `<img src="${s.small || s.src}" srcset="${s.srcset}" sizes="(min-width: 960px) 50vw, 100vw" alt="" loading="lazy" width="1600" height="1000">` : ""}
    <span class="media-text"><h3>${esc(c.name)}</h3><p>${list.length} modèle${list.length > 1 ? "s" : ""}</p></span>
  </a>`;
}).join("");

// ---------- Un motif, plusieurs pièces ----------
const counts = new Map();
for (const p of products()) for (const m of p.motifs) counts.set(m, (counts.get(m) || 0) + 1);
const best = [...counts.entries()].filter(([m]) => !m.startsWith("echecs")).sort((a, b) => b[1] - a[1])[0];
if (best && best[1] >= 3) {
  const m = motif(best[0]);
  const list = products().filter((p) => p.motifs.includes(m.id)).slice(0, 5);
  $("[data-one-title]").textContent = `${m.name}, d'une pièce à l'autre`;
  $("[data-one-text]").textContent = `Le même motif imprimé sur ${list.map((p) => p.name.toLowerCase()).slice(0, -1).join(", ")} et ${list.at(-1).name.toLowerCase()}. Chaque pièce reçoit son propre tirage, à sa taille.`;
  $("[data-one-strip]").innerHTML = list.map((p) => {
    const img = cardImage(p, m.id);
    return `<figure><a href="${url(productUrl(p, m.id))}"><img src="${img.src}" srcset="${img.srcset}" sizes="(min-width: 960px) 18vw, 62vw" alt="${esc(p.name)} en ${esc(m.name)}" loading="lazy" width="600" height="600"></a><figcaption><a href="${url(productUrl(p, m.id))}">${esc(p.name)}</a></figcaption></figure>`;
  }).join("");
} else {
  $("[data-one-motif]").hidden = true;
}

// ---------- Voir avant de commander ----------
const demo = product("paroi-walk-in") || products()[0];
if (demo) {
  const s = sceneImage(demo, demo.defaultMotif);
  const im = $("[data-ways-img]");
  if (s) { im.srcset = s.srcset; im.src = s.small || s.src; im.sizes = "(min-width: 960px) 50vw, 100vw"; im.alt = `${demo.name} en ${motif(demo.defaultMotif)?.name || ""}`; }
  $("[data-ways-name]").textContent = demo.name;
  $("[data-ways-media]").href = url(productUrl(demo) + "&vue=3d");
}

// ---------- Sélection ----------
const featured = products().filter((p) => p.featured).slice(0, 8);
const grid = $("[data-featured]");
grid.innerHTML = featured.map((p) => productCard(p)).join("");
bindCards(grid);

// ---------- Votre image ----------
if (service("customImage")) {
  const p = product("triptyque") || product("tableau-paysage");
  const s = p && sceneImage(p, p.defaultMotif);
  const im = $("[data-perso-img]");
  if (s) { im.srcset = s.srcset; im.src = s.small || s.src; im.sizes = "(min-width: 960px) 64vw, 100vw"; im.alt = `${p.name} dans un salon`; }
} else {
  $("[data-perso-section]").hidden = true;
}

// ---------- Étapes de commande (faits issus des paramètres) ----------
const ch = channels();
const how = [ch.whatsapp && "WhatsApp", ch.email && "e-mail"].filter(Boolean).join(" ou ") || "message";
const reception = [service("pickup") && `${service("pickup").label.toLowerCase()} (${service("pickup").text.replace(/\.$/, "").toLowerCase()})`, service("delivery") && service("delivery").label.toLowerCase()].filter(Boolean).join(" ou ");
const steps = [
  ["Choisissez", "Le produit, le motif ou votre image, et la taille. Vérifiez le rendu en 3D et chez vous."],
  ["Envoyez", `Le panier prépare le récapitulatif complet, envoyé par ${how}.`],
  ["Nous confirmons", settings().ordering?.note || "Nous vous recontactons pour confirmer la commande."],
  ["Recevez", reception ? `Au choix : ${reception}.` : "Retrait ou livraison, à convenir ensemble."],
];
$("[data-steps]").innerHTML = steps.map(([t, d]) => `<li><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join("");

// ---------- Fermeture ----------
const end = product("table-hammamet") || products()[1];
if (end) {
  const s = sceneImage(end, end.defaultMotif);
  const im = $("[data-end-img]");
  if (s) { im.srcset = s.srcset; im.src = s.small || s.src; im.sizes = "(min-width: 960px) 64vw, 100vw"; im.alt = `${end.name} dans une salle à manger`; }
  $("[data-end-media]").href = url(productUrl(end));
}
void icon;
