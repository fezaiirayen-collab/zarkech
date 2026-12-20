# Zarkech — système visuel
> une maison méditerranéenne claire, des panneaux de verre coupés net, la couleur vient des motifs

Point de départ : les maquettes de boutique envoyées par le client (grandes photos en mosaïque, blocs de couleur, vraie application sur téléphone) et le logo « Zarkech Glass Innovation ». La structure vient des maquettes. L'identité vient du logo et des motifs imprimés : ni les couleurs, ni les photos, ni les textes des captures ne sont repris.

## Trois idées
1. **La photo vend.** Chaque produit est montré dans une pièce : chaux, terre cuite, olivier, paille, lin. Le texte est court et posé à côté ou en bas de la photo.
2. **Le verre se réimprime.** Quand on change de motif, une fente oblique, la même que dans le logo, traverse la photo et le nouveau motif apparaît derrière elle. Seul le verre change. C'est la seule animation marquante du site.
3. **Coupe architecturale.** Photos, panneaux, échantillons ont des angles droits ; boutons, sélecteurs, recherche et champs reprennent une micro-coupe de `2px`, comme du verre biseauté, avec une typographie espacée en capitales pour les actions principales.

## Couleurs
| Nom | Valeur | Variable | Rôle |
|---|---|---|---|
| Encre | `#14191c` | `--encre` | texte, bandeau, pied de page, bouton « commander » (facette sombre du logo) |
| Graphite | `#262e32` | `--graphite` | survol de l'encre |
| Acier | `#56626a` | `--acier` | texte secondaire (6,3:1 sur blanc) |
| Ligne | `#d9e1e3` | `--ligne` | séparations |
| Verre 50 / 100 | `#eef1f1` / `#e0eaec` | `--verre-50` / `--verre-100` | fonds des photos studio, champs, encadrés |
| Aqua | `#b9dfe6` | `--aqua` | facette claire du logo : sélection, fente, bloc clair |
| Verre | `#0c5f70` | `--verre` | action principale (ajouter au panier), panneaux (7,3:1) |
| Bleu Sidi Bou | `#1c5aa6` | `--sidi` | bloc de couleur |
| Rouge margoum | `#a8252c` | `--margoum` | bloc de couleur, erreurs |
| Ocre Sahara | `#a5461a` | `--sahara` | bloc de couleur |

Les quatre couleurs vives ne servent qu'en grands aplats, jamais en petits accents.

**Facettes.** Les aplats portent deux reflets obliques à la pente du logo (51,85°) : `--facettes`. Réservé aux panneaux de couleur.

## Typographie
Association éditoriale premium : **Cormorant Garamond** (`500`, `600`, italique `500`) pour les titres d’affichage et les grands chiffres de parcours, **Plus Jakarta Sans** (`400`, `500`, `600`, `700`) pour la navigation, le texte, les prix, les fiches et les boutons. Aucun surtitre au-dessus d’un titre.

| Rôle | Police / Taille |
|---|---|
| Titre de l'accueil | Cormorant Garamond 600 · 36 à 52px |
| Titre de page `.t-h1` | Cormorant Garamond 600 · 36 à 54px |
| Titre de section `.t-h2` | Cormorant Garamond 600 · 27 à 38px |
| Sous-titre `.t-sub` | Plus Jakarta Sans 600 · 16px |
| Bouton `.btn` | Plus Jakarta Sans 600 · 12,5px, capitales, approche +0,09em |
| Navigation `.nav` | Plus Jakarta Sans 500 · 12,5px, capitales, approche +0,065em |
| Texte | Plus Jakarta Sans 400 · 15,5px / 1,6 |
| Petit texte | 13,5px |

## Textes
- Vouvoiement, phrases courtes, verbe d'action sur les boutons.
- **Produit** : ce qui se vend. **Pièce** : une pièce de la maison (ou d'un jeu d'échecs). Ne pas employer l'un pour l'autre.
- Les espaces insécables (devant « ? », « : », « ; », « ! », dans les guillemets, entre un nombre et « cm ») sont posées toutes seules : à la construction pour les textes du code (`vite.config.js`), à l'affichage pour ceux de l'administration (`src/lib/typo.js`).

