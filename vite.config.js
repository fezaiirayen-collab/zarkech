import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En ligne (GitHub Pages), le site vit dans /zarkech/. Autre hébergement : BASE_PATH=/ npm run build
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === "build" ? process.env.BASE_PATH || "/zarkech/" : "/",
  build: { outDir: "dist", assetsDir: "app", target: "es2022", chunkSizeWarningLimit: 1600 },
  server: { host: true, port: 8080 }, // accessible depuis un téléphone sur le même Wi-Fi
  preview: { host: true, port: 8080 },
}));
