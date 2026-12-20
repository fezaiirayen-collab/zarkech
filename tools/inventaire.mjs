// Inventaire des fichiers générés (public/data/assets.json), lu par le site pour savoir ce qui existe.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public");

export function inventory() {
  const catalogue = JSON.parse(fs.readFileSync(path.join(SITE, "data/catalogue.json"), "utf8"));
  const list = (d) => (fs.existsSync(path.join(SITE, d)) ? fs.readdirSync(path.join(SITE, d)) : []);
  const out = { generated: new Date().toISOString().slice(0, 10), products: {} };
  for (const p of catalogue.products) {
    const entry = { models: list(`assets/models/${p.id}`).filter((f) => f.endsWith(".glb")).map((f) => f.replace(/\.glb$/, "")).sort(), images: {} };
    for (const m of list(`assets/products/${p.id}`)) entry.images[m] = ["studio", "face", "detail", "scene"].filter((s) => fs.existsSync(path.join(SITE, "assets/products", p.id, m, `${s}.webp`)));
    out.products[p.id] = entry;
  }
  out.motifs = list("assets/motifs").filter((f) => f.endsWith(".webp")).map((f) => f.replace(/\.webp$/, "")).sort();
  fs.writeFileSync(path.join(SITE, "data/assets.json"), JSON.stringify(out, null, 1));
  return out;
}
