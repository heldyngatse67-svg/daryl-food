# DARYL'S FOOD — Taste the experience.

## Ouvrir le site
1. Décompressez le zip.
2. Ouvrez `site/index.html` dans un navigateur récent sur ordinateur (double-clic). Rien à installer, aucune connexion requise.

Version légère sans 3D : ajoutez `?2d` à la fin de l'adresse. Elle s'active aussi toute seule si WebGL2 est absent.

**Mettre en ligne** (nécessaire pour l'essayer sur téléphone) : envoyez le **contenu** du dossier `site/` chez un hébergeur de sites statiques.

## Contenu
| Dossier | Contenu |
|---|---|
| `site/` | Le site prêt à l'emploi |
| `src/` | Code source (React, TypeScript, Tailwind, moteur WebGL2) |
| `public/assets/` | 24 visuels de plats, 2 vues du restaurant, 4 sons, 2 polices (licences OFL jointes) |
| `assets-3d/modeles/` | 24 plats et le restaurant au format GLB (Blender, visionneuse 3D…) |
| `assets-3d/textures/` | 19 textures PNG |
| `scripts/` | Construction, rendu des visuels, sons, test automatique |

## Modifier
- **Carte, prix, options, remise menu, frais de livraison** : `src/data/catalogue.ts`
- **Tables** (position, capacité) : `src/data/tables.ts`
- **Commandes et paiement** : `src/data/orders.ts`
- **Vos vraies photos** : remplacez les fichiers de `site/assets/products/` (même nom, format WebP). Elles apparaissent dans les listes, le panier et la version 2D ; la vue tournante reste en 3D.
- Un **nouveau plat** réutilise un modèle existant grâce au champ `model`.

## Reconstruire (Node.js 20 ou plus, connexion internet pour l'installation)
    npm install
    npm run build      # reconstruit site/
    npx playwright install chromium
    npm run shoot      # refait les visuels, les GLB et les textures (écrase vos photos)
    npm test           # parcours complet automatique

## Ce qui est une démonstration
- **Aucun paiement** n'est encaissé et **aucune commande ni réservation n'est transmise** : elles restent dans le navigateur du visiteur.
- Les disponibilités des tables sont **fictives**.
- Les prix et les plats sont des **exemples**. Il n'y a ni adresse, ni téléphone, ni horaires du restaurant.

Pour la mise en service : un serveur qui reçoit les commandes et réservations, recalcule les prix, gère les disponibilités, puis un prestataire de paiement confirmé côté serveur. Voir les commentaires de `src/data/orders.ts` (les réservations sont dans `src/ui/Tables.tsx` et `src/ui/store.ts`).

## Écarts avec le cahier des charges
- **Three.js, React Three Fiber, Drei et GSAP ne sont pas utilisés** : l'installation de paquets était bloquée pendant la réalisation. Ils sont remplacés par un moteur WebGL2 et un système d'animation écrits pour ce projet. Les icônes sont Lucide (via `react-icons`).
- Le rendu est une 3D réaliste stylisée, **pas de la photographie**. Les visuels des plats sont calculés à partir des modèles.
- Les sons sont synthétisés par `scripts/sounds.py`.

## Vérifications faites et non faites
- Testé automatiquement dans Chrome avec rendu logiciel : visite, réservation, carte, menu composé, panier, commande, formats ordinateur, téléphone, tablette et version 2D.
- **Non testé** : vraie carte graphique, vrai téléphone, Safari, Firefox (la fluidité est donc inconnue) ; écoute des sons ; ouverture des GLB dans un logiciel 3D (structure contrôlée seulement) ; `npm install` sur une machine vierge et vérification de types avec les types officiels de React.
