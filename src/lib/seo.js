// Titre, description, image de partage et données structurées de chaque adresse.
// Sans dépendance au navigateur : utilisé par l'application et par tools/postbuild.mjs (pages pré-écrites pour Google et les partages).

// pièce : nom, description, puis la fin du titre quand le verre n'est pas imprimé
export const ROOMS = {
  salon: ["Salon", "Un salon avec table basse et triptyque en verre imprimé : choisissez un duo de motifs et voyez le résultat."],
  "salon-mediterraneen": ["Salon méditerranéen", "Un salon clair avec la table basse Zelie, toute en verre trempé transparent : marron ambré ou motif léopard.", "et table en verre transparent"],
  "salle-a-manger": ["Salle à manger", "Une salle à manger avec la table Hammamet en verre imprimé, pour six personnes."],
  "salle-de-bain": ["Salle de bain", "Une douche ouverte avec paroi walk-in en verre imprimé, colorée et opaque."],
  entree: ["Entrée", "Une entrée avec porte battante en verre imprimé, motif Sidi Bou Saïd."],
  chambre: ["Chambre", "Une chambre avec porte coulissante en verre imprimé sur rail apparent."],
  bureau: ["Bureau", "Un bureau avec tableau mural en verre imprimé, format portrait."],
  "coin-jeu": ["Coin jeu", "Un coin jeu avec échiquier en verre imprimé et ses 32 pièces en verre."],
};

const PAGES = {
  "/": ["Zarkesh · Tables, douches, portes et tableaux en verre imprimé", "Zarkesh imprime le verre en couleurs : tables, parois de douche, portes, tableaux et échiquiers. Choisissez un motif, voyez le produit en 3D et chez vous, puis commandez."],
  "/boutique": ["Produits en verre imprimé", "Tables, séparations de douche, portes, tableaux muraux et échiquiers en verre imprimé. Filtrez par rayon et par motif."],
  "/pieces": ["Pièces aménagées", "Salon, salle de bain, entrée, chambre, bureau : voyez le verre imprimé dans des pièces aménagées et changez le motif."],
  "/motifs": ["Tous les motifs d'impression", "Marbres, zellige, Sidi Bou Saïd, margoum, jasmin, lagon, Sahara, couleurs unies : tous les motifs que nous imprimons sur verre."],
  "/personnaliser": ["Votre image sur verre", "Ajoutez votre photo, votre logo ou votre dessin et voyez-le imprimé sur une table, une porte ou un tableau en verre."],
  "/showroom": ["Showroom en VR", "Visitez le showroom Zarkesh en 3D, sur écran ou avec un casque VR : tous les produits à taille réelle."],
  "/conseils": ["Bien mesurer avant de commander", "Comment mesurer une douche, une porte ou un mur avant de commander un verre sur mesure."],
  "/savoir-faire": ["Impression sur verre et entretien", "Comment le motif est imprimé sur le verre, comment l'entretenir, comment se passent la commande, le retrait et la livraison."],
  "/contact": ["Contact", "Une question sur un motif, une mesure ou un produit sur mesure ? Écrivez à Zarkesh."],
  "/favoris": ["Favoris", "Vos produits préférés, gardés sur cet appareil.", true],
  "/panier": ["Panier", "Votre sélection et l'envoi de la commande.", true],
  "/compte": ["Mon compte", "Connectez-vous ou créez votre compte : vos coordonnées remplissent vos commandes.", true],
  "/mentions-legales": ["Mentions légales", "Éditeur, hébergement, données personnelles et crédits du site Zarkesh."],
  "/conditions-de-vente": ["Conditions de vente", "Paiement, délais, retrait, livraison et retours pour les commandes Zarkesh."],
};

const clean = (p) => { const x = p.replace(/\/+$/, ""); return x === "" ? "/" : x; };

