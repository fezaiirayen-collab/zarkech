# Zarkech — Design System
> le verre imprimé, posé à plat sur une page blanche

**Theme:** light

Repris du fichier de style fourni par le client (référence de style), adapté à la marque Zarkech. Le système est volontairement sobre : une seule famille de caractères (400 et 700, plus 800 pour les très grands titres), un seul rayon de 8 px, aucune ombre, aucun dégradé décoratif. Le jaune ne décore jamais : il porte l'action principale de chaque écran. Toute la couleur vient du verre imprimé lui-même (marbres, zellige, lagon, Sahara…), montré dans de grandes cartes média.

**Couche moderne (version React).** Trois surfaces encre `#111` encadrent la page blanche : la scène d'accueil, le bandeau du showroom et le pied de page. Les très grands titres passent en 800, avec une approche serrée. Le mouvement montre le produit (la plaque qui s'imprime, les images qui changent avec le récit) ; il ne décore pas.

## Tokens — Couleurs

| Nom | Valeur | Token | Rôle |
|-----|--------|-------|------|
| Jaune | `#ffdb00` | `--yellow` | Remplissage des actions principales, cartes d'appel à l'action, une seule par écran |
| Encre | `#111111` | `--ink` | Textes, titres, bordures dominantes, traits d'icônes |
| Blanc | `#ffffff` | `--white` | Fond de page, cartes, navigation |
| Blanc chaud | `#fffefb` | `--warm` | Variante de surface (boutons secondaires, panneaux) |
| Gris acier | `#818181` | `--steel` | Bordures discrètes, états désactivés, textes ≥ 18 px |
| Gris texte | `#5e5e5e` | `--steel-text` | Textes secondaires < 18 px (ajustement d'accessibilité : #818181 n'atteint pas 4,5:1) |
| Noir | `#000000` | `--black` | Remplissages d'icônes, bordures de champs |
| Bleu lien | `#0159a3` | `--link` | Liens texte uniquement, jamais un bouton |
| Rose | `#ffa6da` | `--pink` | Accent promotionnel rare (carte « Votre image sur verre ») |
| Fond doux | `#f5f5f5` | `--soft` | Fond des vignettes produits et des zones de sélection |

## Tokens — Typographie

