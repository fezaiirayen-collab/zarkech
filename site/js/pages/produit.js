// Fiche produit : photos 2D, vue 3D à 360°, « Voir chez moi » (réalité augmentée) et visite VR.
// Chaque choix (motif, taille, image du client) met à jour les images, la 3D, le prix et l'adresse.
import { ready } from "../app.js";
import { $, $$, esc, icon, toast } from "../ui.js";
import { url, product, products, motif, productMotifs, sizeOf, priceOf, formatPrice, imagesFor, modelUrl, swatchStyle, service, category, productUrl, settings } from "../data.js";
import { addToCart, favorites, toggleFavorite } from "../store.js";
import { productCard, bindCards } from "../cards.js";
import { importImage, getImage, pickFile, coverCanvas, loadImg } from "../perso.js";
import { printSize } from "../atelier/print.js";
import { mockup } from "../mockup.js";

await ready;

const q = new URLSearchParams(location.search);
const p = product(q.get("p"));
const main = $("main");

if (!p) {
  main.innerHTML = `<div class="page-head"><h1 class="t-heading">Produit introuvable</h1><p class="muted">Ce produit n'existe pas ou n'est plus en ligne.</p><p><a class="btn btn-primary" href="${url("boutique.html")}">Voir la boutique</a></p></div>`;
  $("[data-buy-bar]").remove();
  document.body.classList.remove("has-buy-bar");
  await new Promise(() => {}); // rien d'autre à afficher
}

const allowPerso = !!(p.customImage && service("customImage"));
const allowCustom = !!(p.customSize && service("customSize"));
const allowPose = !!(p.installable && service("installation"));
const coarse = matchMedia("(pointer: coarse)").matches;
const isTable = ["table-rect", "table-dining", "table-round", "chessboard"].includes(p.model.type);

const st = {
  motif: p.motifs.includes(q.get("m")) || (q.get("m") === "perso" && allowPerso) ? q.get("m") : p.defaultMotif,
  size: p.sizes.some((s) => s.id === q.get("t")) || (q.get("t") === "sur-mesure" && allowCustom) ? q.get("t") : p.defaultSize,
  custom: { w: "", h: "" },
  pose: false,
  qty: 1,
  perso: null, // { id, name, url, img, lowRes }
};

document.title = `${p.name} · Zarkech`;
document.body.dataset.title = p.name;
const ht = $(".header-title");
if (ht) ht.textContent = p.name;

const motifName = (id) => (id === "perso" ? "Votre image" : motif(id)?.name || id);
const sizeObj = () => sizeOf(p, st.size === "sur-mesure" ? p.defaultSize : st.size);
const baseMotif = () => (st.motif === "perso" ? p.defaultMotif : st.motif);
const dimsLabel = (s) => (p.model.type === "table-round" ? `Ø ${s.w} cm, hauteur ${s.h} cm` : s.d ? `${s.w} × ${s.d} cm, hauteur ${s.h} cm` : s.h ? `${s.w} × ${s.h} cm` : `${s.w} × ${s.w} cm`);

function priceText() {
  if (st.size === "sur-mesure") return { main: "Sur devis", note: "Prix confirmé avec la commande" };
  const v = priceOf(p, st.size);
  return v == null ? { main: "Prix sur demande", note: "Prix confirmé avec la commande" } : { main: formatPrice(v), note: st.qty > 1 ? `${st.qty} × ${formatPrice(v)} = ${formatPrice(v * st.qty)}` : "Prix pour une pièce" };
}

function syncUrl() {
  const u = new URLSearchParams({ p: p.id });
  if (st.motif !== p.defaultMotif) u.set("m", st.motif);
  if (st.size !== p.defaultSize) u.set("t", st.size);
  history.replaceState(null, "", `${location.pathname}?${u}`);
}

// ---------- Galerie 2D ----------
const gallery = $("[data-gallery]");
const KIND = { studio: "vue d'ensemble", face: "le motif à plat", detail: "détail du verre et des fixations", scene: "mise en situation", motif: "le motif", photo: "photo" };

