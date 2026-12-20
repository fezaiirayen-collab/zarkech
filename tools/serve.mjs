// Petit serveur de fichiers statiques pour tester le site en local.
// Usage : node tools/serve.mjs [dossier=dist] [port=8080] [base=/zarkech/]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".glb": "model/gltf-binary",
  ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
};

// base : préfixe d'adresse retiré avant de chercher le fichier (ex. /zarkech/ comme sur GitHub Pages)
export function serve(root, port, host = "127.0.0.1", base = "/") {
  root = path.resolve(root);
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (base !== "/") { if (!p.startsWith(base)) { res.writeHead(302, { Location: base }); return res.end(); } p = "/" + p.slice(base.length); }
      let file = path.join(root, p);
      if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
      // comme GitHub Pages : /boutique sert boutique.html, un dossier sert son index.html
      if (!path.extname(file) && fs.existsSync(`${file}.html`)) file += ".html";
      else if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
      fs.readFile(file, (err, data) => {
        if (err) {
          const notFound = path.join(root, "404.html");
          res.writeHead(404, { "Content-Type": TYPES[".html"] });
          return res.end(fs.existsSync(notFound) ? fs.readFileSync(notFound) : "404");
        }
        res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
        res.end(data);
      });
    });
    server.listen(port, host, () => resolve(server));
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = process.argv[2] || "dist";
  const base = process.argv[4] || "/zarkech/";
  const port = Number(process.argv[3]) || 8080;
  serve(root, port, "0.0.0.0", base).then(() => console.log(`Zarkech : http://127.0.0.1:${port}${base} (réseau local activé, dossier ${root})`));
}