**Noto Sans** (Google Fonts), 400 et 700 ; 800 réservé aux très grands titres (scène d'accueil 46 à 132px, titres de page, phrase du pied de page). Pas d'italique, pas de 500/600.

| Rôle | Taille | Interligne | Approche | Token |
|------|--------|------------|----------|-------|
| caption | 13px | 1.4 | — | `--text-caption` |
| small | 14px | 1.45 | — | `--text-small` |
| body | 16px | 1.57 | — | `--text-body` |
| subheading | 20px | 1.2 | -0.54px | `--text-subheading` |
| heading | 36px | 1.08 | -0.97px | `--text-heading` |
| display | 51px | 1 | -1.48px | `--text-display` |

Sur téléphone, le display descend à 36px et le heading à 28px. Sur ordinateur, le display des pages monte jusqu'à 72px (800, approche -0.04em).

## Tokens — Espacements et formes

- Unité : 8px. Échelle : 8, 16, 24, 32, 40, 80, 120.
- Rayon unique : 8px (cartes, images, champs, boutons). Boutons ronds : 50%.
- Largeur max : 1440px. Écart entre sections : 80px (40px sur téléphone). Padding des cartes : 20px. Écart entre éléments : 24px.
- Aucune ombre, aucune élévation. La hiérarchie vient du contraste jaune/blanc, des voiles noirs sur les images, de la taille du texte et de l'espace.

## Composants

### Barre de navigation (ordinateur)
Fond blanc, filet 1px `#e6e6e6` en bas. Logo Zarkech à gauche, liens 14px 400 en encre, recherche, favoris et panier à droite.

### En-tête d'application (téléphone)
Barre blanche compacte : logo ou bouton retour, titre, recherche/panier. Respecte les zones sûres (encoche).

### Barre d'onglets (téléphone)
Fixée en bas, fond blanc, filet 1px en haut. Cinq onglets : Accueil, Boutique, Showroom, Favoris, Panier. Onglet actif : icône pleine + libellé 700. Pastille du panier : cercle encre, chiffre blanc.

### Carte média principale
Grande image (rendu de la pièce dans une pièce), rayon 8px, voile noir 30-60 % en bas pour le texte blanc. Sélecteur de motifs posé dessus : pastilles rondes des vrais motifs, l'image change avec le motif.

### Carte jaune d'appel à l'action
Fond `#ffdb00`, texte encre 36-51px 700, bouton rond encre avec flèche blanche. Une seule par écran.

### Carte produit
Vignette sur fond doux, rayon 8px, nom 16px 700, prix ou « Prix sur demande » 14px, cœur favori, bouton rond « + ».

### Pastilles de motif
Cercles 40px montrant le vrai motif imprimé ; sélection = anneau encre 2px. Nom du motif écrit à côté du choix courant.

### Puces de taille
Boutons 8px de rayon, bordure encre 1px ; sélection = fond encre, texte blanc.

### Scène d'accueil : la plaque qui s'imprime
Plein écran sur fond encre (une lumière radiale très douce éclaire la scène 3D). Une plaque de verre clair de 60 × 90 cm ; une tête d'impression jaune la balaie et le motif choisi apparaît derrière elle. Huit pastilles de motifs (anneau jaune sur le motif choisi), état annoncé en direct (« Impression · Lagon » puis « Lagon · imprimé sur verre »). Un nouveau choix interrompt l'impression en cours. Sans action, un motif suivant s'imprime toutes les 5 secondes. Titre blanc 800, deux boutons : jaune « Voir la boutique », contour blanc « Showroom VR ». L'en-tête est transparent au-dessus de la scène. Téléphone : plaque en haut, pastilles puis texte en bas. Sans WebGL : le tirage du motif en image fixe.

### Ruban des motifs
Bande jaune entre deux filets encre, défilement lent de tous les motifs (pastille + nom), pause au survol, immobile si l'on réduit les animations.

### Mosaïque des catégories
Ordinateur : 4 colonnes sur 2 rangées de 300px, la première catégorie en 2 × 2. Téléphone : la première en pleine largeur, les autres par deux. Nombre de pièces au-dessus du nom ; rond jaune « aller vers » au survol.

### Récit « voir avant de commander »
Ordinateur : image collante à gauche, quatre étapes à droite (photos, 3D, chez vous, VR) ; l'étape lue s'allume et l'image change. Téléphone : chaque étape porte son image.

### Bandeau showroom
Pleine largeur, image du showroom sous voile encre, titre display blanc, bouton jaune.

### Pied de page
Fond encre, grande phrase blanche 800, bouton jaune, colonnes de liens en blanc.

### Barre d'action produit (téléphone)
Fixée au-dessus des onglets : prix à gauche, bouton jaune « Ajouter au panier » à droite. Elle n'apparaît qu'une fois le bouton principal sorti de l'écran.

### Étapes (bloc chronologique)
Grands chiffres 51px 700 posés sur un filet encre de 2px, titre 17px 700 et texte court en dessous. Remplace les grilles de cartes identiques.

### Étiquette « Rendu 3D »
Petite étiquette blanche à 88 % en haut à gauche de chaque image de synthèse (« Photo » pour une vraie photo, « Motif imprimé » pour un motif seul). Elle reste tant que les images sont des rendus.

### Visite VR
Couche plein écran sur fond encre : barre haute (titre, fermer), scène 3D, barre basse (Entrer en VR, Bouger le téléphone, Recentrer).

### Boutons
- Principal : fond jaune, texte encre 700, rayon 8px, hauteur 48px.
- Secondaire : fond blanc chaud, bordure encre 1px.
- Rond « aller vers » : 40px, fond encre, flèche blanche.

## Mouvement
- Arrivée de page : fondu de 0,5 s (opacité seule, pour ne pas déplacer les éléments fixes).
- Sections : apparition douce au défilement (montée de 28px).
- Images : léger agrandissement au survol (1,03 à 1,04).
- Tout s'arrête avec « réduire les animations » : la plaque change de motif d'un coup, le ruban ne défile plus.

## À faire
- Réserver le jaune à l'action principale et aux cartes d'appel.
- Rayon 8px partout.
- 700 pour les titres, 400 pour le reste.
- Voile noir sur toute image portant du texte.
- Bleu `#0159a3` uniquement pour les liens texte.
- Laisser le verre imprimé porter la couleur.

## À éviter
- Ombres, élévation, dégradés de surface (seuls le voile noir des images et la lumière de la scène d'accueil sont permis).
- Plusieurs rayons, graisses intermédiaires.
- Texte posé sur une image sans voile.
- Bleu comme bouton, jaune comme bordure ou couleur de texte (exceptions sur fond encre : l'anneau du motif choisi, la pastille du panier, l'onglet actif).
- Étiquettes au-dessus des titres, numéros de section décoratifs (01, 02…), badges.

## Images
Rendus 3D des pièces en verre imprimé : studio clair (fond `#f3f2ef`) pour les vignettes, pièces de vie lumineuses (salon, salle de bain, entrée) pour les mises en situation. Chaque rendu est signalé « Rendu 3D » tant qu'il ne s'agit pas d'une photo réelle.

## CSS (extrait)

```css
:root {
  --yellow: #ffdb00; --ink: #111111; --white: #ffffff; --warm: #fffefb;
  --steel: #818181; --steel-text: #5e5e5e; --black: #000000; --link: #0159a3;
  --pink: #ffa6da; --soft: #f5f5f5;
  --font: "Noto Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --text-caption: 13px; --text-small: 14px; --text-body: 16px; --text-subheading: 20px;
  --text-heading: 36px; --text-display: 51px;
  --radius: 8px; --gap: 24px; --section: 80px; --page: 1440px;
}
```
