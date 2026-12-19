// Habillage commun à toutes les pages : en-tête, barre d'onglets (application), menu, recherche, pied de page,
// installation de l'application et mode hors connexion. Chaque page attend « ready » avant d'afficher ses données.
import { injectSprite, icon, logo, esc, $, $$, html, openSheet, closeSheet, bindSheet, norm } from "./ui.js";
import { loadData, url, categories, products, category, motif, settings, cardImage, productUrl } from "./data.js";
import { cartCount, favorites } from "./store.js";

const page = document.body.dataset.page || "";
const params = new URLSearchParams(location.search);

function navLinks() {
  const cat = params.get("cat");
  const items = categories().map((c) => ({ href: `boutique.html?cat=${c.id}`, label: c.short || c.name, current: page === "boutique" && cat === c.id }));
  items.push({ href: "personnaliser.html", label: "Personnaliser", current: page === "personnaliser" });
  items.push({ href: "showroom.html", label: "Showroom VR", current: page === "showroom" });
  return items.map((l) => `<a href="${url(l.href)}"${l.current ? ' aria-current="page"' : ""}>${esc(l.label)}</a>`).join("");
}

function header() {
  const title = document.body.dataset.title || document.title.split("·")[0].trim();
  return html(`
    <header class="app-header">
      <div class="container bar">
        <a class="icon-btn header-back" href="${url(page === "produit" ? "boutique.html" : "index.html")}" data-back aria-label="Retour">${icon("arrow-left")}</a>
        <a class="brand" href="${url("index.html")}" aria-label="${esc(settings().shop?.name || "Zarkech")}, accueil">${logo()}<span class="brand-mobile-name">${esc(settings().shop?.name || "Zarkech")}</span></a>
        <span class="header-title">${esc(title)}</span>
        <nav class="nav-desktop" aria-label="Rayons">${navLinks()}</nav>
        <div class="header-actions">
          <button class="icon-btn" type="button" data-open="search" aria-label="Rechercher">${icon("search")}</button>
          <a class="icon-btn only-desktop" href="${url("favoris.html")}" aria-label="Favoris">${icon("heart")}<span class="badge" data-fav-count hidden></span></a>
          <a class="icon-btn only-desktop" href="${url("panier.html")}" aria-label="Panier">${icon("bag")}<span class="badge" data-cart-count hidden></span></a>
          <button class="icon-btn only-mobile" type="button" data-open="menu" aria-label="Menu">${icon("menu")}</button>
        </div>
      </div>
    </header>`);
}

function tabbar() {
  const tabs = [
    ["index.html", "home", "Accueil", page === "home"],
    ["boutique.html", "grid", "Boutique", page === "boutique" || page === "produit"],
    ["showroom.html", "cube", "Showroom", page === "showroom"],
    ["favoris.html", "heart", "Favoris", page === "favoris"],
    ["panier.html", "bag", "Panier", page === "panier"],
  ];
  return html(`<nav class="tabbar" aria-label="Navigation de l'application">${tabs.map(([href, ic, label, cur]) =>
    `<a href="${url(href)}"${cur ? ' aria-current="page"' : ""}>${icon(ic)}<span>${label}</span>${href === "panier.html" ? '<span class="badge" data-cart-count hidden></span>' : ""}</a>`).join("")}</nav>`);
}

