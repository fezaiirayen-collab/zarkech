// Administration Zarkesh, reliée à la base de données Firebase (voir base.js et BASE-DE-DONNEES.md).
// Les modifications forment un brouillon gardé dans ce navigateur (localStorage + IndexedDB pour les images).
// « Aperçu » montre le site avec le brouillon ; « Publier » l'envoie dans la base : le site change aussitôt.
// Commandes et clients se lisent et s'enregistrent directement dans la base.
import { injectSprite, icon, esc, $, $$, toast } from "../ui.js";
import { url, DRAFT_KEYS } from "../data.js";
import { makeZip, download } from "./zip.js";
import * as base from "./base.js";

injectSprite();

// ---------- Stockage ----------
const ORDERS_KEY = "zk-admin-orders"; // commandes gardées ici avant la base de données : proposées à l'envoi
const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open("zarkech-admin", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files");
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
async function filesOp(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction("files", mode);
    const out = fn(tx.objectStore("files"));
    tx.oncomplete = () => res(out && "result" in out ? out.result : undefined);
    tx.onerror = () => rej(tx.error);
  });
}
const putFile = (path, blob) => filesOp("readwrite", (s) => s.put(blob, path));
const delFile = (path) => filesOp("readwrite", (s) => s.delete(path));
async function allFiles() {
  const db = await idb();
  return new Promise((res) => {
    const map = new Map();
    const cur = db.transaction("files", "readonly").objectStore("files").openCursor();
    cur.onsuccess = () => { const c = cur.result; if (!c) return res(map); map.set(c.key, c.value); c.continue(); };
    cur.onerror = () => res(map);
  });
}

const getJSON = async (p) => { const r = await fetch(url(p), { cache: "no-cache" }); if (!r.ok) throw new Error(p); return r.json(); };
const clone = (o) => JSON.parse(JSON.stringify(o));

const S = { pub: null, base: null, cat: null, set: null, assets: { products: {} }, files: new Map(), fileUrls: new Map(), orders: [] };

async function load() {
  const [fichierCat, fichierSet, assets, publie] = await Promise.all([getJSON("data/catalogue.json"), getJSON("data/settings.json"), getJSON("data/assets.json").catch(() => ({ products: {} })), base.lirePublication()]);
  const { cat, set } = publie || { cat: fichierCat, set: fichierSet };
  S.base = publie; // null : rien n'a encore été publié dans la base
  S.pub = { cat, set };
  S.assets = assets;
  try { S.cat = JSON.parse(localStorage.getItem(DRAFT_KEYS.catalogue)) || clone(cat); } catch { S.cat = clone(cat); }
  try { S.set = JSON.parse(localStorage.getItem(DRAFT_KEYS.settings)) || clone(set); } catch { S.set = clone(set); }
  S.files = await allFiles().catch(() => new Map());
  for (const [k, b] of S.files) S.fileUrls.set(k, URL.createObjectURL(b));
  await Promise.all(base.photosDe(S.cat).filter((p) => !S.files.has(p)).map(async (p) => { const b = await base.lirePhoto(p).catch(() => null); if (b) S.fileUrls.set(p, URL.createObjectURL(b)); }));
}

let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(DRAFT_KEYS.catalogue, JSON.stringify(S.cat));
      localStorage.setItem(DRAFT_KEYS.settings, JSON.stringify(S.set));
    } catch { toast("Le navigateur n'a plus de place pour enregistrer le brouillon."); }
    status();
  }, 250);
}
const anciennesCommandes = () => { try { return JSON.parse(localStorage.getItem(ORDERS_KEY)) || []; } catch { return []; } };
// comparaison sans tenir compte de l'ordre des champs : la base les rend dans un autre ordre
const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const dirty = () => !S.base || stable(S.cat) !== stable(S.pub.cat) || stable(S.set) !== stable(S.pub.set) || S.files.size > 0;
function status() {
  const d = dirty();
  $("[data-status]").innerHTML = `<span class="dot ${d ? "dirty" : ""}"></span>${d ? "Modifications non publiées" : "Identique au site en ligne"}`;
  $("[data-preview]").href = d ? url("index.html?apercu=1") : url("index.html?quitter-apercu=1");
  $("[data-preview]").textContent = d ? "Aperçu du site" : "Voir le site";
}
/** Lance une écriture dans la base et dit si elle a échoué */
async function ecrire(action, reussi) {
  try { await action(); if (reussi) toast(reussi); return true; } catch (e) { toast(base.erreur(e)); return false; }
}

// ---------- Outils ----------
const TYPES = {
  "table-rect": { label: "Table rectangulaire", dims: ["w", "d", "h"], placement: "floor", room: "salon", finish: "noir", thickness: 10 },
  "table-verre": { label: "Table en verre teinté", dims: ["w", "d", "h"], placement: "floor", room: "salon", finish: "verre", thickness: 10 },
  "table-dining": { label: "Table à manger", dims: ["w", "d", "h"], placement: "floor", room: "sejour", finish: "noir", thickness: 12 },
  "table-round": { label: "Table ronde", dims: ["w", "h"], placement: "floor", room: "salon", finish: "laiton", thickness: 10 },
  "shower-fixed": { label: "Paroi de douche fixe", dims: ["w", "h"], placement: "floor", room: "bain", finish: "chrome", thickness: 8 },
  "shower-sliding": { label: "Porte de douche coulissante", dims: ["w", "h"], placement: "floor", room: "bain", finish: "chrome", thickness: 8 },
  "door-hinged": { label: "Porte battante", dims: ["w", "h"], placement: "floor", room: "entree", finish: "chrome", thickness: 8 },
  "door-barn": { label: "Porte coulissante en applique", dims: ["w", "h"], placement: "floor", room: "entree", finish: "noir", thickness: 10 },
  "wall-panel": { label: "Tableau mural", dims: ["w", "h"], placement: "wall", room: "salon", finish: "chrome", thickness: 5 },
  "wall-frame": { label: "Tableau encadré", dims: ["w", "h"], placement: "wall", room: "salon", finish: "laiton", thickness: 4 },
  "wall-triptych": { label: "Triptyque (3 panneaux)", dims: ["w", "h"], placement: "wall", room: "salon", finish: "chrome", thickness: 5 },
  chessboard: { label: "Échiquier", dims: ["w"], placement: "floor", room: "salon", finish: "chrome", thickness: 8 },
};
// verre teinté : trois finitions préparées dans Blender (tools/blender), pas de motif imprimé en couleurs opaques
const verreTeinte = (p) => p.model.type === "table-verre";
const motifsPossibles = (p) => S.cat.motifs.filter((m) => (verreTeinte(p) ? m.family === "Verre teinté" : !m.unique));
const DIM_LABEL = { w: "Largeur", d: "Profondeur", h: "Hauteur" };
const slug = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "produit";
const fileUrl = (p) => (p ? S.fileUrls.get(p) || url(p) : "");
const motifById = (id) => S.cat.motifs.find((m) => m.id === id);
const imageUnique = (p) => p.motifs.length === 1 && !!motifById(p.motifs[0])?.unique; // tableau vendu avec sa seule image
const productById = (id) => S.cat.products.find((p) => p.id === id);
const priceFmt = (n) => (n == null ? "—" : `${new Intl.NumberFormat("fr-FR").format(n)} ${S.cat.currency || "DT"}`);
function swatch(m) {
  if (!m) return "";
  if (m.type === "color") return `background-color:${esc(m.color)}`;
  if (m.type === "image") return `background-image:url('${fileUrl(m.image)}')`;
  return `background-image:url('${url(`assets/motifs/${m.id}.webp`)}')`;
}
function thumb(p) {
  if (p.photos && p.photos[0]) return fileUrl(p.photos[0]);
  const inv = S.assets.products?.[p.id];
  if (inv && inv.images && inv.images[p.defaultMotif]) return url(`assets/products/${p.id}/${p.defaultMotif}/studio-600.webp`);
  const m = motifById(p.defaultMotif);
  if (m && m.type === "image") return fileUrl(m.image);
  return m && !m.type ? url(`assets/motifs/${m.id}.webp`) : "";
}
function sizeId(type, s) {
  if (type === "table-round") return `d${s.w}`;
  if (type === "chessboard") return `${s.w}x${s.w}`;
  if (type === "table-rect" || type === "table-verre" || type === "table-dining") return `${s.w}x${s.d}`;
  return `${s.w}x${s.h}`;
}
function sizeLabel(type, s) {
  if (type === "table-round") return `Ø ${s.w} cm`;
  if (type === "chessboard") return `${s.w} × ${s.w} cm`;
  if (type === "wall-triptych") return `3 × ${s.w} × ${s.h} cm`;
  if (type === "table-rect" || type === "table-verre" || type === "table-dining") return `${s.w} × ${s.d} cm`;
  return `${s.w} × ${s.h} cm`;
}
// Ce qui manque encore comme fichiers générés (3D pour la réalité augmentée, images)
function missing(p) {
  const inv = S.assets.products?.[p.id] || { models: [], images: {} };
  const models = [], images = [];
  for (const s of p.sizes) for (const m of p.motifs) {
    const mo = motifById(m);
    if (mo && mo.type) continue; // motifs ajoutés ici : fabriqués dans le navigateur
    if (!inv.models.includes(`${s.id}--${m}`)) models.push(`${s.id} × ${m}`);
  }
  for (const m of p.motifs) { const mo = motifById(m); if (mo && !mo.type && !(inv.images && inv.images[m])) images.push(m); }
  return { models, images };
}