/** @returns {{ title, description, image, noindex, jsonld }} image : chemin du fichier dans le site */
export function metaFor(pathname, { catalogue, settings }) {
  const path = clean(pathname), shop = settings.shop?.name || "Zarkesh", share = "assets/partage.jpg";
  const wrap = (t) => `${t} · ${shop}`;
  const [, kind, id] = path.split("/");
  if (kind === "produit" && id) {
    const p = catalogue.products.find((x) => x.id === decodeURIComponent(id) && x.visible !== false);
    if (p) {
      const c = catalogue.categories.find((x) => x.id === p.category), prices = p.sizes.map((s) => s.price).filter((v) => typeof v === "number" && v > 0);
      const teinte = p.model.type === "table-verre"; // verre transparent : rien d'imprimé sur toute sa surface
      const motifs = p.motifs.map((m) => catalogue.motifs.find((x) => x.id === m)).filter(Boolean), names = motifs.map((m) => m.name);
      const choix = motifs.length === 1 && motifs[0].unique ? `${p.sizes.map((s) => s.label).join(", ")}.` : `${p.sizes.length > 1 ? `${p.sizes.length} tailles` : p.sizes[0].label}, ${teinte ? "finitions" : "motifs"} ${names.slice(0, 4).join(", ")}${names.length > 4 ? "…" : "."}`;
      return {
        title: wrap(p.name), image: `assets/products/${p.id}/${p.defaultMotif}/scene-800.webp`, type: "product",
        description: `${p.name}${teinte ? "" : " en verre imprimé"} : ${p.short.charAt(0).toLowerCase()}${p.short.slice(1)}. ${choix}`,
        jsonld: [{
          "@type": "Product", name: p.name, description: p.description, sku: p.id, category: c?.name, brand: { "@type": "Brand", name: shop }, image: [`assets/products/${p.id}/${p.defaultMotif}/studio.webp`, `assets/products/${p.id}/${p.defaultMotif}/scene.webp`],
          ...(prices.length ? { offers: { "@type": "AggregateOffer", priceCurrency: "TND", lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length } } : {}),
        }, { "@type": "BreadcrumbList", itemListElement: [["Accueil", "/"], ["Produits", "/boutique"], [p.name, path]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) }],
      };
    }
  }
  if (kind === "pieces" && id && ROOMS[id]) return { title: wrap(`${ROOMS[id][0]} ${ROOMS[id][2] || "en verre imprimé"}`), description: ROOMS[id][1], image: share };
  const page = PAGES[path];
  if (!page) return { title: wrap("Page introuvable"), description: PAGES["/"][1], image: share, noindex: true };
  const c = settings.contact || {};
  return {
    title: path === "/" ? page[0] : wrap(page[0]), description: page[1], noindex: !!page[2], image: share,
    jsonld: path === "/" ? [
      { "@type": "Organization", name: shop, url: "/", logo: "assets/icons/zarkesh-512.png", ...(c.phone || c.whatsapp ? { telephone: c.phone || c.whatsapp } : {}), ...(c.email ? { email: c.email } : {}), ...(settings.shop?.address ? { address: { "@type": "PostalAddress", streetAddress: settings.shop.address, addressLocality: settings.shop.city || undefined, addressCountry: "TN" } } : {}), sameAs: [c.instagram, c.facebook].filter(Boolean) },
      { "@type": "WebSite", name: shop, url: "/", inLanguage: "fr", potentialAction: { "@type": "SearchAction", target: "/boutique?q={recherche}", "query-input": "required name=recherche" } },
    ] : undefined,
  };
}

/** Toutes les adresses à pré-écrire et à déclarer dans le plan du site */
export function routes({ catalogue, settings }) {
  return [...Object.keys(PAGES).filter((p) => (p !== "/conditions-de-vente" || settings?.legal?.terms) && (p !== "/personnaliser" || settings?.services?.customImage?.enabled)), ...Object.keys(ROOMS).map((r) => `/pieces/${r}`), ...catalogue.products.filter((p) => p.visible !== false).map((p) => `/produit/${p.id}`)];
}