## Mise en page
Largeur 1440px, marges 16 / 24 / 40px, écart entre photos 8 / 12 / 16px, sections espacées de 56px (téléphone) ou 88px. Aucune ombre, sauf sous ce qui flotte (menu, recherche, bulle d'un repère).

## Composants
- **Bandeau** (ordinateur) : services activés dans l'administration, encre.
- **En-tête** : logo, navigation, recherche en pilule avec propositions, favoris, panier. « Produits » ouvre un menu en photos.
- **Application** (téléphone) : logo et grande recherche sur l'accueil ; flèche de retour et titre centré ailleurs ; cinq onglets en bas.
- **Mosaïque** : une grande photo (2/3) et quatre petites décalées. La grande porte un panneau encre : titre, duos de motifs, bouton.
- **Bande à défiler** : carte de couleur puis photos, barre de progression, flèches sur ordinateur.
- **Campagnes** : photo carrée et panneau de couleur, rond fléché.
- **Blocs** : quatre aplats de couleur, les services.
- **Carte produit** : photo studio, mise en situation au survol, cœur, nom, type, prix, ajout au panier, échantillons qui changent la photo. La photo et le nom ouvrent la fiche.
- **Bande coupée** : scène à gauche, panneau à droite (plaque 3D, votre image).
- **Pièce** : photo, repères ronds sur les produits, choix du motif, liste « Dans cette pièce ».
- **Fiche** : photos en grille (ordinateur) ou à balayer (téléphone), modes Photos, 3D, Chez moi, VR ; colonne d'achat qui suit ; barre d'achat quand le bouton sort de l'écran.
- **Photos en grand** : toute photo de produit s'ouvre en plein écran sur fond blanc ; la toucher l'agrandit deux fois, à l'endroit touché.
- **Nuancier** (page Motifs) : une seule mosaïque ; un carreau de couleur ouvre chaque famille, « Votre image » prend les cases libres de la dernière rangée.
- **Rubriques** (impression et entretien, mentions légales) : titre à gauche, contenu à droite sur ordinateur.
- **Échantillon** : carré de 42 à 48px, contour encre quand il est choisi. Un duo est coupé par la pente du logo.
- **Étiquette** « Rendu 3D » : blanche, en haut à gauche des photos calculées. À retirer quand une vraie photo la remplace.

## Logo
Fichiers dans `public/assets/logo/`, redessinés en vectoriel d'après le fichier fourni et comparés au pixel : ils restent nets à toutes les tailles, jusqu'à l'enseigne.

| Fichier | Usage |
|---|---|
| `symbole.svg` | symbole seul : en-tête, icônes |
| `logo.svg`, `logo-clair.svg` | logo complet, sur fond clair ou sombre |
| `logo-horizontal.svg`, `logo-horizontal-clair.svg` | symbole à gauche du nom : signature d'e-mail, devis, enseigne |
| `nom.svg`, `nom-clair.svg` | nom seul |

Laisser autour du logo un espace au moins égal à la hauteur du Z. Ne pas changer ses couleurs, ne pas l'incliner. Les icônes de l'application le placent sur fond blanc.

## Photos
Calculées par `npm run photos` (studio photo virtuel, `tools/photo/`) à partir des dimensions des produits. La lumière d'une pièce est calculée une fois, puis chaque motif est « imprimé » : d'un motif à l'autre, la pièce est identique au pixel près, ce qui permet la réimpression.

Style : murs à la chaux, sols en terre cuite, calcaire ou bois, olivier en pot, paille, lin, céramique ; soleil bas par une fenêtre ; appareil à l'horizontale, verticales droites ; une seule pièce vedette par image. Vues studio sur fond `#eef1f1`.

De vraies photos peuvent les remplacer à tout moment depuis l'administration : même cadrage, même lumière du jour, mêmes matières.

## Mouvement
- Réimpression : 1,05 s, une seule photo à la fois.
- Photos cliquables : zoom de 2,5 % au survol.
- Feuilles et menus : 0,2 à 0,4 s.
- « Réduire les animations » : le motif change d'un coup, rien ne bouge seul.

## À éviter
- Texte posé sur une photo sans voile, ou cachant le verre.
- Coins arrondis sur les photos, ombres décoratives, dégradés hors facettes.
- Plus d'une couleur vive par panneau.
- Étiquettes, notes, promotions, délais ou avis qui ne viennent pas de l'administration.