async function compress(file, max = 1600) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  // une photo tient dans un document Firestore (900 Ko au plus) : la qualité baisse d'un cran si besoin
  for (const q of [0.88, 0.8, 0.7, 0.55, 0.4]) {
    const b = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
    if (b.size <= 880000) return b;
  }
  return compress(file, Math.round(max * 0.7));
}
function pick(accept = "image/*", multiple = false) {
  return new Promise((resolve) => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = accept; i.multiple = multiple;
    i.addEventListener("change", () => resolve([...i.files]), { once: true });
    i.click();
  });
}
async function addFile(path, blob) {
  await putFile(path, blob);
  S.files.set(path, blob);
  S.fileUrls.set(path, URL.createObjectURL(blob));
}

// ---------- Liaison des champs ----------
function setPath(obj, path, value) {
  const keys = path.split(".");
  let o = obj;
  for (const k of keys.slice(0, -1)) { if (o[k] == null || typeof o[k] !== "object") o[k] = {}; o = o[k]; }
  o[keys.at(-1)] = value;
}
function getPath(obj, path) { return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj); }
function readInput(el) {
  if (el.type === "checkbox") return el.checked;
  if (el.dataset.num !== undefined) { const v = el.value.trim().replace(",", "."); return v === "" ? null : Number(v); }
  return el.value;
}
let bindTarget = null, onBound = null;
document.addEventListener("input", (e) => {
  const el = e.target.closest("[data-k]");
  if (!el || !bindTarget) return;
  setPath(bindTarget, el.dataset.k, readInput(el));
  if (onBound) onBound(el.dataset.k, el);
  save();
});
document.addEventListener("change", (e) => {
  const el = e.target.closest("[data-k]");
  if (!el || !bindTarget || el.type !== "checkbox") return;
  // déjà traité par « input » sur la plupart des navigateurs ; on s'assure de l'enregistrement
  setPath(bindTarget, el.dataset.k, readInput(el));
  save();
});
const field = (label, k, obj, opts = {}) => {
  const v = getPath(obj, k);
  const id = `f-${k.replace(/\W/g, "-")}`;
  if (opts.type === "textarea") return `<div class="field ${opts.full ? "full" : ""}"><label for="${id}">${label}</label><textarea class="textarea" id="${id}" data-k="${k}" ${opts.placeholder ? `placeholder="${esc(opts.placeholder)}"` : ""}>${esc(v ?? "")}</textarea>${opts.hint ? `<span class="hint">${opts.hint}</span>` : ""}</div>`;
  if (opts.type === "checkbox") return `<label class="check ${opts.full ? "full" : ""}"><input type="checkbox" data-k="${k}" ${v ? "checked" : ""}><span>${label}${opts.hint ? `<br><span class="hint">${opts.hint}</span>` : ""}</span></label>`;
  return `<div class="field ${opts.full ? "full" : ""}"><label for="${id}">${label}</label><input class="input" id="${id}" data-k="${k}" ${opts.num ? 'data-num inputmode="decimal"' : ""} type="${opts.type || "text"}" value="${esc(v ?? "")}" ${opts.placeholder ? `placeholder="${esc(opts.placeholder)}"` : ""}>${opts.hint ? `<span class="hint">${opts.hint}</span>` : ""}</div>`;
};

// ---------- Navigation ----------
const NAV = [
  ["tableau", "home", "Tableau de bord"],
  ["produits", "box", "Produits et prix"],
  ["categories", "list", "Catégories"],
  ["motifs", "palette", "Motifs"],
  ["commandes", "bag", "Commandes"],
  ["clients", "user", "Clients"],
  ["parametres", "settings", "Paramètres"],
  ["publier", "upload", "Publier"],
];
function nav(current) {
  $("[data-nav]").innerHTML = NAV.map(([id, ic, label]) => `<a href="#${id}" ${current === id ? 'aria-current="page"' : ""}>${icon(ic)}${label}</a>`).join("");
}

