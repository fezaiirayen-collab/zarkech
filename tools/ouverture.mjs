// Animation d'ouverture : prépare un export Lottie de Jitter (jitter.video) pour le site.
//  - retire le filigrane « jitter.video » (calque de 130 × 36 posé dans le coin) ;
//  - remplace l'image du logo (le fichier 1024 × 1024 fourni) par le symbole vectoriel, sans le petit nom dessous :
//    le nom s'écrit en grand à droite pendant l'animation ; le symbole prend le milieu qu'avait le logo complet ;
//  - écrit public/assets/ouverture.json, lu par src/lib/ouverture.js à l'ouverture de l'application.
// Usage : node tools/ouverture.mjs chemin/vers/Scene.json [--garder-image]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [src] = process.argv.slice(2).filter((a) => !a.startsWith("--")), garder = process.argv.includes("--garder-image");
if (!src) { console.error("Indiquez le fichier exporté par Jitter, par exemple : node tools/ouverture.mjs ~/Downloads/Scene.json"); process.exit(1); }
const anim = JSON.parse(fs.readFileSync(src, "utf8")), avant = fs.statSync(src).size;

// 1. filigrane : un calque de précomposition de 130 × 36 à la racine
const filigrane = anim.layers.filter((l) => l.ty === 0 && l.w === 130 && l.h === 36);
const retires = new Set(filigrane.map((l) => l.ind));
anim.layers = anim.layers.filter((l) => !retires.has(l.ind));
// les calques vides qui ne servaient qu'à placer le filigrane partent avec lui
for (let encore = true; encore; ) {
  encore = false;
  for (const l of anim.layers) {
    if (l.ty !== 3) continue;
    const utile = anim.layers.some((x) => x.parent === l.ind);
    if (!utile && filigrane.some((f) => f.parent === l.ind)) { anim.layers = anim.layers.filter((x) => x !== l); encore = true; }
  }
}
// ressources qui ne servent plus
const utilisees = new Set(), suivre = (layers) => { for (const l of layers) if (l.refId && !utilisees.has(l.refId)) { utilisees.add(l.refId); const a = anim.assets.find((x) => x.id === l.refId); if (a?.layers) suivre(a.layers); } };
suivre(anim.layers);
anim.assets = anim.assets.filter((a) => utilisees.has(a.id));

// 2. logo : l'image 1024 × 1024 devient le symbole vectoriel seul
if (!garder) {
  const { SYMBOLE, NAME } = await import(pathToFileURL(path.join(ROOT, "src/components/logo-paths.js")).href);
  // dans le fichier fourni, le logo complet va de y = 100,2 (haut du symbole) à 833,13 + la hauteur du nom ;
  // le symbole seul est centré sur ce même milieu : il reste aligné sur les grandes lettres
  const milieu = (100.2 + 833.13 + NAME.h / 10) / 2, y = +(milieu - SYMBOLE.h / 2).toFixed(2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><path fill="#000" transform="translate(167.9 ${y})" d="${SYMBOLE.d}"/></svg>`;
  for (const a of anim.assets) if (a.p && a.w === 1024 && a.h === 1024) { a.p = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`; a.e = 1; a.u = ""; }
}
delete anim.meta;
const out = path.join(ROOT, "public/assets/ouverture.json");
fs.writeFileSync(out, JSON.stringify(anim));
console.log(`filigrane retiré : ${filigrane.length ? "oui" : "non trouvé"} · ${Math.round(avant / 1024)} Ko → ${Math.round(fs.statSync(out).size / 1024)} Ko · ${((anim.op - anim.ip) / anim.fr).toFixed(1)} s · ${path.relative(ROOT, out)}`);
