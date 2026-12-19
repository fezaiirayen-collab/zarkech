# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: site statique HTML/CSS/JavaScript sans étape de compilation, hébergeable partout (GitHub Pages comme le précédent site Zarkech3D). Bibliothèques chargées depuis un CDN : model-viewer (3D et réalité augmentée) et three.js (VR et showroom). Application mobile = Progressive Web App (manifeste + service worker), installable depuis le navigateur. Pas de base de données pour l'instant (demande explicite du client) : les données vivent dans `site/data/*.json`, modifiées depuis la page d'administration puis exportées.

## Users

- Particuliers en Tunisie qui aménagent ou décorent leur logement et cherchent une pièce en verre en couleur : table, paroi de douche, porte, tableau mural, échiquier. (inféré — à confirmer ; les questions sur la clientèle sont restées sans réponse)
- Ils naviguent surtout sur téléphone et veulent voir le rendu réel avant de commander : motif, taille, place dans leur pièce.
- Le gérant de Zarkech, qui met à jour produits, prix, motifs et coordonnées depuis la page d'administration, et suit les commandes reçues.

## Product Purpose

Vendre des produits en verre imprimé en couleurs. Toutes les pièces passent par une impression numérique qui rend le verre coloré et non transparent. Le site doit permettre de choisir un produit, un motif et une taille, de voir la pièce en photo, en 3D, chez soi en réalité augmentée et en VR, puis d'envoyer la commande.

Succès : une commande complète (produit, motif, taille, coordonnées) arrive chez Zarkech sans aller-retour pour préciser la demande.

## Positioning

Le verre n'est pas transparent : il est imprimé en couleurs, avec des motifs (marbres, zellige, Sidi Bou Saïd, jasmin, lagon, Sahara, margoum…) ou l'image du client. Chaque pièce se voit à taille réelle chez soi avant la commande (3D, réalité augmentée, VR).

## Operating Context

- Commande sans paiement en ligne : le panier envoie un récapitulatif sur WhatsApp, ou par e-mail en second choix (inféré — à confirmer).
- Retrait à l'atelier gratuit et livraison à domicile (repris de la maquette du client « Zarkech »).
- Monnaie : dinar tunisien (DT), comme dans la maquette du client.
- Réalité augmentée : sur Android, Scene Viewer (appli Google) fonctionne sur le téléphone du client, alors que WebXR se ferme aussitôt. Les fichiers 3D doivent donc exister en ligne pour chaque taille et chaque motif.

## Capabilities and Constraints

- Catégories : tables en verre, séparations de douche, portes en verre, tableaux muraux en verre, échiquiers en verre.
- Fiche produit : images 2D, vue 3D à 360°, « Voir chez moi » (réalité augmentée), visite VR.
- Page d'administration : produits, prix, motifs, catégories, coordonnées, services, suivi des commandes. Sans base de données : les modifications sont exportées en fichiers puis publiées. Pas de vraie connexion sécurisée tant qu'il n'y a pas de serveur.
- Prix : saisis dans l'administration. Vides au départ → « Prix sur demande ». Aucun prix inventé.
- Services affichés seulement s'ils sont activés dans l'administration : dimensions sur mesure (activé, sur devis), impression de l'image du client (activé), pose à domicile (désactivé tant que non confirmé), livraison (activé), retrait atelier (activé).
- Coordonnées (WhatsApp, téléphone, e-mail, adresse, horaires) : non fournies — à saisir dans l'administration.

## Brand Commitments

- Nom : Zarkech. Ne jamais mentionner IKEA sur le site.
- Style visuel imposé par le DESIGN.md fourni par le client (référence de style adaptée à Zarkech).
- Version mobile sous forme d'application (barre d'onglets en bas, comme la maquette Zarkech du client : Accueil, Showroom, Favoris, Panier).
- Langue : français, vouvoiement.

## Evidence on Hand

- Aucune photo réelle des produits : les images 2D sont des rendus 3D générés à partir des modèles, signalés comme tels, à remplacer par de vraies photos.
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
