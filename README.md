# Zarkesh — site de verre imprimé en couleurs

Boutique en ligne pour les produits en verre imprimé de Zarkesh : tables, séparations de douche, portes, tableaux muraux et échiquiers. L'impression numérique rend le verre coloré et opaque. Une exception : la table basse « Zelie », en verre teinté qui laisse passer la lumière.

Sur ordinateur, c'est un site web. Sur téléphone, c'est une **application** (onglets, installation sur l'écran d'accueil, fonctionnement hors connexion). Le site est une application **React** (Vite, React Router) publiée en fichiers statiques.

## Ce que contient le site

| Page | Rôle |
|---|---|
| Accueil (`/`) | Une photo de salon (fournie par Zarkesh) où toucher un duo de motifs réimprime la table et le triptyque, quatre raccourcis, les rayons, quelques produits, trois pièces, étapes de commande |
| Produits (`/boutique`) | Une rangée de rayons, un bouton pour filtrer par motif et trier, recherche |
| Fiche produit (`/produit/…`) | Photos (en plein écran, avec zoom), **3D à 360°**, **Chez moi** (réalité augmentée à taille réelle), **visite VR** ; motif, taille, sur mesure ; le même motif sur d'autres produits |
| Pièces (`/pieces`) | Salon, salle à manger, salle de bain, entrée, chambre, bureau, coin jeu : changer le motif, toucher un repère pour voir le produit |
| Motifs (`/motifs`) | Tous les motifs en grille, une famille à la fois si on le souhaite |
| Votre image (`/personnaliser`) | Retirée du site le 22 décembre 2026 : le service « Votre image » est coupé dans les réglages (interrupteur dans l'administration), l'adresse mène à la boutique. Le code reste en place pour la remettre un jour |
| Showroom VR (`/showroom`) | Tous les produits à taille réelle dans une salle, visitable avec un casque VR |
| Conseils (`/conseils`) | Mesurer une douche, une porte, un mur, avec schémas |
| Favoris, Panier | Gardés sur l'appareil du client ; le panier envoie la commande sur WhatsApp, par e-mail ou vers un formulaire en ligne |
| Mon compte (`/compte`) | Se connecter ou créer un compte. Pas de base de données pour le moment : le compte est gardé sur l'appareil, et la page le dit. Le mot de passe n'est jamais enregistré, seulement son empreinte (PBKDF2). Coordonnées qui remplissent la commande, commandes envoyées, favoris et panier. Tout passe par `src/lib/compte.js` : c'est le seul fichier à changer pour de vrais comptes en ligne |
| Contact, Impression et entretien, Mentions légales, Conditions de vente | Remplis à partir des paramètres |
| **Administration** (`/admin/`) | Produits, prix, motifs, catégories, coordonnées, services, conditions de vente, suivi des commandes, publication |

## À faire avant la mise en ligne

Tout se fait dans l'administration (`/admin/`) :

1. **Coordonnées** (Paramètres) : numéro WhatsApp, e-mail, adresse et horaires de l'atelier. Sans WhatsApp ni e-mail, le panier ne peut pas envoyer de commande.
2. **Prix** (Produits et prix) : un prix par taille, en DT. Un prix vide affiche « Prix sur demande ».
3. **À vérifier** : les caractéristiques de chaque produit (épaisseurs, verre trempé), les services (retrait gratuit, livraison, pose, sur mesure), le texte « ce qui se passe après l'envoi », les mentions légales.
4. **Conditions de vente** (Paramètres) : paiement, délais, retrait, livraison, retours. La page apparaît quand le texte est rempli.
5. **Adresse du site** (Paramètres) : à changer si vous prenez un nom de domaine ; elle sert à Google et aux partages.
6. **Photos réelles** (facultatif) : elles passent devant les rendus 3D sur chaque fiche.

## Tester sur votre ordinateur

```
npm run dev
```

Puis ouvrez http://127.0.0.1:8080. En local, le cache hors connexion est désactivé : vos modifications s'affichent tout de suite, sans recharger la page.

Pour tester sur un téléphone connecté au même Wi-Fi, ouvrez `http://ADRESSE-IP-DU-PC:8080` sur le téléphone. Sous Windows, trouvez l'adresse IPv4 du Wi-Fi avec `ipconfig` (par exemple `192.168.1.20`) ; dans cet exemple, l'adresse du site est `http://192.168.1.20:8080`. Autorisez Node.js sur les réseaux privés si le pare-feu Windows le demande.

Pour essayer la version qui sera publiée (avec le hors connexion) :

```
npm run build
node tools/serve.mjs
```

Puis ouvrez http://127.0.0.1:8080/zarkech/. Deux vérifications automatiques, après `npm run build` :

```
node tools/check.mjs       # chaque page, téléphone et ordinateur : erreurs, débordements, images cassées
node tools/parcours.mjs    # acheter, chercher, filtrer, 3D, VR, compte client, aucune trace de « Votre image », administration, hors connexion
```

Les captures sont dans `.impeccable/review/`.

## L'administration, sans base de données

- Vos modifications forment un **brouillon** gardé dans le navigateur de l'ordinateur où vous les faites.
- **Aperçu du site** : montre le site avec le brouillon, dans ce navigateur seulement.
- **Publier** : télécharge un `.zip` (dossier `data/` + vos photos et motifs). Décompressez-le dans `public/`, en remplaçant les fichiers, puis mettez le site en ligne.
- **Commandes** : elles arrivent sur WhatsApp ou par e-mail. Collez le message reçu dans « Commandes » pour suivre la commande (statut, notes). Elles restent dans ce navigateur : exportez-les en CSV régulièrement.
- La page n'a pas de mot de passe : elle ne modifie rien en ligne par elle-même. Une vraie connexion viendra avec la base de données.

## Fichiers 3D et photos

Chaque produit a un fichier 3D par taille et par motif, utilisé pour la réalité augmentée. Sur Android, l'appli Google (Scene Viewer) a besoin d'un fichier en ligne.

```
npm run setup                                                 # une seule fois : installe Playwright et Chromium
npm run generate                                              # vignettes, tirages et modèles 3D manquants
npm run generate -- --product=table-basse-carthage --force    # refaire un produit
```

Les **photos** sont calculées par un studio photo virtuel (`tools/photo/`) : lumière réaliste dans des pièces aménagées, puis chaque motif est imprimé sur la même prise de vue.

```
npm run photos                                                # toute la série, 30 à 40 minutes
npm run photos -- --only=scenes,studio --product=triptyque    # un produit
npm run photos -- --only=scenes,studio --motif=zellige        # un motif, sur tous les produits
npm run identite                                              # icônes et image de partage, d'après le logo
node tools/ouverture.mjs ~/Downloads/Scene.json               # animation d'ouverture exportée de Jitter : retire le filigrane, allège le logo
node tools/une.mjs                                            # photo de l'accueil : la table et le triptyque posés dans le salon fourni, une image par duo
node tools/cadre.mjs                                          # tableaux encadrés : leur fichier 3D, d'après l'image imprimée
```

### La table « Zelie », calculée dans Blender

Le studio photo du site est fait pour un verre opaque. Le verre transparent demande un calcul de lumière complet : la table « Zelie », ses photos et sa pièce VR viennent donc de [Blender](https://www.blender.org) 5.3 (gratuit). Tout est construit par les scripts de `tools/blender/` ; aucune image ni aucun modèle extérieur n'est utilisé. Dans chaque commande, `blender` est le chemin du programme.

```
blender --background --factory-startup --python tools/blender/exporter.py                    # fichiers 3D, un par verre
blender --background --factory-startup --python tools/blender/rendus.py -- DOSSIER           # photos en PNG, environ 2 heures
node tools/zelie.mjs DOSSIER                                                                 # images du site et vignettes des verres
blender --background --factory-startup --python tools/blender/cuisson.py -- AUTRE_DOSSIER    # pièce VR, environ 15 minutes
```

- `zelie.py` : la table (mesures, verres, finitions) ; `leopard.py` : le motif léopard, dessiné par calcul ; `salon.py` : le salon.
- Une image déjà calculée n'est pas refaite : effacez-la du dossier pour la recalculer.
- Dans le catalogue, un produit de type `table-verre` est en verre teinté : `src/lib/verre.js` donne à ses vitres leur vraie transparence en 3D et en VR. `"salon": "zelie"` lui donne sa propre pièce VR (`public/assets/salons/zelie/`).

### Ajouter un tableau vendu avec sa seule image

Le tableau « Turban doré » n'a ni choix de motif, ni choix de taille : son image n'apparaît nulle part ailleurs sur le site. Pour en ajouter un autre sur ce modèle :

1. Enregistrez l'image, sans son cadre, dans `tools/photo/fonds/<motif>.jpg` (environ 2000 px de haut).
2. Dans `public/data/catalogue.json`, copiez le motif `turban-dore` et le produit `tableau-turban-dore`, puis changez les identifiants, les textes et la taille. C'est `"unique": true` sur le motif qui retire le choix.
3. Lancez `node tools/cadre.mjs --product=<produit>`, puis les photos avec `npm run photos -- --only=scenes,studio --product=<produit>`. Pour la photo dans une pièce, ajoutez d'abord son plateau dans `tools/photo/studio.js`.
4. Donnez-lui sa place dans le showroom : une ligne dans `PLACES`, au début de `src/lib/showroom3d.js`.

Il faut une carte graphique récente et une connexion ; ne mettez pas l'ordinateur en veille pendant le calcul. Un produit ajouté dans l'administration fonctionne aussitôt (la 3D est fabriquée dans le navigateur) ; pour une mise en situation, ajoutez son plateau dans `tools/photo/studio.js`, ou une vraie photo dans l'administration.

## Mettre en ligne (GitHub Pages)

1. Créez un dépôt GitHub et envoyez-y ce dossier `Zarkech`.
2. Dans le dépôt : Settings → Pages → Source : **GitHub Actions**.
3. À chaque envoi sur `main`, le fichier `.github/workflows/pages.yml` construit l'application (`npm run build`) et publie le dossier `dist/`. Chaque adresse a sa page HTML avec son titre, sa description et son image de partage ; le plan du site est écrit en même temps.

Le site est prévu pour l'adresse `/zarkech/`. Pour un autre hébergement, à la racine d'un domaine, construisez avec la variable `BASE_PATH` à `/`, puis envoyez le contenu de `dist/` ; l'hébergeur doit servir `boutique.html` pour `/boutique` et `404.html` pour les adresses inconnues. Le HTTPS est nécessaire pour la réalité augmentée, l'installation de l'application et le hors connexion. Après une mise à jour importante, changez `VERSION` dans `public/sw.js`.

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
    pages/               une page par fichier
    components/          en-tête et pied de page, carte produit, photo qui se réimprime, bande à défiler, référencement
    hero/Plaque.jsx      plaque de verre 3D de la page Impression (three.js)
    lib/                 données, panier, commande, images du client, 3D, VR, showroom, pièces, référencement
    lib/atelier/         motifs, modèles 3D et pièces de la visite VR (partagés avec les outils)
    styles/zarkesh.css   système visuel
  public/                copié tel quel dans le site publié
    admin/, js/, css/    administration (page statique)
    data/                catalogue.json, settings.json, assets.json (inventaire généré)
    assets/              logo, photos, modèles 3D, tirages, motifs, pièces VR (salons), icônes
    manifest.webmanifest, sw.js   application installable et hors connexion
  tools/                 generate.mjs (3D), photos.mjs et photo/ (studio photo), identite.mjs (icônes), cadre.mjs (tableaux encadrés),
                         blender/ et zelie.mjs (table en verre teinté et son salon),
                         postbuild.mjs (pages pré-écrites), serve.mjs, check.mjs, parcours.mjs
  DESIGN.md              système visuel et règles du logo
  PRODUCT.md             faits sur l'activité et décisions
```

## Ajouter une base de données plus tard

Le site est prêt à la recevoir à trois endroits :

- `src/lib/data.js` (et sa copie `public/js/data.js`, utilisée par l'administration) : lecture du catalogue et des paramètres ;
- `src/lib/order.js` (`postOrder`) : enregistrement des commandes ;
- `public/js/admin/admin.js` (`load`, `save`, commandes) : écriture.

Supabase ou Firebase conviennent bien à un site statique comme celui-ci.

## Crédits

Logo : fourni par Zarkesh, vectorisé d'après le fichier d'origine. Motifs, modèles 3D, décors et photos : générés par le code du projet, sans image ni modèle extérieurs, sauf la photo de salon de l'accueil et l'image du tableau « Turban doré », fournies par Zarkesh (`tools/photo/fonds/`). Calcul de lumière des photos : [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) (MIT). Interface : [React](https://react.dev) et [Vite](https://vite.dev) (MIT). Affichage 3D et réalité augmentée : [model-viewer](https://modelviewer.dev) (Apache 2.0). Scène d'accueil, VR, showroom et générateur : [three.js](https://threejs.org) (MIT). Police : Plus Jakarta Sans (SIL Open Font License).
