// Après « vite build » : GitHub Pages sert 404.html pour toute adresse inconnue.
// Une copie de index.html permet d'ouvrir directement /zarkech/produit/… ou /zarkech/panier.
import fs from "node:fs";
fs.copyFileSync("dist/index.html", "dist/404.html");
console.log("dist/404.html créé (navigation directe vers chaque page)");
