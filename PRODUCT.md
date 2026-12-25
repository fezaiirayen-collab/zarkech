# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Application React (Vite, React Router), publiée en fichiers statiques sur GitHub Pages : une page HTML pré-écrite par adresse. 3D et réalité augmentée : model-viewer. VR, showroom et plaque de l'accueil : three.js. Application mobile installable (manifeste et service worker). Pas de base de données pour l'instant (demande explicite du client) : les données vivent dans `public/data/*.json`, modifiées depuis l'administration puis exportées.

## Users

- Particuliers en Tunisie qui aménagent ou décorent leur logement et cherchent une pièce en verre en couleur : table, paroi de douche, porte, tableau mural, échiquier. (inféré — à confirmer ; les questions sur la clientèle sont restées sans réponse)
- Ils naviguent surtout sur téléphone et veulent voir le rendu réel avant de commander : motif, taille, place dans leur pièce.
- Le gérant de Zarkesh, qui met à jour produits, prix, motifs et coordonnées depuis la page d'administration, et suit les commandes reçues.

## Product Purpose

Vendre des produits en verre imprimé en couleurs. Les pièces passent par une impression numérique qui rend le verre coloré et non transparent (seule exception : la table basse « Zelie », en verre teinté transparent). Le site doit permettre de choisir un produit, un motif et une taille, de voir la pièce en photo, en 3D, chez soi en réalité augmentée et en VR, puis d'envoyer la commande.

Succès : une commande complète (produit, motif, taille, coordonnées) arrive chez Zarkesh sans aller-retour pour préciser la demande.

## Positioning

Le verre n'est pas transparent : il est imprimé en couleurs, avec des motifs (marbres, zellige, Sidi Bou Saïd, jasmin, lagon, Sahara, margoum…). La table « Zelie » fait exception : verre ambré, ou motif léopard imprimé sur un verre qui reste transparent. Chaque pièce se voit à taille réelle chez soi avant la commande (3D, réalité augmentée, VR).

## Operating Context

- Commande sans paiement en ligne : le panier envoie un récapitulatif sur WhatsApp, ou par e-mail en second choix (inféré — à confirmer).
- Retrait à l'atelier gratuit et livraison à domicile (repris de la maquette du client « Zarkesh »).
- Monnaie : dinar tunisien (DT), comme dans la maquette du client.
- Réalité augmentée : sur Android, Scene Viewer (appli Google) fonctionne sur le téléphone du client, alors que WebXR se ferme aussitôt. Les fichiers 3D doivent donc exister en ligne pour chaque taille et chaque motif.

## Capabilities and Constraints

- Catégories : tables en verre, séparations de douche, portes en verre, tableaux muraux en verre, échiquiers en verre.
- Fiche produit : images 2D, vue 3D à 360°, « Voir chez moi » (réalité augmentée), visite VR.
- Page d'administration : produits, prix, motifs, catégories, coordonnées, services, suivi des commandes. Sans base de données : les modifications sont exportées en fichiers puis publiées. Pas de vraie connexion sécurisée tant qu'il n'y a pas de serveur.
- Prix : saisis dans l'administration. Vides au départ → « Prix sur demande ». Aucun prix inventé.
- Services affichés seulement s'ils sont activés dans l'administration : dimensions sur mesure (activé, sur devis), impression de l'image du client (retirée du site par le client le 22 décembre 2026), pose à domicile (désactivé tant que non confirmé), livraison (activé), retrait atelier (activé).
- Coordonnées (WhatsApp, téléphone, e-mail, adresse, horaires) : non fournies — à saisir dans l'administration.

## Brand Commitments

- Nom officiel : **ZARKESH** (« Zarkesh » dans les phrases), corrigé par le client le 21 décembre 2026 ; les premières versions du site écrivaient « Zarkech ». Le dossier du projet, le dépôt GitHub et l'adresse en ligne portent encore l'ancienne orthographe.
- Logo : symbole en barres verticales et points, au-dessus du nom (fichier fourni par le client le 21 décembre 2026), vectorisé dans `public/assets/logo/`. Il remplace le logo « Glass Innovation ».
- Ne jamais mentionner l'enseigne des captures envoyées en référence, ni reprendre son logo, ses couleurs, ses photos ou ses noms de produits.
- Style : confortable à regarder et peu chargé (demande du client, 21 décembre 2026, avec une application mobile claire en exemple). Fond blanc, cartes claires arrondies, icônes au trait simples et élégantes, une seule couleur vive. Voir DESIGN.md.
- Version mobile sous forme d'application (onglets en bas : Accueil, Produits, Showroom, Favoris, Panier).
- Langue : français, vouvoiement.

## Evidence on Hand

- Aucune photo réelle des produits : les images sont des rendus calculés à partir des dimensions (studio photo virtuel), signalés « Rendu 3D », à remplacer par de vraies photos quand elles existent.
- Tableau encadré « Turban doré » (23 décembre 2026) : vendu avec cette seule image, à la demande du client. Faits donnés par le client : image imprimée au verso du verre, touche légèrement mate, cadre doré. Largeur de 70 cm reprise de ses fichiers 3D ; la hauteur (98 cm) suit les proportions de l'image. L'épaisseur du verre, la profondeur du cadre et les attaches au dos du modèle 3D sont des estimations : elles ne sont pas annoncées sur la fiche. Le nom « Turban doré » est provisoire.
- Table basse « Zelie » (25 décembre 2026) : ajoutée à la demande du client. Rectangulaire, verre trempé, marron ambré ; variante demandée : motif animalier en transparence. Mesures : 110 × 60 × 40 cm. L'épaisseur du verre et la largeur des pieds du modèle 3D sont des estimations : elles ne sont pas annoncées sur la fiche. Toutes ses photos sont calculées (Blender) et signalées « Rendu 3D ». Le motif léopard est un dessin original de Zarkesh.
- Aucun avis client, chiffre, délai de fabrication, garantie ou tarif fourni : rien de tout cela n'est inventé sur le site.
- Maquette mobile du client (écrans Accueil, Fiche produit, Voir chez moi, Panier) : structure reprise pour la version application.

## Product Principles

1. Montrer le verre imprimé tel qu'il sera : le motif choisi change réellement l'image, la 3D et la réalité augmentée.
2. La taille réelle avant tout : chaque taille a son propre fichier 3D pour la réalité augmentée.
3. Une commande complète en un message : produit, motif, taille, options et coordonnées partent ensemble.
4. Le gérant garde la main sans développeur : tout le contenu modifiable passe par l'administration.
5. Rien d'inventé : prix, délais, avis et services n'apparaissent que s'ils sont saisis.

## Accessibility & Inclusion

Contraste AA pour les textes, navigation au clavier, textes alternatifs, réduction des animations respectée. Utilisation à une main sur téléphone (actions principales en bas de l'écran).