function footer() {
  const s = settings();
  const c = s.contact || {};
  const wa = String(c.whatsapp || "").replace(/[^\d]/g, "");
  const contact = [
    wa && `<li><a href="https://wa.me/${wa}" rel="noopener">WhatsApp</a></li>`,
    c.phone && `<li><a href="tel:${esc(c.phone.replace(/\s/g, ""))}">${esc(c.phone)}</a></li>`,
    c.email && `<li><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>`,
    s.shop?.address && `<li>${esc(s.shop.address)}${s.shop.city ? `, ${esc(s.shop.city)}` : ""}</li>`,
    c.instagram && `<li><a href="${esc(c.instagram)}" rel="noopener">Instagram</a></li>`,
    c.facebook && `<li><a href="${esc(c.facebook)}" rel="noopener">Facebook</a></li>`,
  ].filter(Boolean).join("");
  return html(`
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div class="stack">
            <a class="brand" href="${url("index.html")}">${logo()}<span>${esc(s.shop?.name || "Zarkech")}</span></a>
            <p class="muted measure">${esc(s.shop?.tagline || "")}. Tables, parois de douche, portes, tableaux et échiquiers en verre imprimé.</p>
            <button class="btn btn-secondary btn-sm" type="button" data-install hidden>${icon("download")}Installer l'application</button>
          </div>
          <div><h2>Boutique</h2><ul>${categories().map((cat) => `<li><a href="${url(`boutique.html?cat=${cat.id}`)}">${esc(cat.name)}</a></li>`).join("")}</ul></div>
          <div><h2>Aide</h2><ul>
            <li><a href="${url("personnaliser.html")}">Votre image sur verre</a></li>
            <li><a href="${url("savoir-faire.html")}">Impression et entretien</a></li>
            <li><a href="${url("savoir-faire.html#reception")}">Livraison et retrait</a></li>
            <li><a href="${url("contact.html")}">Contact</a></li>
          </ul></div>
          <div><h2>Nous joindre</h2><ul>${contact || `<li class="muted">Coordonnées bientôt en ligne.</li>`}</ul></div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} ${esc(s.shop?.name || "Zarkech")}</span>
          <span>Images des produits : rendus 3D</span>
          <a href="${url("mentions-legales.html")}">Mentions légales</a>
        </div>
      </div>
    </footer>`);
}

function sheets() {
  const s = settings();
  const wa = String(s.contact?.whatsapp || "").replace(/[^\d]/g, "");
  document.body.appendChild(html(`
    <div class="sheet" id="sheet-menu" hidden role="dialog" aria-modal="true" aria-label="Menu">
      <div class="sheet-panel">
        <div class="sheet-grip"></div>
        <div class="sheet-head"><strong class="t-sub">Menu</strong><button class="icon-btn" type="button" data-close aria-label="Fermer">${icon("close")}</button></div>
        <ul class="menu-list">
          ${categories().map((c) => `<li><a href="${url(`boutique.html?cat=${c.id}`)}">${esc(c.name)}</a></li>`).join("")}
          <li><a href="${url("personnaliser.html")}">${icon("image")}Votre image sur verre</a></li>
          <li><a href="${url("savoir-faire.html")}">${icon("layers")}Impression et entretien</a></li>
          <li><a href="${url("contact.html")}">${icon("phone")}Contact</a></li>
          ${wa ? `<li><a href="https://wa.me/${wa}" rel="noopener">${icon("whatsapp")}Écrire sur WhatsApp</a></li>` : ""}
          <li><button type="button" data-install hidden>${icon("download")}Installer l'application</button></li>
          <li><a href="${url("mentions-legales.html")}">${icon("info")}Mentions légales</a></li>
        </ul>
      </div>
    </div>`));
  document.body.appendChild(html(`
    <div class="sheet" id="sheet-search" hidden role="dialog" aria-modal="true" aria-label="Rechercher">
      <div class="sheet-panel">
        <div class="sheet-grip"></div>
        <div class="sheet-head"><strong class="t-sub">Rechercher</strong><button class="icon-btn" type="button" data-close aria-label="Fermer">${icon("close")}</button></div>
        <form class="search-field" action="${url("boutique.html")}" role="search">
          ${icon("search")}<input type="search" name="q" placeholder="Table, marbre, douche, zellige…" autocomplete="off" aria-label="Rechercher un produit ou un motif" />
        </form>
        <div class="search-results" aria-live="polite"></div>
      </div>
    </div>`));
  document.body.appendChild(html(`
    <div class="sheet" id="sheet-ios" hidden role="dialog" aria-modal="true" aria-label="Installer l'application">
      <div class="sheet-panel">
        <div class="sheet-grip"></div>
        <div class="sheet-head"><strong class="t-sub">Installer l'application</strong><button class="icon-btn" type="button" data-close aria-label="Fermer">${icon("close")}</button></div>
        <ol class="stack" style="list-style:decimal;padding-left:20px">
          <li>Dans Safari, touchez le bouton Partager ${icon("share")}</li>
          <li>Choisissez « Sur l'écran d'accueil ».</li>
          <li>Touchez « Ajouter » : l'icône Zarkech apparaît avec vos applications.</li>
        </ol>
      </div>
    </div>`));
  $$(".sheet").forEach(bindSheet);
  const input = $("#sheet-search input");
  input.addEventListener("input", () => renderSearch(input.value));
}

