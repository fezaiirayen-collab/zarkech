// Après « vite build » : une page HTML par adresse (titre, description, image de partage, données structurées),
// plan du site et page 404. Les liens directs répondent ainsi normalement, et WhatsApp, Facebook et Google
// lisent le bon titre et la bonne image sans exécuter l'application.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { metaFor, routes } from "../src/lib/seo.js";
import { photo, photosDe, versionPubliee } from "../src/lib/base.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), DIST = path.join(ROOT, "dist");
const lire = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
if (lire("src/lib/firebase-config.js") !== lire("public/js/firebase-config.js")) throw new Error("src/lib/firebase-config.js et public/js/firebase-config.js doivent être identiques : copiez le premier sur le second.");

// À la mise en ligne (GitHub Actions), les fichiers de secours et les pages pré-écrites reprennent ce que le gérant a publié dans la base.
if (process.env.GITHUB_ACTIONS || process.argv.includes("--base")) {
  for (const nom of ["catalogue", "settings"]) {
    try {
      const v = await versionPubliee(nom, 15000);
      if (!v) { console.log(`${nom} : rien de publié dans la base, fichier du projet gardé`); continue; }
      fs.writeFileSync(path.join(DIST, "data", `${nom}.json`), JSON.stringify(v));
      if (nom === "catalogue") for (const p of photosDe(v)) { const f = await photo(p); if (f) { fs.mkdirSync(path.dirname(path.join(DIST, p)), { recursive: true }); fs.writeFileSync(path.join(DIST, p), f.octets); } }
      console.log(`${nom} : version publiée dans la base`);
    } catch (e) { console.warn(`${nom} : base injoignable (${e.message}), fichier du projet gardé`); }
  }
}

const json = (f) => JSON.parse(fs.readFileSync(path.join(DIST, "data", f), "utf8"));
const catalogue = json("catalogue.json"), settings = json("settings.json");
const shell = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
const base = /src="(\/[^"]*?)app\/index-/.exec(shell)?.[1] || "/";
const site = (process.env.SITE_URL || settings.shop?.url || "").replace(/\/+$/, ""); // adresse publique complète, sans / final
const abs = (p) => (/^https?:/.test(p) ? p : `${site || base.replace(/\/$/, "")}/${String(p).replace(/^\//, "")}`.replace(/\/$/, (m, i) => (i < 9 ? m : "")));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// adresses relatives → adresses complètes dans les données structurées
const complete = (o, k) => (Array.isArray(o) ? o.map((v) => complete(v, k)) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([a, v]) => [a, complete(v, a)])) : typeof o === "string" && ["url", "logo", "image", "item", "target"].includes(k) && !/^https?:/.test(o) ? abs(o) : o);

function page(route) {
  const m = metaFor(route, { catalogue, settings }), links = routes({ catalogue, settings }).filter((r) => r.split("/").length < 3);
  const preload = [];
  if (route === "/") preload.push(`<link rel="preload" as="image" fetchpriority="high" imagesrcset="${base}assets/une/zellige--lagon-800.webp 800w, ${base}assets/une/zellige--lagon-1200.webp 1200w, ${base}assets/une/zellige--lagon.webp 1315w" imagesizes="(min-width: 960px) 58vw, 92vw">`);
  if (route.startsWith("/produit/")) { const p = catalogue.products.find((x) => route.endsWith(`/${x.id}`)); if (p) preload.push(`<link rel="preload" as="image" fetchpriority="high" imagesrcset="${base}assets/products/${p.id}/${p.defaultMotif}/scene-800.webp 800w, ${base}assets/products/${p.id}/${p.defaultMotif}/scene.webp 1600w" imagesizes="(min-width: 960px) 60vw, 75vw">`); }
  for (const f of ["catalogue", "settings", "assets"]) preload.push(`<link rel="preload" as="fetch" crossorigin href="${base}data/${f}.json">`);
  const head = [
    `<title>${esc(m.title)}</title>`, `<meta name="description" content="${esc(m.description)}">`, m.noindex ? '<meta name="robots" content="noindex">' : "",
    `<link rel="canonical" href="${abs(route)}">`, `<meta property="og:type" content="${m.type || "website"}">`, `<meta property="og:site_name" content="${esc(settings.shop?.name || "Zarkesh")}">`, '<meta property="og:locale" content="fr_FR">',
    `<meta property="og:title" content="${esc(m.title)}">`, `<meta property="og:description" content="${esc(m.description)}">`, `<meta property="og:image" content="${abs(m.image)}">`, `<meta property="og:url" content="${abs(route)}">`, '<meta name="twitter:card" content="summary_large_image">',
    ...preload, m.jsonld ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": complete(m.jsonld) }).replace(/</g, "\\u003c")}</script>` : "",
  ].filter(Boolean).join("\n    ");
  return shell.replace(/<title>[\s\S]*?<\/title>\s*/, "").replace(/<meta name="description"[^>]*>\s*/, "").replace("</head>", `    ${head}\n  </head>`)
    .replace("</body>", `<noscript><h1>${esc(m.title)}</h1><p>${esc(m.description)}</p><p>Activez JavaScript pour choisir un motif, voir les pièces en 3D et commander.</p><ul>${links.map((r) => `<li><a href="${base}${r.slice(1)}">${esc(metaFor(r, { catalogue, settings }).title)}</a></li>`).join("")}</ul></noscript></body>`);
}

const all = routes({ catalogue, settings });
for (const r of all) {
  const file = path.join(DIST, r === "/" ? "index.html" : `${r.slice(1)}.html`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, page(r));
}
fs.writeFileSync(path.join(DIST, "404.html"), page("/404"));
const listed = all.filter((r) => !metaFor(r, { catalogue, settings }).noindex);
if (site) {
  const day = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(path.join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map((r) => `  <url><loc>${abs(r)}${r === "/" ? "/" : ""}</loc><lastmod>${day}</lastmod></url>`).join("\n")}\n</urlset>\n`);
  fs.writeFileSync(path.join(DIST, "robots.txt"), `User-agent: *\nDisallow: ${base}admin/\n\nSitemap: ${site}/sitemap.xml\n`);
}
console.log(`${all.length} pages pré-écrites, 404.html${site ? ", sitemap.xml, robots.txt" : " (adresse du site non renseignée : pas de plan du site)"}`);
