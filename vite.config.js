import { defineConfig, parseAst } from "vite";
import react from "@vitejs/plugin-react";
import { typo } from "./src/lib/typo.js";

/** Applique la typographie française aux textes écrits dans le code (chaînes, gabarits et texte JSX) */
function typographie() {
  return {
    name: "typographie-francaise",
    enforce: "pre",
    transform(code, id) {
      const file = id.split("?")[0].replace(/\\/g, "/");
      if (!/\/src\/(pages|components|hero|lib)\/[^/]+\.jsx?$/.test(file) || /\/(order|typo)\.js$/.test(file)) return null; // order.js : message relu par l'administration
      const edits = [];
      const walk = (n) => {
        if (!n || typeof n !== "object") return;
        if (Array.isArray(n)) return n.forEach(walk);
        if (n.type === "JSXText" || n.type === "TemplateElement" || (n.type === "Literal" && typeof n.value === "string")) {
          const was = code.slice(n.start, n.end), now = typo(was);
          if (now !== was) edits.push([n.start, now]);
          return;
        }
        for (const k in n) walk(n[k]);
      };
      walk(parseAst(code, { lang: "jsx" }).body);
      if (!edits.length) return null;
      let out = "", at = 0;
      for (const [start, text] of edits.sort((a, b) => a[0] - b[0])) { out += code.slice(at, start) + text; at = start + text.length; }
      return { code: out + code.slice(at), map: null }; // positions inchangées
    },
  };
}

// En ligne (GitHub Pages), le site vit dans /zarkech/. Autre hébergement : BASE_PATH=/ npm run build
export default defineConfig(({ command }) => ({
  plugins: [typographie(), react()],
  base: command === "build" ? process.env.BASE_PATH || "/zarkech/" : "/",
  build: { outDir: "dist", assetsDir: "app", target: "es2022", chunkSizeWarningLimit: 1600 },
  server: { host: true, port: 8080 }, // accessible depuis un téléphone sur le même Wi-Fi
  preview: { host: true, port: 8080 },
}));
