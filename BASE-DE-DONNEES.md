# La base de données de Zarkesh (Firebase)

Projet Firebase : `zarkesh-67d38`. Le site utilise **Firebase Authentication** (comptes) et **Cloud Firestore** (données). Il reste un site statique : aucun serveur à gérer.

## Ce qu'elle contient

| Collection | Document | Contenu | Qui lit | Qui écrit |
|---|---|---|---|---|
| `site` | `catalogue`, `settings` | La version publiée, en un seul bloc (`json`, `version`, `updatedAt`, `updatedBy`) | tout le monde | gérant |
| `categories` | identifiant | `name`, `short`, `description`, `ordre` | gérant | gérant |
| `motifs` | identifiant | `name`, `family`, `colors`, `type`, `image`, `color`, `unique`, `ordre` | gérant | gérant |
| `products` | identifiant | La fiche complète : tailles et prix (`sizes`), motifs, modèle 3D, textes, photos, `visible`, `ordre` | gérant | gérant |
| `images` | chemin de la photo | Photos ajoutées dans l'administration (900 Ko au plus) | tout le monde | gérant |
| `users` | identifiant du compte | Coordonnées et favoris d'un client | ce client, gérant | ce client |
| `orders` | code `ZK-…` | Client, articles, total, réception, `status`, `channel` | ce client, gérant | création : clients ; statut : gérant |
| `orderNotes` | code `ZK-…` | Notes internes d'une commande | gérant | gérant |
| `admins` | identifiant du compte | Sa présence ouvre l'administration | la personne concernée | console Firebase uniquement |

Statuts d'une commande : `nouvelle`, `confirmee`, `production`, `prete`, `livree`, `annulee`. Un article à `price: 0` est « à confirmer ».

**Pourquoi `site` en plus des fiches ?** Le site lit deux documents par visite au lieu d'une cinquantaine : il s'ouvre vite et reste dans la partie gratuite. « Publier » met à jour les fiches et `site` en une seule opération : tout passe, ou rien ne change. Les produits masqués ne sont jamais envoyés au site.

**Si la base ne répond pas**, le site affiche la dernière copie reçue sur l'appareil, sinon les fichiers `public/data/*.json`. À chaque mise en ligne, GitHub Actions recopie la version publiée dans ces fichiers.

## Ouvrir l'accès du gérant (une seule fois)

1. Ouvrez `/admin/` et connectez-vous (Google, ou e-mail et mot de passe d'un compte créé sur le site).
2. La page affiche votre identifiant et le lien vers la console Firebase.
3. Dans Firestore, créez la collection `admins`, avec un document dont l'identifiant est le vôtre et un champ `nom`.
4. Touchez « Vérifier », puis **Publier** : la première publication copie tout le catalogue dans la base.

Pour retirer un accès, supprimez le document. Personne ne peut devenir gérant depuis le site.

## Réglages dans la console Firebase

- **Authentication, Sign-in method** : e-mail et mot de passe, Google, téléphone (activés le 25 décembre 2026). L'adresse d'assistance montrée par Google se change dans Project settings.
- **Authentication, Settings, Authorized domains** : `fezaiirayen-collab.github.io`, et votre nom de domaine si vous en prenez un.
- **SMS** : sans compte de facturation, la console annonce au plus 10 SMS par jour ; au-delà, il faut la formule Blaze (paiement à l'usage). Dans Settings, SMS region policy, seule la Tunisie est autorisée, pour éviter les abus.

## Fichiers

| Fichier | Rôle |
|---|---|
| `firestore.rules` | Qui peut lire et écrire quoi, avec le contrôle de chaque champ |
| `firestore.indexes.json` | Index : commandes d'un client, de la plus récente à la plus ancienne |
| `src/lib/firebase-config.js` et sa copie `public/js/firebase-config.js` | Le projet relié (valeurs publiques) |
| `src/lib/base.js` | Lecture rapide de la version publiée |
| `src/lib/compte.js`, `src/lib/commandes.js` | Comptes et commandes côté client |
| `public/js/admin/base.js` | Tout ce que l'administration lit et écrit |

## Commandes

```
npm run regles       # vérifie les règles de sécurité (Java 25 ou plus récent)
npm run build && npm run parcours   # joue les parcours client et gérant sur une base d'essai
npx -y firebase-tools@latest deploy --only firestore   # envoie les règles et les index
```

Pour essayer le site avec une base d'essai : `npm run emulateurs`, puis `npm run dev`, et dans la console du navigateur `localStorage.setItem("zk-emulateurs", "1")`.

## Limites connues

- Une commande compte 10 articles différents au plus : au-delà, Firestore refuse de la vérifier.
- Les commandes sans compte sont acceptées, donc un robot pourrait en envoyer de fausses. Si cela arrive, activez Firebase App Check.
- Les prix d'une commande viennent du navigateur du client : vérifiez-les avant de confirmer.
- Aucun e-mail ne prévient d'une nouvelle commande : elle apparaît dans l'administration ouverte. Un envoi automatique demanderait Cloud Functions (formule Blaze).
