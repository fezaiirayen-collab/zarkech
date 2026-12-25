# Zarkesh — système visuel
> du calme : une photo, des cartes claires, une seule couleur vive, et de l'air

Demande du client (21 décembre 2026) : un site et une application confortables à regarder, pas trop chargés, sur le modèle d'une application mobile claire (fond blanc, cartes gris très clair aux coins arrondis, icônes au trait, peu de texte). On en reprend la simplicité, jamais le nom, le logo, les couleurs ni les textes. L'identité vient du logo ZARKESH et des motifs imprimés.

## Trois règles
1. **Une idée par bloc.** Un titre court, une image, une action. Si deux éléments disent la même chose, on en retire un.
2. **Rien sur les photos.** Le texte est dessous ou à côté. Seules exceptions : les petites étiquettes « Rendu 3D » (image calculée) et « Montage » (vraie photo où un produit a été ajouté).
3. **La couleur vient du verre.** L'interface est blanche, grise et noire ; le bleu verre ne sert qu'à l'action principale. Les motifs font le reste.

## Couleurs
| Nom | Valeur | Variable | Rôle |
|---|---|---|---|
| Encre | `#16191c` | `--encre` | texte, pastille choisie |
| Acier | `#646e75` | `--acier` | texte secondaire (4,8:1 sur une carte) |
| Carte | `#f4f6f6` | `--carte` | cartes, champs, pastilles, ronds d'icônes, pied de page |
| Carte 2 | `#e9eeef` | `--carte-2` | survol, bouton secondaire |
| Studio | `#eef1f1` | `--studio` | fond exact des photos studio |
| Ligne / Bord | `#e9edee` / `#d3dadd` | `--ligne` / `--bord` | séparations rares, contour des champs |
| Verre | `#0c5f70` | `--verre` | **la** couleur vive : action principale, compteur, champ actif (7,3:1) |