function route() {
  const [page, arg] = decodeURIComponent(location.hash.replace(/^#/, "")).split("/");
  bindTarget = null; onBound = null;
  const main = $("[data-main]");
  const section = { produit: "produits", "nouveau-produit": "produits", commande: "commandes" }[page] || page || "tableau";
  nav(NAV.some(([id]) => id === section) ? section : "tableau");
  $("[data-main]").dataset.page = page;
  const views = { tableau: viewDashboard, produits: viewProducts, produit: () => viewProduct(arg), "nouveau-produit": newProduct, categories: viewCategories, motifs: viewMotifs, commandes: viewOrders, commande: () => viewOrder(arg), clients: viewClients, parametres: viewSettings, publier: viewPublish };
  (views[page] || viewDashboard)(main);
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
// ---------- Tableau de bord ----------
function viewDashboard(main) {
  const c = S.set.contact || {};
  const noPrice = S.cat.products.filter((p) => !p.sizes.some((s) => typeof s.price === "number" && s.price > 0));
  const hidden = S.cat.products.filter((p) => p.visible === false);
  const todo = S.cat.products.filter((p) => { const m = missing(p); return m.models.length || m.images.length; });
  const open = S.orders.filter((o) => !["livree", "annulee"].includes(o.status));
  const alerts = [];
  if (!S.base) alerts.push(`La base de données est vide. Une première publication y copie tout le catalogue : ensuite, vos changements apparaissent sur le site dès que vous publiez. <a href="#publier">Publier</a>`);
  if (anciennesCommandes().length) alerts.push(`${anciennesCommandes().length} commande(s) gardée(s) dans ce navigateur ne sont pas dans la base. <a href="#commandes">Les envoyer</a>`);
  if (!c.whatsapp && !c.email) alerts.push(`Ajoutez votre numéro WhatsApp ou votre e-mail : sans eux, les clients n'ont aucun moyen de vous joindre. <a href="#parametres">Paramètres</a>`);
  if (noPrice.length) alerts.push(`${noPrice.length} produit${noPrice.length > 1 ? "s" : ""} sans prix : le site affiche « Prix sur demande ». <a href="#produits">Ajouter les prix</a>`);
  if (!S.set.shop?.address && !S.set.shop?.city) alerts.push(`L'adresse de l'atelier n'est pas renseignée (utile pour le retrait). <a href="#parametres">Paramètres</a>`);
  if (!S.set.legal?.terms) alerts.push(`Les conditions de vente sont vides (paiement, délais, retours) : la page n'apparaît pas sur le site. <a href="#parametres">Paramètres</a>`);
  if (todo.length) alerts.push(`${todo.length} produit${todo.length > 1 ? "s" : ""} sans fichiers 3D ou images générés pour certaines tailles ou certains motifs. <a href="#publier">Voir quoi faire</a>`);
  if (S.base && dirty()) alerts.push(`Des modifications ne sont pas encore en ligne. <a href="#publier">Publier</a>`);
  main.innerHTML = `
    <div class="admin-head"><div><h1>Tableau de bord</h1><p class="help">Vos modifications restent dans ce navigateur jusqu'à ce que vous touchiez « Publier ». Les commandes arrivent ici en direct.</p></div></div>
    <div class="kpis">
      <div class="kpi"><strong>${S.cat.products.length - hidden.length}</strong><span>produits en ligne${hidden.length ? ` · ${hidden.length} masqué${hidden.length > 1 ? "s" : ""}` : ""}</span></div>
      <div class="kpi"><strong>${S.cat.motifs.filter((m) => !m.unique).length}</strong><span>motifs</span></div>
      <div class="kpi"><strong>${noPrice.length}</strong><span>produits sans prix</span></div>
      <div class="kpi"><strong>${open.length}</strong><span>commandes en cours</span></div>
    </div>
    <div class="panel" style="margin-top:24px">
      <h2>À faire</h2>
      <div class="alerts">${alerts.length ? alerts.map((a) => `<div class="alert">${icon("info")}<span>${a}</span></div>`).join("") : `<div class="alert ok">${icon("check")}<span>Tout est prêt.</span></div>`}</div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Dernières commandes</h2><a class="btn btn-secondary btn-sm" href="#commandes">Toutes les commandes</a></div>
      ${S.orders.length ? orderTable(S.orders.slice(0, 5)) : `<p class="help">Aucune commande pour l'instant. Celles du site apparaissent ici dès leur envoi.</p>`}
    </div>`;
}

// ---------- Produits ----------
function viewProducts(main) {
  const cats = Object.fromEntries(S.cat.categories.map((c) => [c.id, c.name]));
  main.innerHTML = `
    <div class="admin-head"><div><h1>Produits et prix</h1><p class="help">Touchez un produit pour modifier ses prix, ses tailles, ses motifs et sa fiche.</p></div><a class="btn btn-primary" href="#nouveau-produit">${icon("plus")}Ajouter un produit</a></div>
    <div class="table-wrap"><table class="data">
      <thead><tr><th></th><th>Produit</th><th>Catégorie</th><th class="num">Prix</th><th>Motifs</th><th>En ligne</th><th></th></tr></thead>
      <tbody>${S.cat.products.map((p) => {
        const prices = p.sizes.map((s) => s.price).filter((v) => typeof v === "number" && v > 0);
        return `<tr>
          <td><img src="${thumb(p)}" alt="" loading="lazy"></td>
          <td><a href="#produit/${p.id}"><strong>${esc(p.name)}</strong></a><br><span class="hint">${p.sizes.length} taille${p.sizes.length > 1 ? "s" : ""}${p.featured ? " · en avant" : ""}</span></td>
          <td>${esc(cats[p.category] || p.category)}</td>
          <td class="num">${prices.length ? (prices.length === p.sizes.length ? "" : "partiel · ") + `${priceFmt(Math.min(...prices))}${prices.length > 1 ? ` à ${priceFmt(Math.max(...prices))}` : ""}` : '<span class="tag off">à saisir</span>'}</td>
          <td>${imageUnique(p) ? "image unique" : p.motifs.length}</td>
          <td><span class="tag ${p.visible === false ? "off" : "on"}">${p.visible === false ? "masqué" : "oui"}</span></td>
          <td><a class="btn btn-secondary btn-sm" href="#produit/${p.id}">${icon("edit")}Modifier</a></td>
        </tr>`;
      }).join("")}</tbody>
    </table></div>`;
}

function newProduct() {
  const t = "wall-panel", def = TYPES[t];
  let base = "nouveau-produit", id = base, k = 2;
  while (productById(id)) id = `${base}-${k++}`;
  const motifs = S.cat.motifs.filter((m) => !m.unique && !m.id.startsWith("echecs-")).slice(0, 4).map((m) => m.id);
  const s = { w: 60, h: 40, price: null };
  S.cat.products.push({
    id, category: S.cat.categories[0]?.id || "", name: "Nouveau produit", short: "", description: "",
    model: { type: t, thickness: def.thickness, finish: def.finish }, placement: def.placement, room: def.room,
    sizes: [{ id: sizeId(t, s), label: sizeLabel(t, s), ...s }], defaultSize: sizeId(t, s),
    motifs, defaultMotif: motifs[0], customImage: true, customSize: true, specs: [], care: "", featured: false, visible: false, isNew: true,
  });
  save();
  location.replace(`#produit/${id}`);
}

function viewProduct(id) {
  const main = $("[data-main]");
  const p = productById(id);
  if (!p) { main.innerHTML = `<p>Produit introuvable. <a href="#produits">Retour aux produits</a></p>`; return; }
  const type = TYPES[p.model.type] || TYPES["wall-panel"];
  const miss = missing(p);
  bindTarget = p;
  onBound = (k) => {
    if (k === "name" && p.isNew) {
      const newId = slug(p.name);
      if (newId && newId !== p.id && !productById(newId)) {
        p.id = newId;
        history.replaceState(null, "", `#produit/${newId}`);
        const idField = $("[data-id-view]"); if (idField) idField.textContent = newId;
      }
    }
    if (k === "model.type") {
      const t = TYPES[p.model.type];
      p.placement = t.placement; p.room = t.room; p.model.finish = t.finish; p.model.thickness = t.thickness;
      viewProduct(p.id);
    }
  };
  main.innerHTML = `
    <div class="admin-head">
      <div><p class="t-small"><a class="link-arrow" href="#produits">${icon("arrow-left")}Produits</a></p><h1>${esc(p.name)}</h1><p class="hint">Identifiant : <code data-id-view>${esc(p.id)}</code>${p.isNew ? " (suit le nom tant que le produit n'est pas publié)" : ""}</p></div>
      <a class="btn btn-secondary" target="_blank" rel="noopener" href="${url(`produit.html?p=${p.id}&apercu=1`)}">${icon("eye")}Aperçu de la fiche</a>
    </div>

    <section class="panel"><h2>Général</h2>
      <div class="grid-2">
        ${field("Nom", "name", p)}
        <div class="field"><label for="f-cat">Catégorie</label><select class="select" id="f-cat" data-k="category">${S.cat.categories.map((c) => `<option value="${c.id}" ${c.id === p.category ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
        ${field("Accroche (sous le nom)", "short", p, { full: true })}
        ${field("Description", "description", p, { type: "textarea", full: true })}
        ${field("Entretien", "care", p, { type: "textarea", full: true })}
        ${field("En ligne", "visible", p, { type: "checkbox" })}
        ${field("Mis en avant sur l'accueil", "featured", p, { type: "checkbox" })}
      </div>
    </section>

    <section class="panel"><div class="panel-head"><h2>Tailles et prix</h2><button class="btn btn-secondary btn-sm" type="button" data-act="add-size">${icon("plus")}Ajouter une taille</button></div>
      <p class="help">Prix en ${esc(S.cat.currency || "DT")} pour une pièce. Laissez vide pour afficher « Prix sur demande ». Mesures en centimètres.</p>
      <div class="rows" data-sizes>${p.sizes.map((s, i) => `
        <div class="size-row" data-size-i="${i}">
          <div class="field"><span class="mini-label">Libellé</span><input class="input" data-sk="label" value="${esc(s.label)}"></div>
          ${["w", "d", "h"].map((d) => type.dims.includes(d) ? `<div class="field"><span class="mini-label">${p.model.type === "table-round" && d === "w" ? "Diamètre" : DIM_LABEL[d]}</span><input class="input" data-sk="${d}" inputmode="numeric" value="${s[d] ?? ""}"></div>` : `<div></div>`).join("")}
          <div class="field"><span class="mini-label">Prix</span><input class="input" data-sk="price" inputmode="decimal" value="${s.price ?? ""}" placeholder="sur demande"></div>
          <label class="check" title="Taille affichée par défaut"><input type="radio" name="defsize" data-def-size="${esc(s.id)}" ${p.defaultSize === s.id ? "checked" : ""}><span class="t-small">Par défaut</span></label>
          <button class="icon-btn" type="button" data-act="del-size" aria-label="Supprimer la taille ${esc(s.label)}" ${p.sizes.length < 2 ? "disabled" : ""}>${icon("trash")}</button>
        </div>`).join("")}</div>
      <div class="grid-2">
        ${field("Le client peut demander une taille sur mesure", "customSize", p, { type: "checkbox" })}
        ${field("Pose possible (affichée si le service est activé)", "installable", p, { type: "checkbox" })}
      </div>
    </section>

    ${imageUnique(p) ? `<section class="panel"><h2>Image</h2>
      <div class="motif-pick"><span style="display:flex;align-items:center;gap:8px"><span class="swatch" style="${swatch(motifById(p.motifs[0]))}"></span>${esc(motifById(p.motifs[0]).name)}</span></div>
      <p class="help">Ce tableau est vendu avec cette seule image : le site ne propose pas d'autre motif.</p>
    </section>` : `<section class="panel"><h2>${verreTeinte(p) ? "Finitions du verre" : "Motifs proposés"}</h2>
      <div class="motif-pick">${motifsPossibles(p).map((m) => `<label><input type="checkbox" data-motif="${m.id}" ${p.motifs.includes(m.id) ? "checked" : ""}><span class="swatch" style="${swatch(m)}"></span><span>${esc(m.name)}${p.defaultMotif === m.id ? "<br><strong>par défaut</strong>" : ""}</span></label>`).join("")}</div>
      <div class="field" style="max-width:360px"><label for="f-defm">${verreTeinte(p) ? "Finition affichée" : "Motif affiché"} par défaut</label><select class="select" id="f-defm" data-k="defaultMotif">${p.motifs.map((m) => `<option value="${m}" ${m === p.defaultMotif ? "selected" : ""}>${esc(motifById(m)?.name || m)}</option>`).join("")}</select></div>
      ${verreTeinte(p) ? "" : field("Le client peut imprimer sa propre image", "customImage", p, { type: "checkbox" })}
    </section>`}

    <section class="panel"><h2>Modèle 3D et réalité augmentée</h2>
      <div class="grid-2">
        <div class="field"><label for="f-type">Forme</label><select class="select" id="f-type" data-k="model.type">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${k === p.model.type ? "selected" : ""}>${t.label}</option>`).join("")}</select></div>
        ${field("Épaisseur du verre (mm)", "model.thickness", p, { num: true })}
        ${verreTeinte(p) ? "" : `<div class="field"><label for="f-finish">Finition du métal</label><select class="select" id="f-finish" data-k="model.finish">${[["chrome", "Chrome"], ["noir", "Noir mat"], ["laiton", "Laiton"]].map(([k, l]) => `<option value="${k}" ${k === p.model.finish ? "selected" : ""}>${l}</option>`).join("")}</select></div>`}
        ${p.model.type === "chessboard" ? field("Avec les 32 pièces en verre", "model.pieces", p, { type: "checkbox" }) : ""}
      </div>
      ${miss.models.length || miss.images.length ? `<div class="alert">${icon("info")}<span>Fichiers à générer pour ${miss.models.length ? `${miss.models.length} combinaison${miss.models.length > 1 ? "s" : ""} taille × motif (réalité augmentée sur Android)` : ""}${miss.models.length && miss.images.length ? " et " : ""}${miss.images.length ? `les images de ${miss.images.length} motif${miss.images.length > 1 ? "s" : ""}` : ""}. ${verreTeinte(p) ? "En attendant, la 3D montre la taille déjà publiée." : "En attendant, la 3D est fabriquée directement dans le navigateur."} <a href="#publier">Comment faire</a></span></div>` : `<div class="alert ok">${icon("check")}<span>Tous les fichiers 3D et images sont générés.</span></div>`}
    </section>

    <section class="panel"><div class="panel-head"><h2>Caractéristiques</h2><button class="btn btn-secondary btn-sm" type="button" data-act="add-spec">${icon("plus")}Ajouter une ligne</button></div>
      <div class="rows">${p.specs.map(([k, v], i) => `<div class="spec-row" data-spec-i="${i}"><div class="field"><span class="mini-label">Intitulé</span><input class="input" data-spk="0" value="${esc(k)}"></div><div class="field"><span class="mini-label">Valeur</span><input class="input" data-spk="1" value="${esc(v)}"></div><button class="icon-btn" type="button" data-act="del-spec" aria-label="Supprimer la ligne">${icon("trash")}</button></div>`).join("") || '<p class="help">Aucune ligne. Exemple : « Verre » · « Verre trempé 8 mm ».</p>'}</div>
    </section>

    <section class="panel"><div class="panel-head"><h2>Photos réelles</h2><button class="btn btn-secondary btn-sm" type="button" data-act="add-photo">${icon("upload")}Ajouter des photos</button></div>
      <p class="help">Elles s'ajoutent aux rendus 3D sur la fiche produit, et remplacent la vignette quand il n'y a pas de rendu.</p>
      <div class="photos">${(p.photos || []).map((ph, i) => `<figure><img src="${fileUrl(ph)}" alt=""><button class="round round-sm round-light" type="button" data-act="del-photo" data-i="${i}" aria-label="Retirer la photo">${icon("close")}</button></figure>`).join("")}</div>
    </section>

    <div class="sticky-actions">
      <button class="btn btn-ghost" type="button" data-act="del-product">${icon("trash")}Supprimer le produit</button>
      <a class="btn btn-primary" href="#produits">${icon("check")}Terminé</a>
    </div>`;
}

// tailles, motifs, caractéristiques, photos : champs à structure particulière
document.addEventListener("input", (e) => {
  const row = e.target.closest("[data-size-i]");
  if (row && bindTarget && bindTarget.sizes) {
    const p = bindTarget, s = p.sizes[Number(row.dataset.sizeI)], k = e.target.dataset.sk;
    if (!k) return;
    if (k === "label") s.label = e.target.value;
    else {
      const raw = e.target.value.trim().replace(",", ".");
      const v = raw === "" ? null : Number(raw);
      s[k] = Number.isFinite(v) ? v : null;
      if (k !== "price") {
        // nouvelles mesures = nouvel identifiant (les anciens fichiers 3D ne correspondent plus)
        const old = s.id, nid = sizeId(p.model.type, s);
        if (nid && !p.sizes.some((x) => x !== s && x.id === nid)) { s.id = nid; if (p.defaultSize === old) p.defaultSize = nid; }
        const lab = row.querySelector('[data-sk="label"]');
        if (lab && (lab.value === "" || lab.dataset.auto !== "0")) { s.label = sizeLabel(p.model.type, s); lab.value = s.label; }
      }
    }
    if (k === "label") e.target.dataset.auto = "0";
    save();
    return;
  }
  const spec = e.target.closest("[data-spec-i]");
  if (spec && bindTarget && bindTarget.specs && e.target.dataset.spk !== undefined) {
    bindTarget.specs[Number(spec.dataset.specI)][Number(e.target.dataset.spk)] = e.target.value;
    save();
  }
});
document.addEventListener("change", (e) => {
  const p = bindTarget;
  if (!p) return;
  if (e.target.matches("[data-def-size]")) { p.defaultSize = e.target.dataset.defSize; save(); }
  if (e.target.matches("[data-motif]") && p.motifs) {
    const m = e.target.dataset.motif;
    if (e.target.checked && !p.motifs.includes(m)) p.motifs.push(m);
    if (!e.target.checked) {
      if (p.motifs.length < 2) { e.target.checked = true; toast("Gardez au moins un motif."); return; }
      p.motifs = p.motifs.filter((x) => x !== m);
      if (p.defaultMotif === m) p.defaultMotif = p.motifs[0];
    }
    save();
    viewProduct(p.id);
  }
});

// ---------- Catégories ----------
function viewCategories(main) {
  bindTarget = S.cat;
  main.innerHTML = `
    <div class="admin-head"><div><h1>Catégories</h1><p class="help">Nom affiché dans la boutique, nom court (menu et onglets) et texte d'introduction.</p></div></div>
    ${S.cat.categories.map((c, i) => `
      <section class="panel">
        <div class="panel-head"><h2>${esc(c.name)}</h2><span class="hint">${S.cat.products.filter((p) => p.category === c.id).length} produit(s) · identifiant ${esc(c.id)}</span>
          <span><button class="icon-btn" type="button" data-act="cat-up" data-i="${i}" aria-label="Monter" ${i === 0 ? "disabled" : ""}>${icon("chevron-up")}</button><button class="icon-btn" type="button" data-act="cat-down" data-i="${i}" aria-label="Descendre" ${i === S.cat.categories.length - 1 ? "disabled" : ""}>${icon("chevron-down")}</button></span>
        </div>
        <div class="grid-2">
          ${field("Nom", `categories.${i}.name`, S.cat)}
          ${field("Nom court", `categories.${i}.short`, S.cat)}
          ${field("Introduction", `categories.${i}.description`, S.cat, { type: "textarea", full: true })}
        </div>
      </section>`).join("")}`;
}

// ---------- Motifs ----------
function viewMotifs(main) {
  bindTarget = S.cat;
  const used = (id) => S.cat.products.filter((p) => p.motifs.includes(id)).length;
  main.innerHTML = `
    <div class="admin-head"><div><h1>Motifs</h1><p class="help">Renommez les motifs, ou ajoutez une couleur unie ou une image à imprimer. Les nouveaux motifs se cochent ensuite dans chaque produit.</p></div>
      <span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-secondary" type="button" data-act="add-color">${icon("palette")}Couleur unie</button><button class="btn btn-primary" type="button" data-act="add-image-motif">${icon("image")}Image</button></span></div>
    <div class="grid-3">${S.cat.motifs.map((m, i) => (m.unique ? "" : `
      <div class="motif-card">
        <div class="swatch-big" style="${swatch(m)}"></div>
        <input class="input" data-k="motifs.${i}.name" value="${esc(m.name)}" aria-label="Nom du motif">
        <input class="input" data-k="motifs.${i}.family" value="${esc(m.family || "")}" aria-label="Famille du motif">
        ${m.type === "color" ? `<input class="input" type="color" data-k="motifs.${i}.color" value="${esc(m.color)}" aria-label="Couleur">` : ""}
        <span class="hint">${used(m.id)} produit(s)${m.type ? " · ajouté ici" : ""}</span>
        ${m.type ? `<button class="btn btn-ghost btn-sm" type="button" data-act="del-motif" data-id="${m.id}">${icon("trash")}Supprimer</button>` : ""}
      </div>`)).join("")}</div>`;
}

// ---------- Commandes ----------
const STATUSES = [["nouvelle", "Nouvelle"], ["confirmee", "Confirmée"], ["production", "En impression"], ["prete", "Prête"], ["livree", "Livrée ou retirée"], ["annulee", "Annulée"]];
const statusLabel = (s) => (STATUSES.find(([k]) => k === s) || [, s])[1];

// « 1 250,5 DT » → 1250.5 ; « à confirmer » → 0
const nombre = (t) => { const n = Number(String(t ?? "").replace(/[^\d,.]/g, "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : 0; };
const coupe = (t, max) => String(t || "").slice(0, max);
/** Met une commande collée, ou gardée dans ce navigateur, au format de la base */
function versCommande(o) {
  const c = o.customer || {}, notees = o.items.slice(0, 10), total = nombre(o.total);
  return {
    code: o.code, date: o.date, status: o.status || "nouvelle", channel: "manuel", reception: coupe(o.reception, 120), total: total || null, text: coupe(o.text, 10000),
    customer: { name: coupe(c.name, 100), phone: coupe(c.phone, 40), city: coupe(c.city, 100), address: coupe(c.address, 300), email: coupe(c.email, 200), message: coupe(c.message, 2000) },
    items: notees.map((i) => { const qty = Math.min(99, Math.max(1, Math.round(i.qty) || 1)); return { product: "", name: coupe(i.name, 160), motif: coupe(i.motif, 120), size: coupe(i.size, 100), qty, price: nombre(i.price) / qty, option: i.pose ? "pose" : "" }; }), // le message donne le prix de la ligne, la base celui de la pièce
  };
}
const CANAUX = { site: "Site", whatsapp: "Site et WhatsApp", email: "Site et e-mail", manuel: "Ajoutée à la main" };

function parseOrder(text) {
  const get = (label) => { const m = text.match(new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, "mi")); return m ? m[1].trim() : ""; };
  const code = (text.match(/ZK-\d{6}-[A-Z0-9]{4}/) || [])[0] || `ZK-MANUEL-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const items = [];
  let cur = null;
  for (const line of text.split(/\r?\n/)) {
    const start = line.match(/^\s*(\d+)\)\s+(.+)$/);
    if (start) { cur = { name: start[2].trim(), motif: "", size: "", qty: 1, price: 0, pose: false }; items.push(cur); continue; }
    if (!cur) continue;
    const kv = line.match(/^\s+(Motif|Finition|Taille|Quantité|Prix|Pose)\s*:\s*(.+)$/i);
    if (kv) {
      const k = kv[1].toLowerCase(), v = kv[2].trim();
      if (k === "motif" || k === "finition") cur.motif = v; else if (k === "taille") cur.size = v; else if (k === "prix") cur.price = nombre(v);
      else if (k === "pose") cur.pose = /oui/i.test(v); else cur.qty = Number(v) || 1;
    } else if (line.trim() === "") cur = null;
  }
  return {
    code, date: Date.now(), status: "nouvelle", items, text,
    customer: { name: get("Nom"), phone: get("Téléphone"), city: get("Ville"), address: get("Adresse"), email: get("E-mail"), message: get("Message") },
    reception: get("Réception"), total: get("Total"), notes: "",
  };
}

function orderTable(list) {
  return `<div class="table-wrap"><table class="data"><thead><tr><th>Commande</th><th>Date</th><th>Client</th><th>Articles</th><th>Total</th><th>Statut</th></tr></thead><tbody>
    ${list.map((o) => `<tr><td><a href="#commande/${encodeURIComponent(o.code)}"><strong>${esc(o.code)}</strong></a></td><td>${new Date(o.date).toLocaleDateString("fr-FR")}</td><td>${esc(o.customer.name || "—")}<br><span class="hint">${esc(o.customer.phone || "")}${o.customer.city ? ` · ${esc(o.customer.city)}` : ""}</span></td><td>${o.items.reduce((n, i) => n + i.qty, 0)}</td><td>${o.total == null ? "à confirmer" : esc(priceFmt(o.total))}</td><td><span class="tag ${o.status === "annulee" ? "off" : o.status === "livree" ? "on" : ""}">${statusLabel(o.status)}</span></td></tr>`).join("")}
  </tbody></table></div>`;
}

function viewOrders(main) {
  const locales = anciennesCommandes(), garde = $("[data-paste]")?.value || ""; // la liste se redessine en direct : on garde le texte en cours
  main.innerHTML = `
    <div class="admin-head"><div><h1>Commandes</h1><p class="help">Les commandes du site arrivent ici dès leur envoi. Celles reçues autrement s'ajoutent en collant le message. Les 300 dernières sont affichées.</p></div>
      <span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-secondary" type="button" data-act="export-orders" ${S.orders.length ? "" : "disabled"}>${icon("download")}Exporter (CSV)</button></span></div>
    ${locales.length ? `<section class="panel"><h2>Commandes gardées dans ce navigateur</h2><p class="help">${locales.length} commande(s) enregistrée(s) avant la base de données.</p><div><button class="btn btn-primary" type="button" data-act="envoyer-locales">${icon("upload")}Les envoyer dans la base</button></div></section>` : ""}
    <section class="panel"><h2>Suivi</h2>${S.orders.length ? orderTable(S.orders) : '<p class="help">Aucune commande pour l\'instant.</p>'}</section>
    <section class="panel">
      <h2>Ajouter une commande reçue autrement</h2>
      <div class="field"><label for="paste">Collez le message WhatsApp ou l'e-mail de commande</label><textarea class="textarea" id="paste" data-paste placeholder="Bonjour Zarkesh, voici ma commande :&#10;Commande ZK-…">${esc(garde)}</textarea></div>
      <div><button class="btn btn-secondary" type="button" data-act="import-order">${icon("plus")}Ajouter la commande</button></div>
    </section>`;
}

function viewOrder(code) {
  const main = $("[data-main]");
  const o = S.orders.find((x) => x.code === code);
  if (!o) { main.innerHTML = `<p>Commande introuvable. <a href="#commandes">Retour</a></p>`; return; }
  const c = o.customer;
  const wa = String(c.phone || "").replace(/[^\d]/g, "");
  main.innerHTML = `
    <div class="admin-head"><div><p class="t-small"><a class="link-arrow" href="#commandes">${icon("arrow-left")}Commandes</a></p><h1>${esc(o.code)}</h1><p class="hint">Reçue le ${new Date(o.date).toLocaleString("fr-FR")} · ${CANAUX[o.channel] || esc(o.channel)}${o.uid ? " · client avec un compte" : ""}</p></div>
      <div class="field"><label for="st">Statut</label><select class="select" id="st" data-order-status>${STATUSES.map(([k, l]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
    <div class="grid-2">
      <section class="panel"><h2>Client</h2>
        <dl class="specs">${[["Nom", c.name], ["Téléphone", c.phone], ["Ville", c.city], ["Adresse", c.address], ["E-mail", c.email], ["Réception", o.reception], ["Message", c.message]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        ${wa ? `<a class="btn btn-secondary" href="https://wa.me/${wa.length === 8 ? `216${wa}` : wa}" target="_blank" rel="noopener">${icon("whatsapp")}Répondre sur WhatsApp</a>` : ""}
      </section>
      <section class="panel"><h2>Articles</h2>
        <div class="table-wrap"><table class="data"><thead><tr><th>Produit</th><th>Motif</th><th>Taille</th><th class="num">Qté</th><th>Prix</th></tr></thead><tbody>
          ${o.items.map((i) => `<tr><td>${esc(i.name)}${i.option === "pose" ? '<br><span class="tag">pose</span>' : ""}</td><td>${esc(i.motif || "—")}</td><td>${esc(i.size)}</td><td class="num">${esc(i.qty)}</td><td>${i.price > 0 ? esc(priceFmt(i.price * i.qty)) : "à confirmer"}</td></tr>`).join("")}
        </tbody></table></div>
        <p><strong>Total :</strong> ${o.total == null ? "à confirmer" : esc(priceFmt(o.total))}</p>
      </section>
    </div>
    <section class="panel"><h2>Notes internes</h2><textarea class="textarea" data-order-notes placeholder="Prix confirmé, date de retrait, acompte…" disabled></textarea><p class="hint">Le client ne voit pas ces notes.</p></section>
    ${o.text ? `<section class="panel"><h2>Message d'origine</h2><div class="order-text">${esc(o.text)}</div></section>` : ""}
    <div class="sticky-actions"><button class="btn btn-ghost" type="button" data-act="del-order">${icon("trash")}Supprimer</button><a class="btn btn-primary" href="#commandes">Terminé</a></div>`;
  $("[data-order-status]").addEventListener("change", async (e) => { if (!(await ecrire(() => base.changerStatut(o.code, e.target.value), "Statut enregistré : le client le voit dans son compte"))) e.target.value = o.status; });
  const note = $("[data-order-notes]");
  base.lireNote(o.code).then((t) => { note.value = t; note.disabled = false; }, (e) => toast(base.erreur(e)));
  note.addEventListener("change", () => ecrire(() => base.ecrireNote(o.code, note.value), "Note enregistrée"));
  main.dataset.order = o.code;
}

// ---------- Clients ----------
async function viewClients(main) {
  const tete = `<div class="admin-head"><div><h1>Clients</h1><p class="help">Les personnes qui ont créé un compte sur le site (les 300 dernières). Elles modifient leurs coordonnées elles-mêmes.</p></div></div>`;
  main.innerHTML = `${tete}<p class="help">Chargement…</p>`;
  let l;
  try { l = await base.lireClients(); } catch (e) { l = null; toast(base.erreur(e)); }
  if (main.dataset.page !== "clients") return; // une autre page a été ouverte entre-temps
  const n = (id) => S.orders.filter((o) => o.uid === id).length;
  main.innerHTML = tete + (!l ? '<p class="help">La liste n\'a pas pu être lue. Rechargez la page.</p>' : !l.length ? '<p class="help">Aucun compte client pour l\'instant.</p>' : `<div class="table-wrap"><table class="data"><thead><tr><th>Client</th><th>Téléphone</th><th>E-mail</th><th>Ville</th><th>Inscrit le</th><th class="num">Commandes</th></tr></thead><tbody>
    ${l.map((c) => `<tr><td><strong>${esc(c.name || "Sans nom")}</strong></td><td>${esc(c.phone || "—")}</td><td>${esc(c.email || "—")}</td><td>${esc(c.city || "—")}</td><td>${new Date(c.date).toLocaleDateString("fr-FR")}</td><td class="num">${n(c.id)}</td></tr>`).join("")}</tbody></table></div>`);
}

// ---------- Paramètres ----------
function viewSettings(main) {
  const s = S.set;
  s.shop ||= {}; s.contact ||= {}; s.ordering ||= {}; s.services ||= {}; s.legal ||= {};
  bindTarget = s;
  const svc = (k, title) => { s.services[k] ||= { enabled: false, label: title, text: "" }; return `<div class="panel" style="margin:0"><div class="grid-2">${field(`Proposer : ${title}`, `services.${k}.enabled`, s, { type: "checkbox", full: true })}${field("Nom affiché", `services.${k}.label`, s)}${field("Précision", `services.${k}.text`, s)}</div></div>`; };
  main.innerHTML = `
    <div class="admin-head"><div><h1>Paramètres</h1><p class="help">Tout ce qui est vide n'apparaît pas sur le site.</p></div></div>
    <section class="panel"><h2>Boutique</h2><div class="grid-2">
      ${field("Nom", "shop.name", s)}${field("Adresse du site", "shop.url", s, { type: "url", placeholder: "https://…" })}
      ${field("Adresse de l'atelier", "shop.address", s)}${field("Ville", "shop.city", s)}
      ${field("Lien Google Maps", "shop.mapUrl", s, { type: "url", placeholder: "https://maps.app.goo.gl/…" })}${field("Horaires", "shop.hours", s, { placeholder: "Du lundi au samedi, 9 h à 18 h" })}
    </div></section>
    <section class="panel"><h2>Coordonnées</h2><div class="grid-2">
      ${field("Numéro WhatsApp", "contact.whatsapp", s, { type: "tel", placeholder: "+216 …", hint: "Avec l'indicatif du pays : les commandes y arrivent." })}
      ${field("Téléphone", "contact.phone", s, { type: "tel" })}
      ${field("E-mail", "contact.email", s, { type: "email" })}
      ${field("Instagram (lien)", "contact.instagram", s, { type: "url" })}
      ${field("Facebook (lien)", "contact.facebook", s, { type: "url" })}
    </div></section>
    <section class="panel"><h2>Commandes</h2><div class="grid-2">
      ${field("Recevoir les commandes ici, dans l'administration", "ordering.online", s, { type: "checkbox", full: true })}
      ${field("Proposer aussi l'envoi sur WhatsApp", "ordering.whatsapp", s, { type: "checkbox" })}
      ${field("Proposer aussi l'envoi par e-mail", "ordering.email", s, { type: "checkbox" })}
      ${field("Adresse d'un formulaire en ligne (facultatif)", "ordering.endpoint", s, { type: "url", full: true, placeholder: "https://formspree.io/f/…", hint: "Si vous créez un formulaire (Formspree, Getform…), les commandes y sont envoyées en plus." })}
      ${field("Ce qui se passe après l'envoi (affiché au client)", "ordering.note", s, { type: "textarea", full: true })}
    </div></section>
    <section class="panel"><h2>Services</h2><div class="rows">
      ${svc("pickup", "Retrait à l'atelier")}${svc("delivery", "Livraison à domicile")}${svc("installation", "Pose à domicile")}${svc("customSize", "Dimensions sur mesure")}${svc("customImage", "Impression de votre image")}
    </div></section>
    <section class="panel"><h2>Mentions légales</h2><div class="grid-2">
      ${field("Raison sociale", "legal.company", s)}${field("Matricule fiscal", "legal.taxId", s)}${field("Registre (RNE)", "legal.rne", s)}${field("Hébergeur du site", "legal.host", s)}
      ${field("Conditions de vente", "legal.terms", s, { type: "textarea", full: true, hint: "Paiement, délais, retrait, livraison, retours. Une ligne vide sépare deux paragraphes ; commencez une ligne par # pour un titre. La page n'apparaît que si ce texte est rempli." })}
    </div></section>`;
}

// ---------- Publier ----------
function changes() {
  const out = [];
  const pub = Object.fromEntries(S.pub.cat.products.map((p) => [p.id, stable(p)]));
  for (const p of S.cat.products) {
    if (!pub[p.id]) out.push(`Nouveau produit : ${p.name}`);
    else if (pub[p.id] !== stable(p)) out.push(`Produit modifié : ${p.name}`);
  }
  for (const id of Object.keys(pub)) if (!productById(id)) out.push(`Produit supprimé : ${JSON.parse(pub[id]).name}`);
  if (stable(S.cat.motifs) !== stable(S.pub.cat.motifs)) out.push("Motifs modifiés");
  if (stable(S.cat.categories) !== stable(S.pub.cat.categories)) out.push("Catégories modifiées");
  if (stable(S.set) !== stable(S.pub.set)) out.push("Paramètres modifiés");
  if (S.files.size) out.push(`${S.files.size} fichier(s) ajouté(s) (photos, motifs)`);
  return out;
}

function viewPublish(main) {
  const ch = changes();
  const gen = S.cat.products.filter((p) => { const m = missing(p); return m.models.length || m.images.length; });
  main.innerHTML = `
    <div class="admin-head"><div><h1>Publier</h1><p class="help">Vos changements partent dans la base de données et le site les affiche aussitôt.</p></div></div>
    <section class="panel"><h2>1. Vérifier</h2>
      ${!S.base ? '<p>Première publication : tout le catalogue et les paramètres sont copiés dans la base.</p>' : ""}
      ${ch.length ? `<ul class="steps-list" style="list-style:disc">${ch.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : S.base ? '<p class="help">Aucune différence avec le site en ligne.</p>' : ""}
      <div><a class="btn btn-secondary" href="${url("index.html?apercu=1")}" target="_blank" rel="noopener">${icon("eye")}Voir l'aperçu du site</a></div>
      <p class="help">L'aperçu s'ouvre dans ce navigateur seulement, avec vos modifications.</p>
    </section>
    <section class="panel"><h2>2. Mettre en ligne</h2>
      <div><button class="btn btn-primary" type="button" data-act="publier" ${dirty() ? "" : "disabled"}>${icon("upload")}Publier maintenant</button></div>
      ${gen.length ? `<p class="help">Réalité augmentée et images manquantes pour ${gen.length} produit(s). Sur l'ordinateur du projet : <code>npm run generate -- --product=${gen.map((p) => p.id).join(",")}</code>, puis mettez le site en ligne.</p>` : ""}
    </section>
    <section class="panel"><h2>Copie de sauvegarde</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-secondary" type="button" data-act="zip">${icon("download")}Tout télécharger (.zip)</button>
        <button class="btn btn-secondary" type="button" data-act="dl-catalogue">catalogue.json</button>
        <button class="btn btn-secondary" type="button" data-act="dl-settings">settings.json</button>
      </div>
      <p class="help">Le site garde ces deux fichiers en secours, dans <code>public/data/</code>, au cas où la base ne répond pas.</p>
    </section>
    <section class="panel"><h2>Autres actions</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-secondary" type="button" data-act="import-json">${icon("upload")}Importer des fichiers .json</button>
        <button class="btn btn-ghost" type="button" data-act="reset">${icon("rotate")}Repartir de la version en ligne</button>
      </div>
      <p class="help">« Repartir de la version en ligne » efface le brouillon de ce navigateur (produits, prix, paramètres et fichiers ajoutés). Les commandes restent.</p>
    </section>`;
}

// ---------- Actions ----------
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const act = b.dataset.act;
  const p = bindTarget && bindTarget.sizes ? bindTarget : null;
  switch (act) {
    case "add-size": {
      const last = p.sizes.at(-1) || { w: 60, h: 60, d: 60 };
      const s = { ...last, price: null };
      s.w = (s.w || 60) + 10;
      s.id = sizeId(p.model.type, s); s.label = sizeLabel(p.model.type, s);
      if (p.sizes.some((x) => x.id === s.id)) s.id += "-2";
      p.sizes.push(s); save(); viewProduct(p.id); break;
    }
    case "del-size": {
      const i = Number(b.closest("[data-size-i]").dataset.sizeI);
      const [gone] = p.sizes.splice(i, 1);
      if (p.defaultSize === gone.id) p.defaultSize = p.sizes[0].id;
      save(); viewProduct(p.id); break;
    }
    case "add-spec": p.specs.push(["", ""]); save(); viewProduct(p.id); break;
    case "del-spec": p.specs.splice(Number(b.closest("[data-spec-i]").dataset.specI), 1); save(); viewProduct(p.id); break;
    case "add-photo": {
      const files = await pick("image/*", true);
      for (const f of files) {
        const path = `assets/uploads/products/${p.id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.jpg`;
        await addFile(path, await compress(f));
        (p.photos ||= []).push(path);
      }
      save(); viewProduct(p.id); break;
    }
    case "del-photo": {
      const [path] = p.photos.splice(Number(b.dataset.i), 1);
      if (S.files.has(path)) { await delFile(path); S.files.delete(path); }
      save(); viewProduct(p.id); break;
    }
    case "del-product":
      if (!confirm(`Supprimer « ${p.name} » du brouillon ? Il disparaîtra du site à la prochaine publication.`)) return;
      S.cat.products = S.cat.products.filter((x) => x !== p);
      save(); location.hash = "#produits"; break;
    case "cat-up": case "cat-down": {
      const i = Number(b.dataset.i), j = act === "cat-up" ? i - 1 : i + 1;
      [S.cat.categories[i], S.cat.categories[j]] = [S.cat.categories[j], S.cat.categories[i]];
      save(); viewCategories($("[data-main]")); break;
    }
    case "add-color": {
      const name = prompt("Nom de la couleur (par exemple : Bleu nuit)");
      if (!name) return;
      let id = `couleur-${slug(name)}`; while (motifById(id)) id += "-2";
      S.cat.motifs.push({ id, name, family: "Couleurs unies", type: "color", color: "#1d4f91", colors: ["#1d4f91"] });
      save(); viewMotifs($("[data-main]")); toast("Couleur ajoutée : choisissez la teinte, puis cochez-la dans les produits."); break;
    }
    case "add-image-motif": {
      const [f] = await pick("image/*");
      if (!f) return;
      const name = prompt("Nom du motif", f.name.replace(/\.[a-z0-9]+$/i, "")) || "Image";
      let id = `image-${slug(name)}`; while (motifById(id)) id += "-2";
      const path = `assets/uploads/motifs/${id}-${Date.now().toString(36)}.jpg`;
      await addFile(path, await compress(f, 2048));
      S.cat.motifs.push({ id, name, family: "Images", type: "image", image: path });
      save(); viewMotifs($("[data-main]")); toast("Image ajoutée : cochez-la dans les produits concernés."); break;
    }
    case "del-motif": {
      const id = b.dataset.id;
      const users = S.cat.products.filter((x) => x.motifs.includes(id));
      if (users.some((x) => x.motifs.length < 2)) { toast("Ce motif est le seul d'un produit : ajoutez-en un autre à ce produit d'abord."); return; }
      if (!confirm(`Supprimer ce motif${users.length ? ` (retiré de ${users.length} produit(s))` : ""} ?`)) return;
      const m = motifById(id);
      for (const x of users) { x.motifs = x.motifs.filter((k) => k !== id); if (x.defaultMotif === id) x.defaultMotif = x.motifs[0]; }
      S.cat.motifs = S.cat.motifs.filter((k) => k.id !== id);
      if (m.image && S.files.has(m.image)) { await delFile(m.image); S.files.delete(m.image); }
      save(); viewMotifs($("[data-main]")); break;
    }
    case "import-order": {
      const text = $("[data-paste]").value.trim();
      if (!text) { toast("Collez d'abord le message de commande."); return; }
      const o = versCommande(parseOrder(text));
      if (S.orders.some((x) => x.code === o.code)) { toast("Cette commande est déjà enregistrée."); location.hash = `#commande/${encodeURIComponent(o.code)}`; return; }
      b.disabled = true;
      const ok = await ecrire(() => base.ajouterCommande({ ...o, date: null }), o.items.length ? "Commande ajoutée" : "Aucun article reconnu : la commande est ajoutée avec le message complet.");
      b.disabled = false;
      if (!ok) return;
      $("[data-paste]").value = "";
      location.hash = `#commande/${encodeURIComponent(o.code)}`; break;
    }
    case "envoyer-locales": {
      b.disabled = true;
      const reste = [];
      for (const o of anciennesCommandes()) {
        if (S.orders.some((x) => x.code === o.code)) continue;
        try { await base.ajouterCommande(versCommande(o)); if (o.notes) await base.ecrireNote(o.code, o.notes); } catch { reste.push(o); }
      }
      if (reste.length) localStorage.setItem(ORDERS_KEY, JSON.stringify(reste)); else localStorage.removeItem(ORDERS_KEY);
      toast(reste.length ? `${reste.length} commande(s) n'ont pas pu être envoyées.` : "Commandes envoyées dans la base.");
      viewOrders($("[data-main]")); break;
    }
    case "del-order": {
      const code = $("[data-main]").dataset.order;
      if (!confirm("Supprimer définitivement cette commande ? Le client ne la verra plus non plus.")) return;
      if (await ecrire(() => base.supprimerCommande(code), "Commande supprimée")) location.hash = "#commandes"; break;
    }
    case "publier": {
      b.disabled = true; b.textContent = "Publication…";
      const cat = cleanCatalogue(), set = clone(S.set), nouvelles = base.photosDe(cat).filter((p) => S.files.has(p)), avant = S.base ? base.photosDe(S.base.cat) : [];
      try {
        for (const p of nouvelles) await base.envoyerPhoto(p, S.files.get(p)); // les photos d'abord : le site ne montre jamais une photo absente
        const versions = await base.publier({ cat, set, avant: S.base });
        S.base = { cat, set, versions }; S.pub = { cat: clone(cat), set: clone(set) }; S.cat = clone(cat); S.set = clone(set);
        localStorage.removeItem(DRAFT_KEYS.catalogue); localStorage.removeItem(DRAFT_KEYS.settings);
        for (const p of S.files.keys()) await delFile(p).catch(() => {});
        S.files.clear();
        const gardees = new Set(base.photosDe(cat));
        for (const p of avant) if (!gardees.has(p)) base.supprimerPhoto(p).catch(() => {}); // photos qui ne servent plus
        toast("C'est en ligne.");
      } catch (e) { toast(base.erreur(e)); }
      status(); route(); break;
    }
    case "export-orders": {
      const rows = [["Commande", "Date", "Statut", "Origine", "Nom", "Téléphone", "Ville", "Adresse", "Réception", "Articles", "Total"]];
      for (const o of S.orders) rows.push([o.code, new Date(o.date).toLocaleDateString("fr-FR"), statusLabel(o.status), CANAUX[o.channel] || o.channel, o.customer.name, o.customer.phone, o.customer.city, o.customer.address, o.reception, o.items.map((i) => `${i.qty} × ${i.name} (${[i.motif, i.size].filter(Boolean).join(", ")})`).join(" ; "), o.total ?? "à confirmer"]);
      const csv = "﻿" + rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/^(?=[=@\t]|[+-](?![\d\s]+$))/, "'").replace(/"/g, '""')}"`).join(";")).join("\r\n");
      download(new Blob([csv], { type: "text/csv;charset=utf-8" }), `commandes-zarkesh-${new Date().toISOString().slice(0, 10)}.csv`); break;
    }
    case "dl-catalogue": download(new Blob([JSON.stringify(cleanCatalogue(), null, 2)], { type: "application/json" }), "catalogue.json"); break;
    case "dl-settings": download(new Blob([JSON.stringify(S.set, null, 2)], { type: "application/json" }), "settings.json"); break;
    case "zip": {
      const files = [
        { name: "data/catalogue.json", data: JSON.stringify(cleanCatalogue(), null, 2) },
        { name: "data/settings.json", data: JSON.stringify(S.set, null, 2) },
        { name: "LISEZ-MOI.txt", data: "Décompressez ce fichier dans le dossier « public » du projet Zarkesh en remplaçant les fichiers existants, puis mettez le site en ligne.\r\n" },
      ];
      for (const [path, blob] of S.files) files.push({ name: path, data: blob });
      download(await makeZip(files), `zarkesh-publication-${new Date().toISOString().slice(0, 10)}.zip`);
      toast("Publication téléchargée."); break;
    }
    case "import-json": {
      const files = await pick(".json,application/json", true);
      for (const f of files) {
        try {
          const j = JSON.parse(await f.text());
          if (j.products && j.categories) S.cat = j; else if (j.shop || j.contact) S.set = j; else throw new Error();
        } catch { toast(`${f.name} n'est pas un fichier Zarkesh.`); }
      }
      save(); route(); toast("Fichiers importés dans le brouillon."); break;
    }
    case "reset":
      if (!confirm("Effacer le brouillon de ce navigateur et repartir de la version en ligne ?")) return;
      localStorage.removeItem(DRAFT_KEYS.catalogue); localStorage.removeItem(DRAFT_KEYS.settings);
      for (const path of S.files.keys()) await delFile(path).catch(() => {});
      S.files.clear(); S.fileUrls.clear();
      S.cat = clone(S.pub.cat); S.set = clone(S.pub.set);
      status(); route(); toast("Brouillon effacé."); break;
  }
});

// retire les marques internes avant publication
function cleanCatalogue() {
  const c = clone(S.cat);
  for (const p of c.products) delete p.isNew;
  return c;
}

// ---------- Connexion du gérant ----------
function viewLogin(main) {
  main.innerHTML = `
    <div class="admin-head"><div><h1>Connexion</h1><p class="help">Réservé au gérant de Zarkesh.</p></div></div>
    <section class="panel" style="max-width:460px">
      <button class="btn btn-secondary" type="button" data-login-google>Continuer avec Google</button>
      <form class="rows" data-login novalidate>
        <div class="field"><label for="l-email">E-mail</label><input class="input" id="l-email" name="email" type="email" autocomplete="username"></div>
        <div class="field"><label for="l-mdp">Mot de passe</label><input class="input" id="l-mdp" name="mdp" type="password" autocomplete="current-password"></div>
        <button class="btn btn-primary" type="submit">Se connecter</button>
        <button class="btn btn-ghost btn-sm" type="button" data-login-oubli>Mot de passe oublié ?</button>
      </form>
      <p class="help" role="alert" data-login-err></p>
    </section>`;
  const form = $("[data-login]"), dire = (t) => { $("[data-login-err]").textContent = t; };
  const tenter = async (f) => { dire(""); try { await f(); await entrer(); } catch (e) { dire(base.erreur(e)); } };
  $("[data-login-google]").addEventListener("click", () => tenter(base.connexionGoogle));
  form.addEventListener("submit", (e) => { e.preventDefault(); tenter(() => base.connexion(form.email.value.trim(), form.mdp.value)); });
  $("[data-login-oubli]").addEventListener("click", async () => {
    if (!form.email.value.trim()) return dire("Indiquez d'abord votre e-mail.");
    try { await base.oubli(form.email.value.trim()); dire("Si ce compte existe, un e-mail vient de partir."); } catch (e) { dire(base.erreur(e)); }
  });
}

// connecté, mais pas encore gérant : comment ouvrir l'accès, une seule fois
function viewAcces(main) {
  const u = base.utilisateur();
  main.innerHTML = `
    <div class="admin-head"><div><h1>Accès à ouvrir</h1><p class="help">Vous êtes connecté avec ${esc(u.email || u.phoneNumber || "ce compte")}, qui n'est pas encore gérant.</p></div><button class="btn btn-secondary" type="button" data-sortir>Changer de compte</button></div>
    <section class="panel"><h2>Si vous êtes le gérant</h2>
      <ol class="steps-list">
        <li>Copiez votre identifiant : <code data-uid>${esc(u.uid)}</code> <button class="btn btn-secondary btn-sm" type="button" data-copier>Copier</button></li>
        <li>Ouvrez <a href="${base.console_}/firestore/databases/-default-/data" target="_blank" rel="noopener">Firestore dans la console Firebase</a>, puis « Commencer une collection » (ou « Start collection »).</li>
        <li>Identifiant de la collection : <code>admins</code>. Identifiant du document : collez votre identifiant. Ajoutez un champ <code>nom</code> avec votre nom, puis enregistrez.</li>
        <li>Revenez ici et touchez « Vérifier ».</li>
      </ol>
      <div><button class="btn btn-primary" type="button" data-verifier>Vérifier</button></div>
      <p class="help">Personne ne peut devenir gérant depuis le site : seul le propriétaire du projet Firebase peut ouvrir cet accès.</p>
    </section>`;
  $("[data-copier]").addEventListener("click", () => navigator.clipboard.writeText(u.uid).then(() => toast("Identifiant copié")));
  $("[data-verifier]").addEventListener("click", () => entrer().catch((e) => toast(base.erreur(e))));
  $("[data-sortir]").addEventListener("click", async () => { await base.deconnexion(); location.reload(); });
}

/** Affiche la connexion, l'accès à ouvrir, ou l'administration */
let ouvert = false;
async function entrer() {
  const main = $("[data-main]");
  if (!base.utilisateur()) return viewLogin(main);
  if (!(await base.estGerant())) return viewAcces(main);
  if (ouvert) return;
  ouvert = true;
  try { await load(); } catch (e) { ouvert = false; throw e; }
  let premier = true;
  await new Promise((pret) => base.suivreCommandes((liste, ajoutees) => {
    S.orders = liste;
    if (premier) { premier = false; return pret(); }
    const neuves = liste.filter((o) => ajoutees.includes(o.code) && o.channel !== "manuel");
    if (neuves.length) toast(`Nouvelle commande de ${neuves[0].customer.name}`);
    const page = $("[data-main]").dataset.page; // redessine seulement les listes, jamais une saisie en cours
    if (page === "commandes" && document.activeElement?.id !== "paste") viewOrders(main); else if (!page || page === "tableau") viewDashboard(main);
  }, (e) => { toast(base.erreur(e)); pret(); }));
  document.body.dataset.gerant = "";
  $("[data-deconnexion]").hidden = false;
  $("[data-deconnexion]").addEventListener("click", async () => { await base.deconnexion(); location.reload(); });
  window.addEventListener("hashchange", route);
  status();
  route();
}

// ---------- Démarrage ----------
try {
  if (!base.disponible) throw new Error("le projet Firebase n'est pas encore relié : js/firebase-config.js");
  await base.demarrer();
  $("[data-status]").textContent = "";
  await entrer();
} catch (err) {
  $("[data-main]").innerHTML = `<div class="admin-head"><h1>Administration</h1></div><div class="alert">${icon("info")}<span>L'administration n'a pas pu s'ouvrir. ${esc(base.erreur(err))} Vérifiez la connexion internet, puis rechargez la page.</span></div>`;
}
