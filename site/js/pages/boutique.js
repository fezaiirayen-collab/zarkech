// Boutique : catégories, familles de motifs, recherche et tri. L'état vit dans l'adresse (partageable).
import { ready } from "../app.js";
import { $, $$, esc, norm } from "../ui.js";
import { url, products, categories, category, motif, sceneImage, minPrice, data } from "../data.js";
import { productCard, bindCards } from "../cards.js";

await ready;

const q = new URLSearchParams(location.search);
const st = { cat: q.get("cat") || "", fam: q.get("famille") || "", q: q.get("q") || "", sort: q.get("tri") || "" };
const motifs = data().catalogue.motifs;
const families = [...new Set(motifs.filter((m) => !m.id.startsWith("echecs-")).map((m) => m.family))];

$("[data-q]").value = st.q;
$("[data-sort]").value = st.sort;
if (!products().some((p) => minPrice(p) != null)) $$("[data-price-sort]").forEach((o) => o.remove());

function chips() {
  $("[data-cats]").innerHTML = [["", "Tout"], ...categories().map((c) => [c.id, c.short || c.name])]
    .map(([id, label]) => `<button type="button" class="chip" data-cat="${id}" aria-pressed="${st.cat === id}">${esc(label)}</button>`).join("");
  $("[data-families]").innerHTML = [["", "Tous les motifs"], ...families.map((f) => [f, f])]
    .map(([id, label]) => `<button type="button" class="chip" data-fam="${esc(id)}" aria-pressed="${st.fam === id}">${esc(label)}</button>`).join("");
}

function syncUrl() {
  const p = new URLSearchParams();
  if (st.cat) p.set("cat", st.cat);
  if (st.fam) p.set("famille", st.fam);
  if (st.q) p.set("q", st.q);
  if (st.sort) p.set("tri", st.sort);
  history.replaceState(null, "", `${location.pathname}${p.toString() ? `?${p}` : ""}`);
}

function render() {
  const c = category(st.cat);
  $("[data-heading]").textContent = c ? c.name : st.fam ? `Motifs ${st.fam.toLowerCase()}` : "Boutique";
  document.title = `${c ? c.name : "Boutique"} · Zarkech`;
  $("[data-desc]").textContent = c ? c.description : "Toutes nos pièces en verre imprimé en couleurs.";
  const banner = $("[data-banner]");
  if (c) {
    const lead = products().find((p) => p.category === c.id && p.featured) || products().find((p) => p.category === c.id);
    const s = lead && sceneImage(lead, lead.defaultMotif);
    banner.innerHTML = s ? `<div class="media-card"><img src="${s.small || s.src}" srcset="${s.srcset}" sizes="(min-width: 960px) 64vw, 100vw" alt="${esc(lead.name)} en situation" width="1600" height="1000"><span class="render-note">Rendu 3D</span></div>` : "";
    banner.hidden = !s;
  } else banner.hidden = true;

  const words = norm(st.q).split(/\s+/).filter((w) => w.length > 1);
  const famMotifs = st.fam ? motifs.filter((m) => m.family === st.fam).map((m) => m.id) : null;
  let list = products().filter((p) => !st.cat || p.category === st.cat);
  if (famMotifs) list = list.filter((p) => p.motifs.some((m) => famMotifs.includes(m)));
  const pickMotif = (p) => {
    if (words.length) {
      const hit = p.motifs.find((m) => words.some((w) => norm(motif(m)?.name).includes(w)));
      if (hit) return hit;
    }
    if (famMotifs) return p.motifs.find((m) => famMotifs.includes(m));
    return p.defaultMotif;
  };
  if (words.length) {
    list = list.filter((p) => {
      const hay = norm([p.name, p.short, p.description, category(p.category)?.name, ...p.motifs.map((m) => motif(m)?.name)].join(" "));
      return words.every((w) => hay.includes(w));
    });
  }
  if (st.sort === "nom") list.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  else if (st.sort === "prix" || st.sort === "prix-desc") {
    const dir = st.sort === "prix" ? 1 : -1;
    list.sort((a, b) => ((minPrice(a) ?? Infinity) - (minPrice(b) ?? Infinity)) * dir);
  } else list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

  $("[data-count]").textContent = `${list.length} pièce${list.length > 1 ? "s" : ""}`;
  $("[data-grid]").innerHTML = list.map((p, i) => productCard(p, { motif: pickMotif(p), eager: i < 4 })).join("");
  $("[data-empty]").hidden = list.length > 0;
  chips();
}

document.addEventListener("click", (e) => {
  const cat = e.target.closest("[data-cat]");
  if (cat) { st.cat = cat.dataset.cat; syncUrl(); render(); }
  const fam = e.target.closest("[data-fam]");
  if (fam) { st.fam = fam.dataset.fam; syncUrl(); render(); }
});
let timer;
$("[data-q]").addEventListener("input", (e) => { clearTimeout(timer); timer = setTimeout(() => { st.q = e.target.value.trim(); syncUrl(); render(); }, 160); });
$("[data-sort]").addEventListener("change", (e) => { st.sort = e.target.value; syncUrl(); render(); });

bindCards($("[data-grid]"));
render();
void url;
