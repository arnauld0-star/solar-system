# Système Solaire 3D

Application web interactive et 100 % autonome de visualisation 3D du Système solaire, développée en TypeScript strict avec Vite et Three.js, sans dépendance réseau externe ni ressource distante.

## Fonctionnalités

- **Scène WebGL complète** : Soleil animé par shader de couronne et d'atmosphères Fresnel, les 8 planètes, la Lune en orbite terrestre, ainsi que les anneaux de Saturne et d'Uranus.
- **Textures procédurales locales** : génération déterministe sur canvas HTML5 (surface solaire, cratères, bandes nuageuses, anneaux planétaires) sans fichier image externe.
- **Simulation orbitale** : orbites elliptiques képlériennes inclinées, rotations sidérales (dont rétrogrades pour Vénus et Uranus) et contrôle temporel fluide.
- **Interface HUD responsive** : étiquettes 3D projetées avec anti-chevauchement vertical, barre de pilotage flottante (lecture/pause, vitesse de `0.1x` à `10x`, paliers rapides, bascule des orbites et des étiquettes, vue globale) et tiroir latéral d'inspection scientifique.

## Architecture modulaire

- `src/types/solar.ts` : contrats TypeScript canoniques partagés entre tous les modules.
- `src/data/celestialBodies.ts` : catalogue ordonné des astres (`CELESTIAL_BODIES`), données scientifiques formatées et aides de navigation (`getBodyById`, `getAdjacentBodyId`).
- `src/simulation/orbitalMechanics.ts` : moteur mathématique pur et déterministe pour le pas de simulation (`stepSimulationState`), les positions orbitales (`computeOrbitalPosition`, `computeMoonPosition`), les tracés d'orbites (`sampleOrbitPath`) et la rotation axiale.
- `src/textures/proceduralTextures.ts` : génération procédurale locale des textures planétaires et des anneaux.
- `src/shaders/spaceShaders.ts` : shaders GLSL personnalisés pour la couronne solaire et le halo atmosphérique.
- `src/scene/starfield.ts` : champ d'étoiles multicouche en arrière-plan.
- `src/scene/projection.ts` : calcul des poses de focalisation caméra et projection monde vers écran.
- `src/scene/solarScene.ts` : contrôleur WebGL Three.js (`createSolarScene`), raycasting de sélection, suivi orbital et transitions caméra.
- `src/ui/icons.ts` : icônes SVG vectorielles créées via `document.createElementNS`.
- `src/ui/labelsOverlay.ts` : surcouche interactive des étiquettes projetées (`createLabelsOverlay`, `resolveLabelOffsets`).
- `src/ui/controlBar.ts` : badge d'état supérieur et barre de contrôle inférieure (`createControlBar`).
- `src/ui/infoPanel.ts` : panneau latéral rétractable d'informations scientifiques (`createInfoPanel`).
- `src/styles/main.css` : thème spatial sombre, surfaces verre dépoli et mise en page responsive.
- `src/main.ts` : point d'entrée orchestrant l'état global, la boucle `requestAnimationFrame`, les événements clavier/redimensionnement et le cycle de vie des composants.
- `tests/` : suites Vitest couvrant le catalogue (`celestialBodies.test.ts`), la mécanique orbitale (`orbitalMechanics.test.ts`), la projection caméra (`cameraProjection.test.ts`) et l'interface HUD (`uiState.test.ts`).

## Contrôles et raccourcis

### Souris et tactile

- **Cliquer-glisser** : orbiter librement autour de l'astre focalisé ou du Soleil.
- **Molette / pincement** : zoomer ou dézoomer.
- **Clic droit-glisser** : effectuer un panoramique.
- **Clic sur un astre ou une étiquette** : focaliser la caméra sur l'astre et ouvrir sa fiche scientifique.

### Clavier

- `Espace` : mettre en pause ou reprendre la simulation (hors boutons et champs de saisie).
- `Échap` : fermer la fiche active et revenir à la vue globale.
- `Flèche gauche` / `Flèche droite` : naviguer vers l'astre précédent ou suivant lorsqu'un astre est sélectionné (hors curseur de vitesse).

## Commandes

- `npm run dev` : démarre le serveur de développement Vite.
- `npm run build` : exécute `tsc --noEmit` puis génère le bundle de production dans `dist/`.
- `npm run preview` : sert localement le build de production généré.
- `npm test` : lance l'ensemble des tests unitaires Vitest.
- `npm run lint` : vérifie le code avec ESLint.
- `npm run typecheck` : contrôle le typage TypeScript strict sans émission de fichiers.