function renderGallery() {
  let items;
  if (st.motif === "perso") {
    items = st.perso
      ? [{ kind: "perso", node: mockup(st.perso.img, p, sizeObj()) }]
      : imagesFor(p, p.defaultMotif).list.filter((i) => i.kind === "face");
  } else {
    items = imagesFor(p, st.motif).list;
  }
  gallery.innerHTML = "";
  items.forEach((it, i) => {
    const fig = document.createElement("figure");
    if (it.kind === "scene") fig.className = "cover";
    if (it.node) {
      it.node.setAttribute("role", "img");
      it.node.setAttribute("aria-label", `${p.name} avec votre image, vue à plat`);
      it.node.style.width = "100%"; it.node.style.height = "100%"; it.node.style.objectFit = "contain";
      fig.appendChild(it.node);
      fig.insertAdjacentHTML("beforeend", '<span class="render-note">Aperçu de votre image</span>');
    } else {
      fig.innerHTML = `<img src="${it.small || it.src}" srcset="${it.srcset || ""}" sizes="(min-width: 960px) 62vw, 100vw" alt="${esc(`${p.name}, ${motifName(st.motif === "perso" ? p.defaultMotif : st.motif)} : ${KIND[it.kind] || "photo"}`)}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} width="1200" height="1200"><span class="render-note">${it.kind === "photo" ? "Photo" : it.kind === "motif" ? "Motif imprimé" : "Rendu 3D"}</span>`;
    }
    gallery.appendChild(fig);
  });
  $("[data-dots]").innerHTML = items.length > 1 ? items.map((_, i) => `<span class="${i === 0 ? "on" : ""}"></span>`).join("") : "";
  $("[data-thumbs]").innerHTML = items.map((it, i) =>
    `<button type="button" data-thumb="${i}" aria-current="${i === 0}" aria-label="Voir ${esc(KIND[it.kind] || "l'image")}">${it.node ? `<img src="${it.node.toDataURL("image/jpeg", 0.7)}" alt="">` : `<img src="${it.small || it.src}" alt="" loading="lazy">`}</button>`).join("")
    + `<button type="button" class="thumb-3d" data-view="3d" aria-label="Voir en 3D">${icon("rotate")}3D</button>`;
  gallery.scrollLeft = 0;
}

gallery.addEventListener("scroll", () => {
  const i = Math.round(gallery.scrollLeft / Math.max(1, gallery.clientWidth));
  $$("[data-dots] span").forEach((d, k) => d.classList.toggle("on", k === i));
  $$("[data-thumb]").forEach((b) => b.setAttribute("aria-current", Number(b.dataset.thumb) === i));
}, { passive: true });
gallery.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  e.preventDefault();
  gallery.scrollBy({ left: (e.key === "ArrowRight" ? 1 : -1) * gallery.clientWidth, behavior: "smooth" });
});

// ---------- Vue 3D et réalité augmentée ----------
let viewer = null, viewerReady = null;
const box3d = $("[data-3d]");

const orbit = () => (p.placement === "wall" ? "0deg 86deg auto" : isTable ? "32deg 58deg auto" : "28deg 80deg auto");

async function modelSrc() {
  const s = sizeObj(), m = baseMotif();
  const ready = modelUrl(p, s.id, m);
  if (ready) return ready;
  const { buildGlbUrl } = await import("../glb.js");
  return buildGlbUrl(p, s, motif(m));
}

function persoCanvas(flip) {
  const ps = printSize(p, sizeObj());
  return coverCanvas(st.perso.img, ps.cmW, ps.cmH, 1024, flip);
}

async function ensureViewer() {
  if (!viewerReady) {
    viewerReady = (async () => {
      const { createViewer } = await import("../viewer3d.js");
      viewer = await createViewer(box3d, `${p.name} en 3D`);
      return viewer;
    })();
  }
  return viewerReady;
}