function renderSearch(q) {
  const box = $("#sheet-search .search-results");
  const n = norm(q).trim();
  if (n.length < 2) { box.innerHTML = ""; return; }
  const words = n.split(/\s+/);
  const hits = products().filter((p) => {
    const hay = norm([p.name, p.short, category(p.category)?.name, ...p.motifs.map((m) => motif(m)?.name)].join(" "));
    return words.every((w) => hay.includes(w));
  }).slice(0, 8);
  const motifHit = (p) => p.motifs.find((m) => words.some((w) => norm(motif(m)?.name).includes(w)));
  box.innerHTML = hits.length
    ? hits.map((p) => { const m = motifHit(p) || p.defaultMotif; const img = cardImage(p, m); return `<a href="${url(productUrl(p, m))}"><img src="${img.src}" alt="" loading="lazy" width="56" height="56"><span><strong>${esc(p.name)}</strong><br><span class="t-small muted">${esc(motif(m)?.name || "")}</span></span></a>`; }).join("")
      + `<p class="t-small" style="margin-top:12px"><a href="${url(`boutique.html?q=${encodeURIComponent(q)}`)}">Voir tous les résultats</a></p>`
    : `<p class="muted t-small">Aucun produit pour « ${esc(q)} ». Essayez « table », « douche » ou un motif comme « marbre ».</p>`;
}

function updateBadges() {
  const n = cartCount();
  $$("[data-cart-count]").forEach((b) => { b.hidden = n === 0; b.textContent = n > 99 ? "99+" : n; });
  const f = favorites().size;
  $$("[data-fav-count]").forEach((b) => { b.hidden = f === 0; b.textContent = f; });
}

// ---------- Installation (PWA) ----------
let deferredPrompt = null;
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function refreshInstall() {
  const can = !standalone() && (deferredPrompt || isIOS());
  $$("[data-install]").forEach((b) => (b.hidden = !can));
  document.dispatchEvent(new CustomEvent("zk:installable", { detail: { can: !!can } }));
}
export async function promptInstall() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    refreshInstall();
  } else if (isIOS()) {
    openSheet($("#sheet-ios"));
  }
}
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; refreshInstall(); });
window.addEventListener("appinstalled", () => { deferredPrompt = null; refreshInstall(); });

function previewBanner() {
  const bar = html(`<div class="preview-banner" role="status">Aperçu des modifications de l'administration, pas encore publiées. <button type="button">Quitter l'aperçu</button></div>`);
  bar.querySelector("button").addEventListener("click", () => { sessionStorage.removeItem("zk-preview"); location.reload(); });
  document.body.prepend(bar);
}

async function boot() {
  injectSprite();
  const d = await loadData();
  const main = $("main");
  main.before(header());
  main.after(footer());
  document.body.appendChild(tabbar());
  sheets();
  if (d.preview) previewBanner();

  document.addEventListener("click", (e) => {
    const open = e.target.closest("[data-open]");
    if (open) { const sh = $(`#sheet-${open.dataset.open}`); if (sh) openSheet(sh); }
    const back = e.target.closest("[data-back]");
    if (back && history.length > 1 && document.referrer.startsWith(location.origin)) { e.preventDefault(); history.back(); }
    if (e.target.closest("[data-install]")) { e.preventDefault(); const sh = $("#sheet-menu"); if (sh.hasAttribute("open")) closeSheet(sh); promptInstall(); }
  });
  window.addEventListener("zk:cart", updateBadges);
  window.addEventListener("zk:fav", updateBadges);
  updateBadges();
  refreshInstall();

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register(url("sw.js")).catch(() => {});
  }
  return d;
}

export const ready = boot();
