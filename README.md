# Zarkech — site de verre imprimé en couleurs

Boutique en ligne pour les produits en verre imprimé de Zarkech : tables, séparations de douche, portes, tableaux muraux et échiquiers. L'impression numérique rend le verre coloré et opaque.

Sur ordinateur, c'est un site web. Sur téléphone, c'est une **application** (barre d'onglets, installation sur l'écran d'accueil, fonctionnement hors connexion).

Le site est une application **React** (Vite, React Router). La page d'accueil s'ouvre sur une scène 3D en direct : une plaque de verre clair, une tête d'impression jaune la balaie et le motif choisi s'imprime derrière elle.

## Ce que contient le site

| Page | Rôle |
|---|---|
| Accueil (`/`) | Scène 3D : le motif choisi s'imprime sur une plaque de verre ; ruban des motifs, catégories, « voir avant de commander », un motif sur plusieurs pièces, sélection, votre image, showroom, étapes de commande |
| Boutique (`/boutique`) | Filtres par catégorie et par famille de motifs, recherche, tri |
| Fiche produit (`/produit/…`) | **Photos 2D** (vue d'ensemble, vue à plat du motif, détail, mise en situation), **3D à 360°**, **Voir chez moi** (réalité augmentée à taille réelle), **Visite VR** ; choix du motif, de la taille, sur mesure, votre image |
| Votre image (`/personnaliser`) | Le client ajoute sa photo et voit l'aperçu sur la pièce |
| Showroom VR (`/showroom`) | Toutes les pièces à taille réelle dans une salle, visitable avec un casque VR |
| Favoris, Panier | Gardés sur le téléphone du client ; le panier envoie la commande sur WhatsApp, par e-mail ou vers un formulaire en ligne |
| Contact, Impression et entretien, Mentions légales | Remplis à partir des paramètres |
| **Administration** (`/admin/`) | Produits, prix, motifs, catégories, coordonnées, services, suivi des commandes, publication |

## À faire avant la mise en ligne

Tout se fait dans l'administration (`/admin/`) :

1. **Coordonnées** (Paramètres) : numéro WhatsApp, e-mail, adresse et horaires de l'atelier. Sans WhatsApp ni e-mail, le panier ne peut pas envoyer de commande.
2. **Prix** (Produits et prix) : un prix par taille, en DT. Un prix vide affiche « Prix sur demande ».
3. **À vérifier** : les caractéristiques de chaque produit (épaisseurs, verre trempé), les services (retrait gratuit, livraison, pose, sur mesure), le texte « ce qui se passe après l'envoi », les mentions légales.
4. **Photos réelles** (facultatif) : elles s'ajoutent aux rendus 3D sur chaque fiche.

## Tester sur votre ordinateur

```
npm run dev
```

Puis ouvrez http://127.0.0.1:8080. En local, le cache hors connexion est désactivé : vos modifications s'affichent tout de suite, sans recharger la page.

Pour tester sur un téléphone connecté au même Wi-Fi, ouvrez `http://ADRESSE-IP-DU-PC:8080` sur le téléphone. Sous Windows, trouvez l'adresse IPv4 du Wi-Fi avec `ipconfig` (par exemple `192.168.100.128`) ; dans cet exemple, l'adresse du site est `http://192.168.100.128:8080`. Autorisez Node.js sur les réseaux privés si le pare-feu Windows le demande.

Pour essayer la version qui sera publiée (avec le hors connexion) :

```
npm run build
node tools/serve.mjs
```

Puis ouvrez http://127.0.0.1:8080/zarkech/. Ensuite, `node tools/check.mjs` vérifie chaque page en téléphone et en ordinateur (erreurs, débordements, captures dans `.impeccable/review/`).

## L'administration, sans base de données

- Vos modifications forment un **brouillon** gardé dans le navigateur de l'ordinateur où vous les faites.
- **Aperçu du site** : montre le site avec le brouillon, dans ce navigateur seulement.
- **Publier** : télécharge un `.zip` (dossier `data/` + vos photos et motifs). Décompressez-le dans `public/`, en remplaçant les fichiers, puis mettez le site en ligne.
- **Commandes** : elles arrivent sur WhatsApp ou par e-mail. Collez le message reçu dans « Commandes » pour suivre la commande (statut, notes). Elles restent dans ce navigateur : exportez-les en CSV régulièrement.
- La page n'a pas de mot de passe : elle ne modifie rien en ligne par elle-même. Une vraie connexion viendra avec la base de données.

## Générer les fichiers 3D et les images

Chaque produit a un fichier 3D par taille et par motif, utilisé pour la réalité augmentée. Sur Android, l'appli Google (Scene Viewer) a besoin d'un fichier en ligne. Les images 2D sont des rendus de ces modèles.

```
npm run setup        # une seule fois : installe Playwright et Chromium
npm run generate     # tout (environ 5 minutes)
npm run generate -- --product=table-basse-carthage          # un produit
npm run generate -- --product=paroi-walk-in --motif=lagon    # un produit, un motif
npm run generate -- --only=renders --force                   # refaire les images
```

`npm run generate` utilise la carte graphique sous Windows. Sur Mac ou Linux, lancez `node tools/generate.mjs` (sans `--gpu`).

Un produit ou un motif ajouté dans l'administration fonctionne aussitôt : la 3D est fabriquée directement dans le navigateur. Générez ses fichiers pour avoir la réalité augmentée sur Android et des images de rendu.

## Mettre en ligne (GitHub Pages)

1. Créez un dépôt GitHub et envoyez-y ce dossier `Zarkech`.
2. Dans le dépôt : Settings → Pages → Source : **GitHub Actions**.
3. À chaque envoi sur `main`, le fichier `.github/workflows/pages.yml` construit l'application (`npm run build`) et publie le dossier `dist/`.

Le site est prévu pour l'adresse `/zarkech/`. Pour un autre hébergement, à la racine d'un domaine, construisez avec la variable `BASE_PATH` à `/`, puis envoyez le contenu de `dist/` ; l'hébergeur doit renvoyer `404.html` (ou `index.html`) pour les adresses inconnues. Le HTTPS est nécessaire pour la réalité augmentée, l'installation de l'application et le hors connexion. Après une mise à jour importante, changez `VERSION` dans `public/sw.js`.

Les anciennes adresses (`produit.html?p=…`, `boutique.html`…) redirigent vers les nouvelles.

## Réalité augmentée et VR

- **Android** : « Chez moi » ouvre Scene Viewer (appli Google). Il faut Chrome et « Google Play Services for AR ».
- **iPhone** : Quick Look, dans Safari.
- **Image du client** : la réalité augmentée passe par le navigateur (WebXR) ou Quick Look, car Scene Viewer n'accepte que des fichiers en ligne.
- **VR** : avec un casque (Meta Quest, Pico…), le bouton « Entrer en VR » apparaît dans le navigateur du casque. On se déplace en visant le sol. Sur téléphone, on tourne autour de la pièce ou on bouge le téléphone (gyroscope).

## Dossiers

```
Zarkech/
  index.html             entrée de l'application (Vite)
  src/
    main.jsx, App.jsx    démarrage et adresses des pages
    pages/               Accueil, Boutique, Fiche produit, Panier, Favoris, Votre image, Showroom, Contact…
    components/          habillage (en-tête, barre d'onglets, menu, recherche, pied de page), carte produit
    hero/HeroGlass.jsx   scène d'accueil : la plaque de verre qui s'imprime (three.js)
    lib/                 data.js, store.js, order.js, perso.js, viewer3d.js, vr.js, showroom3d.js
    lib/atelier/         motifs, modèles 3D et pièces de vie (partagés avec le générateur)
    styles/              base.css (système visuel), modern.css (couche moderne)
  public/                copié tel quel dans le site publié
    admin/, js/admin/    administration (page statique)
    data/                catalogue.json, settings.json, assets.json (inventaire généré)
    assets/              modèles 3D, images des produits, tirages de l'accueil, vignettes des motifs, icônes
    manifest.webmanifest, sw.js   application installable et hors connexion
  tools/                 serve.mjs, generate.mjs + atelier.html, check.mjs, postbuild.mjs
  DESIGN.md              système visuel (repris du fichier de style fourni)
  PRODUCT.md             faits sur l'activité et décisions
```

## Ajouter une base de données plus tard

Le site est prêt à la recevoir à trois endroits :

- `src/lib/data.js` (et sa copie `public/js/data.js`, utilisée par l'administration) : lecture du catalogue et des paramètres ;
- `src/lib/order.js` (`postOrder`) : enregistrement des commandes ;
- `public/js/admin/admin.js` (`load`, `save`, commandes) : écriture.

Supabase ou Firebase conviennent bien à un site statique comme celui-ci.

## Crédits

Motifs, modèles 3D et pièces de vie : générés par le code du projet. Interface : [React](https://react.dev) et [Vite](https://vite.dev) (MIT). Affichage 3D et réalité augmentée : [model-viewer](https://modelviewer.dev) (Apache 2.0). Scène d'accueil, VR, showroom et générateur : [three.js](https://threejs.org) (MIT). Police : Noto Sans (SIL Open Font License).