Noir `#000` : réservé au logo. Aucun aplat de couleur, aucun dégradé, aucune ombre sauf sous ce qui flotte (onglets, menu, bulle, barre d'achat).

## Formes
Cartes et photos : 20px (24px sur ordinateur). Petites images et champs : 14px. Échantillons : 12px. Boutons, pastilles et recherche : entièrement ronds. Feuilles et onglets : 24 à 28px en haut.

## Typographie
**Plus Jakarta Sans** seule, en 400, 500 et 600. Ni capitales, ni lettres espacées, ni surtitre.

| Rôle | Taille |
|---|---|
| Titre de l'accueil | 24 à 34px (téléphone), 38 à 56px (ordinateur) |
| Titre de page `.t-h1` | 26 à 40px |
| Titre de section `.t-h2` | 20 à 28px |
| Sous-titre `.t-sub` | 16px |
| Texte, boutons | 15px / 1,6 |
| Petit texte | 13,5px |

## Textes
- Slogan de l'accueil : « L’art du verre imprimé », inspiré d'« art glass » (choix du client, 22 décembre 2026). Il passe à la ligne après « verre », avec l'apostrophe typographique ’ à cette taille.
- Vouvoiement, phrases courtes, verbe d'action sur les boutons. Une introduction de page tient en deux lignes sur un téléphone.
- **Produit** : ce qui se vend. **Pièce** : une pièce de la maison (ou d'un jeu d'échecs). Ne pas employer l'un pour l'autre.
- Les espaces insécables (devant « ? », « : », « ; », « ! », dans les guillemets, entre un nombre et « cm ») sont posées toutes seules : à la construction pour les textes du code (`vite.config.js`), à l'affichage pour ceux de l'administration (`src/lib/typo.js`).

## Mise en page
Largeur 1320px, marges 20 / 28 / 48px, écart entre cartes 12 / 16 / 24px, sections espacées de 44px (téléphone) ou 96px (ordinateur).

## Composants
- **En-tête** : une seule rangée. Accueil sur téléphone : logo, recherche en pilule, compte, menu. Autres pages : retour, titre qui apparaît au défilement, recherche, compte, menu (fiche produit : partager, favori). Le compte est une icône seule, sans texte, juste à gauche du menu (demande du client, 22 décembre 2026). Ordinateur : logo, quatre liens, recherche, compte (un point quand on est connecté), favoris, panier. Téléphone : « Mon compte » aussi en tête du menu.
- **Mon compte** : déconnecté, une carte avec deux onglets « Se connecter » et « Créer un compte » (centrée sur ordinateur) et la phrase qui dit que le compte reste sur l'appareil ; connecté, « Bonjour … », mes coordonnées, mes commandes, favoris et panier, puis « Supprimer mon compte de cet appareil » en lien discret. Pas de base de données pour le moment (choix du client, 22 décembre 2026).
- **Onglets** (téléphone) : cinq icônes, coins du haut arrondis ; l'onglet actif passe en encre.
- **À la une** : une phrase, un bouton, la photo de salon blanc fournie par le client (22 décembre 2026), avec la table basse Carthage 120 × 65 cm devant le canapé et le triptyque 3 × 40 × 100 cm au mur, imprimés dans six duos de motifs en pastilles rondes. Toucher un duo réimprime la table et le triptyque ; la photo ouvre le salon dans ce duo. L'appareil de cette photo est à hauteur d'assise : la table y est vue de 50 cm plus haut que le reste de la pièce, pour montrer son plateau, et reste posée au même endroit du tapis (choix du client : garder une vraie photo et trouver le meilleur angle pour la table). Son reflet est atténué, comme avec un filtre polarisant. Images : `tools/une.mjs` (la table est le modèle 3D du produit, vue par un appareil réglé sur la photo), photo d'origine dans `tools/photo/fonds/`. Sur ordinateur, le cadre est large (1,45) pour garder la plante et la fenêtre.
- **Raccourcis** (téléphone) : quatre icônes dans un rond clair.
- **Rayons** : une carte claire par rayon, un nom, un produit. Les bords de la photo se fondent dans la carte.
- **Carte produit** : photo, cœur, nom, nombre de motifs, prix s'il est saisi. Rien d'autre. Pour un tableau à image unique, la taille remplace le nombre de motifs.
- **Tableau à image unique** (« Turban doré », demande du client, 23 décembre 2026) : vendu avec sa seule image. Pas de ligne « Motif », pas de pastilles, taille écrite en texte ; l'image n'apparaît ni dans les filtres, ni sur la page Motifs. Verre imprimé au verso à surface légèrement mate, cadre doré fin. Ses quatre photos sont des prises de vue du fichier 3D validé par le client, y compris la vue de face.
- **Annonce** : petite image, une phrase. Une seule par page.
- **Pastilles** : une rangée qui défile ; la choisie est noire. Le bouton rond au bout ouvre les filtres et le tri.
- **Verre teinté** (table « Zelie », demande du client, 25 décembre 2026) : la seule pièce transparente. Son choix s'appelle « Finition » et non « Motif » (Marron ambré, Léopard ambré, Léopard transparent) ; ses verres n'apparaissent ni dans les filtres, ni sur la page Motifs. En 3D et en VR, on voit vraiment au travers : deux vitres superposées donnent une teinte plus foncée. Sa visite VR se passe dans le salon de ses photos.
- **Fiche** : grande photo, ligne d'icônes, choix, un bouton. Seule la description est ouverte, le reste se déplie.
- **Façons de voir** (Photos, 3D, Chez moi, VR) : quatre icônes au trait de 28px, épaisseur 1,2, nom dessous. Une seule ligne, centrée, toujours juste sous la grande photo et visible sans défiler. Ni fond, ni cadre. La vue choisie passe en encre avec un trait court dessous.
- **Vue 3D** : même cadre que la photo. La molette fait défiler la page ; on zoome avec les boutons ou en pinçant, jusqu'à un point où le produit reste reconnaissable. L'angle choisi est gardé quand on change de motif. Le produit tourne seul tant qu'on ne le touche pas.
- **Photos en grand** : toute photo de produit s'ouvre en plein écran sur fond blanc ; la toucher l'agrandit deux fois, à l'endroit touché.
- **Pièce** : photo, repères ronds sur les produits, choix du motif, liste « Dans cette pièce ».
- **Échantillon** : carré arrondi de 40 à 44px, contour encre quand il est choisi.
- **Administration** : mêmes cartes, mêmes boutons, mise en page d'outil de travail (`public/css/admin.css`).

## Logo
Fichiers dans `public/assets/logo/`, redessinés en vectoriel d'après le fichier fourni (21 décembre 2026) et comparés au pixel : un seul pixel d'écart sur un million. Ils restent nets à toutes les tailles, jusqu'à l'enseigne.

| Fichier | Usage |
|---|---|
| `logo.svg`, `logo-clair.svg` | logo officiel, symbole au-dessus du nom ; noir ou blanc : en-tête du site (58 px de haut sur téléphone, où il n'est que sur l'accueil, dans un en-tête de 72 px ; 76 px sur ordinateur, dans un en-tête de 96 px) : le nom se lit et le logo tient sa place face au slogan (22 décembre 2026), administration, image de partage |
| `symbole.svg`, `symbole-clair.svg` | symbole seul : icônes de l'application |
| `logo-horizontal.svg`, `logo-horizontal-clair.svg` | symbole à gauche du nom, quand la hauteur manque : signature d'e-mail, devis. Pas sur le site : le client veut le nom sous le symbole, rien à droite (22 décembre 2026) |
| `nom.svg`, `nom-clair.svg` | nom seul |

Le logo est noir sur fond clair, blanc sur fond sombre : aucune autre couleur. Laisser autour un espace au moins égal à deux barres. Ne pas l'incliner, ne pas l'étirer, ne pas changer l'écart entre les barres. Les icônes de l'application le placent sur fond blanc.

Le nom s'écrit **ZARKESH** dans le logo et **Zarkesh** dans les phrases.

## Photos
Calculées par `npm run photos` (studio photo virtuel, `tools/photo/`) à partir des dimensions des produits. La lumière d'une pièce est calculée une fois, puis chaque motif est « imprimé » : d'un motif à l'autre, la pièce est identique au pixel près, ce qui permet la réimpression.

Style : murs à la chaux, sols en terre cuite, calcaire ou bois, olivier en pot, paille, lin, céramique ; soleil bas par une fenêtre ; appareil à l'horizontale, verticales droites ; une seule pièce vedette par image. Vues studio sur fond `#eef1f1`.

Exception : la table « Zelie », en verre transparent, est photographiée dans Blender (`tools/blender/`), dans un salon à la chaux avec deux baies en arc, un tapis de laine claire et un olivier. Même fond studio, même lumière basse.

De vraies photos peuvent les remplacer à tout moment depuis l'administration : même cadrage, même lumière du jour, mêmes matières.

## Mouvement
- **Ouverture** : à la première ouverture de chaque visite, l'animation du client (faite avec Jitter) : le symbole apparaît seul, sans le petit nom dessous, glisse à gauche, puis « ZARKESH » s'écrit en grand lettre par lettre ; 2,6 s, puis un fondu. Un appui la passe. Dans le navigateur : une fois par visite, jamais dans un onglet ouvert depuis le site. Dans l'application installée : à chaque démarrage, et juste après l'installation (l'onglet devient alors la fenêtre de l'application sans se recharger). Elle joue aussi avec « Réduire les animations » (choix du client, 22 décembre 2026 : son téléphone a ce réglage) ; elle reste courte et un appui la passe. Jamais pour un robot. Fichier : `public/assets/ouverture.json`.
- **Réimpression** : une barre verticale blanche, comme celles du logo, traverse la photo en 1,05 s et le nouveau motif apparaît derrière elle. C'est la seule animation marquante du site. Sur l'accueil, une seule démonstration, puis plus rien ne bouge.
- **Vue 3D** : le produit tourne lentement sur lui-même (18° par seconde), s'arrête dès qu'on le touche et repart 1,5 s après.
- Feuilles et menus : 0,2 à 0,4 s.
- « Réduire les animations » : pas de rotation automatique, le motif change d'un coup. Seule exception : l'animation d'ouverture.

## À éviter
- Texte posé sur une photo, panneaux de couleur, capitales, cadres et lignes inutiles.
- Deux boutons vifs dans le même écran.
- Répéter une information déjà visible (titre dans l'en-tête et dans la page, « Prix sur demande » sur chaque carte).
- Étiquettes, notes, promotions, délais ou avis qui ne viennent pas de l'administration.