let pending3d = null;
async function update3d() {
  if (!viewer) return;
  const run = (async () => {
    const loading = $("[data-3d-loading]");
    if (loading) loading.hidden = false;
    try {
      const studio = imagesFor(p, baseMotif()).list.find((i) => i.kind === "studio");
      await viewer.set({
        src: await modelSrc(),
        poster: studio ? studio.small || studio.src : "",
        placement: p.placement,
        orbit: orbit(),
        // l'image du client ne peut pas passer par Scene Viewer (fichier en ligne obligatoire)
        arModes: st.motif === "perso" ? "webxr quick-look" : "scene-viewer webxr quick-look",
      });
      if (st.motif === "perso" && st.perso) await viewer.applyImage(persoCanvas(true));
    } catch (err) {
      console.error(err);
      toast("La 3D n'a pas pu être chargée. Vérifiez votre connexion.");
    } finally {
      if (loading) loading.hidden = true;
    }
  })();
  pending3d = run;
  return run;
}

function setView(view) {
  $$(".viewer-tabs [data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === view));
  box3d.hidden = view !== "3d";
  if (view === "3d") ensureViewer().then(() => (viewer.el.getAttribute("src") ? null : update3d()));
}

async function startAR() {
  if (st.motif === "perso" && !st.perso) { toast("Ajoutez d'abord votre image."); return; }
  await ensureViewer();
  if (!viewer.el.getAttribute("src")) await update3d();
  else if (pending3d) await pending3d;
  if (viewer.canAR) {
    viewer.activateAR();
  } else {
    const { showPhoneDialog } = await import("../viewer3d.js");
    const link = new URL(location.href);
    showPhoneDialog(link.href, p.name);
  }
}

async function startVR() {
  if (st.motif === "perso" && !st.perso) { toast("Ajoutez d'abord votre image."); return; }
  const btns = $$('[data-action="vr"]');
  btns.forEach((b) => b.setAttribute("aria-busy", "true"));
  try {
    const { openVR } = await import("../vr.js");
    await openVR({ product: p, size: sizeObj(), src: await modelSrc(), canvas: st.motif === "perso" ? persoCanvas(false) : null, title: `${p.name} · ${motifName(st.motif)}` });
  } catch (err) {
    console.error(err);
    toast("La visite VR n'a pas pu démarrer sur cet appareil.");
  } finally {
    btns.forEach((b) => b.removeAttribute("aria-busy"));
  }
}

// ---------- Panneau d'achat ----------
const buy = $("[data-buy]");

function renderBuy() {
  const pr = priceText();
  const fav = favorites().has(p.id);
  const motifs = productMotifs(p);
  const sizes = p.sizes;
  const svc = [service("pickup"), service("delivery"), allowCustom && service("customSize"), allowPerso && service("customImage")].filter(Boolean);
  const svcIcon = { "Retrait à l'atelier": "store", "Livraison à domicile": "truck" };
  buy.innerHTML = `
    <div class="stack" style="--gap:8px">
      <h1>${esc(p.name)}</h1>
      <p class="muted">${esc(p.short)}</p>
    </div>
    <div class="price-line"><span class="price-big" data-price>${esc(pr.main)}</span><span class="t-small muted" data-price-note>${esc(pr.note)}</span></div>

    <div class="option-group">
      <div class="option-head"><span>Motif : <strong data-motif-name>${esc(motifName(st.motif))}</strong></span><span class="muted">${motifs.length} motif${motifs.length > 1 ? "s" : ""}</span></div>
      <div class="swatches" role="radiogroup" aria-label="Motif imprimé" data-swatches>
        ${motifs.map((m) => `<button type="button" class="swatch" role="radio" aria-checked="${st.motif === m.id}" aria-label="${esc(m.name)}" data-motif="${m.id}" style="${swatchStyle(m)}"></button>`).join("")}
        ${allowPerso ? `<button type="button" class="swatch swatch-perso" role="radio" aria-checked="${st.motif === "perso"}" aria-label="Votre image" data-motif="perso">${icon("image")}</button>` : ""}
      </div>
      ${allowPerso ? `<div class="perso-box" data-perso-box ${st.motif === "perso" ? "" : "hidden"}>${persoBoxHtml()}</div>` : ""}
    </div>

    <div class="option-group">
      <div class="option-head"><span>Taille : <strong data-size-name>${esc(st.size === "sur-mesure" ? "Sur mesure" : sizeObj().label)}</strong></span></div>
      <div class="size-chips" role="radiogroup" aria-label="Taille">
        ${sizes.map((s) => `<button type="button" class="chip" role="radio" aria-checked="${st.size === s.id}" aria-pressed="${st.size === s.id}" data-size="${s.id}">${esc(s.label)}</button>`).join("")}
        ${allowCustom ? `<button type="button" class="chip" role="radio" aria-checked="${st.size === "sur-mesure"}" aria-pressed="${st.size === "sur-mesure"}" data-size="sur-mesure">${icon("ruler")}Sur mesure</button>` : ""}
      </div>
      ${allowCustom ? `<div data-custom ${st.size === "sur-mesure" ? "" : "hidden"}>
        <div class="custom-size">
          <div class="field"><label for="cw">${p.model.type === "table-round" ? "Diamètre (cm)" : "Largeur (cm)"}</label><input class="input" id="cw" inputmode="numeric" data-cw value="${esc(st.custom.w)}" placeholder="${sizeObj().w}"></div>
          ${p.model.type === "table-round" || p.model.type === "chessboard" ? "" : `<div class="field"><label for="ch">${isTable ? "Profondeur (cm)" : "Hauteur (cm)"}</label><input class="input" id="ch" inputmode="numeric" data-ch value="${esc(st.custom.h)}" placeholder="${sizeObj().d || sizeObj().h || ""}"></div>`}
        </div>
        <p class="hint" style="margin-top:8px">Mesures à confirmer avec nous avant l'impression. La 3D et la réalité augmentée montrent la taille ${esc(sizeObj().label)}.</p>
      </div>` : ""}
    </div>

    ${allowPose ? `<label class="check"><input type="checkbox" data-pose ${st.pose ? "checked" : ""}> <span>${esc(service("installation").label)} <span class="muted t-small">(${esc(service("installation").text)})</span></span></label>` : ""}

    <div class="option-group">
      <div class="option-head"><span>Quantité</span></div>
      <div class="stepper"><button type="button" data-qty="-1" aria-label="Retirer une pièce">${icon("minus")}</button><output data-qty-out aria-live="polite">${st.qty}</output><button type="button" data-qty="1" aria-label="Ajouter une pièce">${icon("plus")}</button></div>
    </div>

    <div class="buy-actions">
      <button class="btn btn-primary btn-block" type="button" data-add>Ajouter au panier</button>
      <button class="btn btn-secondary btn-block" type="button" data-action="ar">${icon("ar")}Voir chez moi, à taille réelle</button>
      <div style="display:flex;gap:8px">
        <button class="btn btn-ghost" type="button" data-fav aria-pressed="${fav}">${icon("heart")}<span>${fav ? "Dans vos favoris" : "Favori"}</span></button>
        <button class="btn btn-ghost" type="button" data-share>${icon("share")}Partager</button>
      </div>
    </div>

    ${svc.length ? `<ul class="service-list">${svc.map((s) => `<li>${icon(svcIcon[s.label] || "check")}<span><strong>${esc(s.label)}</strong> · ${esc(s.text)}</span></li>`).join("")}</ul>` : ""}
  `;
  $("[data-fav]", buy).querySelector(".icon").style.fill = fav ? "currentColor" : "none";
  updateBar();
}

function persoBoxHtml() {
  if (!st.perso) {
    return `<p class="t-small"><strong>Imprimez votre photo, votre logo ou votre dessin.</strong> L'image remplit toute la surface du verre.</p>
      <button class="btn btn-ink" type="button" data-upload>${icon("upload")}Ajouter votre image</button>
      <p class="hint">JPG, PNG ou WebP. Vous enverrez le fichier original après la commande.</p>`;
  }
  return `<div class="perso-preview"><img src="${st.perso.url}" alt=""><div><strong>${esc(st.perso.name)}</strong><br><button class="btn btn-ghost btn-sm" type="button" data-upload style="padding:0">Changer d'image</button></div></div>
    ${st.perso.lowRes ? '<p class="hint">Image de petite taille : l\'impression risque d\'être floue sur une grande pièce.</p>' : ""}`;
}

function updatePrice() {
  const pr = priceText();
  const a = $("[data-price]"), b = $("[data-price-note]");
  if (a) a.textContent = pr.main;
  if (b) b.textContent = pr.note;
  updateBar();
}
function updateBar() {
  const pr = priceText();
  $("[data-bar-price]").innerHTML = `${esc(pr.main)}<small>${esc(motifName(st.motif))} · ${esc(st.size === "sur-mesure" ? "Sur mesure" : sizeObj().label)}</small>`;
}

// ---------- Informations ----------
function renderInfo() {
  const s = sizeObj();
  const rows = [
    ["Collection", category(p.category)?.name || ""],
    ["Dimensions", st.size === "sur-mesure" ? "Sur mesure" : dimsLabel(s)],
    ["Motif", motifName(st.motif)],
    ["Impression", "Numérique : le verre devient coloré et opaque"],
    ...p.specs.filter(([k]) => k !== "Hauteur"),
  ];
  $("[data-info]").innerHTML = `
    <section class="stack" aria-labelledby="desc-title">
      <h2 id="desc-title" class="t-sub">Description</h2>
      <p class="measure">${esc(p.description)}</p>
      ${p.care ? `<h3 class="t-sub" style="margin-top:24px">Entretien</h3><p class="measure">${esc(p.care)}</p>` : ""}
      <p class="t-small muted">Les images de cette page sont des rendus 3D réalisés à partir des dimensions du produit.</p>
    </section>
    <section aria-labelledby="specs-title">
      <h2 id="specs-title" class="t-sub" style="margin-bottom:12px">Caractéristiques</h2>
      <dl class="specs">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    </section>`;
}

// ---------- Événements ----------
async function choosePerso() {
  const file = await pickFile();
  if (!file) return;
  try {
    const img = await importImage(file);
    const el = await loadImg(img.url);
    st.perso = { ...img, img: el };
    sessionStorage.setItem("zk-perso-current", img.id);
    st.motif = "perso";
    refresh(true);
    toast("Image ajoutée : voyez-la en 3D ou chez vous.");
  } catch (err) {
    toast(err.message || "Cette image n'a pas pu être lue.");
  }
}

function validCustom() {
  if (st.size !== "sur-mesure") return true;
  const w = Number(String(st.custom.w).replace(",", "."));
  const needH = !(p.model.type === "table-round" || p.model.type === "chessboard");
  const h = needH ? Number(String(st.custom.h).replace(",", ".")) : w;
  const ok = (v) => Number.isFinite(v) && v >= 10 && v <= 400;
  const cw = $("[data-cw]"), ch = $("[data-ch]");
  if (cw) cw.setAttribute("aria-invalid", !ok(w));
  if (ch) ch.setAttribute("aria-invalid", !ok(h));
  if (!ok(w) || !ok(h)) {
    toast("Indiquez les mesures en centimètres, entre 10 et 400.");
    (ok(w) ? ch : cw)?.focus();
    return false;
  }
  return { w: Math.round(w), h: Math.round(h) };
}

function add() {
  if (st.motif === "perso" && !st.perso) { toast("Ajoutez d'abord votre image."); $("[data-upload]")?.focus(); return; }
  const custom = validCustom();
  if (!custom) return;
  addToCart({
    product: p.id,
    motif: st.motif,
    size: sizeObj().id,
    custom: st.size === "sur-mesure" ? custom : null,
    perso: st.motif === "perso" ? st.perso.id : null,
    persoName: st.motif === "perso" ? st.perso.name : "",
    options: { pose: st.pose },
    qty: st.qty,
  });
  toast(`${p.name} ajouté au panier`, { href: url("panier.html"), label: "Voir le panier" });
}

function refresh(motifChanged) {
  renderBuy();
  renderInfo();
  if (motifChanged) renderGallery();
  syncUrl();
  if (viewer && (motifChanged || st.size !== "sur-mesure")) update3d();
}

document.addEventListener("click", (e) => {
  const t = e.target;
  const m = t.closest("[data-motif]");
  if (m && buy.contains(m)) {
    const id = m.dataset.motif;
    if (id === st.motif) { if (id === "perso" && !st.perso) choosePerso(); return; }
    st.motif = id;
    refresh(true);
    if (id === "perso" && !st.perso) setTimeout(() => $("[data-upload]")?.focus(), 50);
    return;
  }
  const s = t.closest("[data-size]");
  if (s) { st.size = s.dataset.size; refresh(true); if (st.size === "sur-mesure") $("[data-cw]")?.focus(); return; }
  if (t.closest("[data-upload]")) { choosePerso(); return; }
  const qb = t.closest("[data-qty]");
  if (qb) { st.qty = Math.max(1, Math.min(99, st.qty + Number(qb.dataset.qty))); $("[data-qty-out]").textContent = st.qty; updatePrice(); return; }
  const addBtn = t.closest("[data-add]");
  if (addBtn && !addBtn.closest(".product-card")) { add(); return; }
  const v = t.closest("[data-view]");
  if (v) { setView(v.dataset.view); return; }
  const a = t.closest("[data-action]");
  if (a) { a.dataset.action === "ar" ? startAR() : startVR(); return; }
  const th = t.closest("[data-thumb]");
  if (th) { setView("photos"); gallery.scrollTo({ left: Number(th.dataset.thumb) * gallery.clientWidth, behavior: "smooth" }); return; }
  if (t.closest("[data-fav]") && buy.contains(t)) {
    const on = toggleFavorite(p.id);
    toast(on ? "Ajouté aux favoris" : "Retiré des favoris");
    renderBuy();
    return;
  }
  if (t.closest("[data-share]")) {
    const data = { title: p.name, text: `${p.name} en ${motifName(st.motif)} : ${p.short}`, url: location.href };
    if (navigator.share) navigator.share(data).catch(() => {});
    else navigator.clipboard?.writeText(location.href).then(() => toast("Lien copié"), () => toast(location.href));
  }
});

document.addEventListener("input", (e) => {
  if (e.target.matches("[data-cw]")) st.custom.w = e.target.value;
  if (e.target.matches("[data-ch]")) st.custom.h = e.target.value;
});
document.addEventListener("change", (e) => { if (e.target.matches("[data-pose]")) st.pose = e.target.checked; });

// Déposer une image sur la zone de personnalisation
buy.addEventListener("dragover", (e) => { if (e.target.closest("[data-perso-box]")) e.preventDefault(); });
buy.addEventListener("drop", async (e) => {
  if (!e.target.closest("[data-perso-box]")) return;
  e.preventDefault();
  const file = e.dataTransfer.files[0];
  if (!file) return;
  try {
    const img = await importImage(file);
    st.perso = { ...img, img: await loadImg(img.url) };
    sessionStorage.setItem("zk-perso-current", img.id);
    refresh(true);
  } catch (err) { toast(err.message); }
});

// ---------- Démarrage ----------
if (allowPerso) {
  const last = sessionStorage.getItem("zk-perso-current");
  if (last) {
    const img = await getImage(last);
    if (img) st.perso = { ...img, img: await loadImg(img.url), lowRes: Math.max(img.width, img.height) < 1200 };
  }
}
renderBuy();
renderInfo();
renderGallery();

const related = [...products().filter((x) => x.category === p.category && x.id !== p.id), ...products().filter((x) => x.category !== p.category && x.featured)].slice(0, 4);
if (related.length) {
  $("[data-related]").innerHTML = related.map((x) => productCard(x)).join("");
  bindCards($("[data-related]"));
} else $("[data-related-section]").hidden = true;

const startView = q.get("vue");
if (startView === "3d") setView("3d");
// Sur téléphone, la 3D se prépare en arrière-plan : « Voir chez moi » s'ouvre alors au premier appui
if (coarse) {
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  idle(() => ensureViewer().then(() => update3d()).catch(() => {}));
}
void productUrl; void settings;
