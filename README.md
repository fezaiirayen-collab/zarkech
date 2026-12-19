# Zarkech — site de verre imprimé en couleurs

Boutique en ligne pour les produits en verre imprimé de Zarkech : tables, séparations de douche, portes, tableaux muraux et échiquiers. L'impression numérique rend le verre coloré et opaque.

Sur ordinateur, c'est un site web. Sur téléphone, c'est une **application** (barre d'onglets, installation sur l'écran d'accueil, fonctionnement hors connexion).

## Ce que contient le site

| Page | Rôle |
|---|---|
| Accueil (`index.html`) | Motifs à essayer directement sur une table, catégories, sélection, votre image, showroom, étapes de commande |
| Boutique (`boutique.html`) | Filtres par catégorie et par famille de motifs, recherche, tri |
| Fiche produit (`produit.html?p=…`) | **Photos 2D** (vue d'ensemble, vue à plat du motif, détail, mise en situation), **3D à 360°**, **Voir chez moi** (réalité augmentée à taille réelle), **Visite VR** ; choix du motif, de la taille, sur mesure, votre image |
| Votre image (`personnaliser.html`) | Le client ajoute sa photo et voit l'aperçu sur la pièce |
| Showroom VR (`showroom.html`) | Toutes les pièces à taille réelle dans une salle, visitable avec un casque VR |
| Favoris, Panier | Gardés sur le téléphone du client ; le panier envoie la commande sur WhatsApp, par e-mail ou vers un formulaire en ligne |
| Contact, Impression et entretien, Mentions légales | Remplis à partir des paramètres |
| **Administration** (`admin/`) | Produits, prix, motifs, catégories, coordonnées, services, suivi des commandes, publication |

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

Puis ouvrez http://127.0.0.1:8080. En local, le cache hors connexion est désactivé : vos modifications s'affichent tout de suite.

Pour tester sur un téléphone connecté au même Wi-Fi, ouvrez `http://ADRESSE-IP-DU-PC:8080` sur le téléphone. Sous Windows, trouvez l'adresse IPv4 du Wi-Fi avec `ipconfig` (par exemple `192.168.100.128`) ; dans cet exemple, l'adresse du site est `http://192.168.100.128:8080`. Autorisez Node.js sur les réseaux privés si le pare-feu Windows le demande.

## L'administration, sans base de données

- Vos modifications forment un **brouillon** gardé dans le navigateur de l'ordinateur où vous les faites.
- **Aperçu du site** : montre le site avec le brouillon, dans ce navigateur seulement.
- **Publier** : télécharge un `.zip` (dossier `data/` + vos photos et motifs). Décompressez-le dans `site/`, en remplaçant les fichiers, puis mettez le site en ligne.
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
3. À chaque envoi sur `main`, le fichier `.github/workflows/pages.yml` publie le dossier `site/`.

Tout autre hébergement convient : envoyez le contenu de `site/`. Le HTTPS est nécessaire pour la réalité augmentée, l'installation de l'application et le hors connexion. Après une mise à jour importante, changez `VERSION` dans `site/sw.js`.

## Réalité augmentée et VR

- **Android** : « Chez moi » ouvre Scene Viewer (appli Google). Il faut Chrome et « Google Play Services for AR ».
- **iPhone** : Quick Look, dans Safari.
- **Image du client** : la réalité augmentée passe par le navigateur (WebXR) ou Quick Look, car Scene Viewer n'accepte que des fichiers en ligne.
- **VR** : avec un casque (Meta Quest, Pico…), le bouton « Entrer en VR » apparaît dans le navigateur du casque. On se déplace en visant le sol. Sur téléphone, on tourne autour de la pièce ou on bouge le téléphone (gyroscope).

## Dossiers

```
Zarkech/
  site/                  le site publié
    index.html … admin/  pages
    css/                 main.css (système visuel), admin.css
    js/                  app.js (habillage), data.js, store.js, order.js, pages/, admin/
    js/atelier/          motifs, modèles 3D et pièces de vie (partagés avec le générateur)
    data/                catalogue.json, settings.json, assets.json (inventaire généré)
    assets/              modèles 3D, images des produits, vignettes des motifs, icônes
    manifest.webmanifest, sw.js   application installable et hors connexion
  tools/                 serve.mjs, generate.mjs + atelier.html, check.mjs
  DESIGN.md              système visuel (repris du fichier de style fourni)
  PRODUCT.md             faits sur l'activité et décisions
```

## Ajouter une base de données plus tard

Le site est prêt à la recevoir à trois endroits :

- `site/js/data.js` : lecture du catalogue et des paramètres ;
- `site/js/order.js` (`postOrder`) : enregistrement des commandes ;
- `site/js/admin/admin.js` (`load`, `save`, commandes) : écriture.

Supabase ou Firebase conviennent bien à un site statique comme celui-ci.

## Crédits

Motifs, modèles 3D et pièces de vie : générés par le code du projet. Affichage 3D et réalité augmentée : [model-viewer](https://modelviewer.dev) (Apache 2.0). VR, showroom et générateur : [three.js](https://threejs.org) (MIT). Police : Noto Sans (SIL Open Font License).
