# Système Solaire 3D

Application web interactive et 100 % autonome de visualisation 3D du système solaire, construite avec TypeScript strict, Vite et Three.js.

## Fonctionnalités prévues

- Modélisation 3D du Soleil, des 8 planètes, de la Lune et des anneaux de Saturne et d'Uranus.
- Textures procédurales générées localement sans appel réseau ni ressource externe.
- Simulation orbitale et rotationnelle avec contrôle temporel (pause, accélération, sélection).
- Superposition HUD responsive affichant les étiquettes projetées et les fiches scientifiques.

## Scripts disponibles

- `npm run dev` : lance le serveur de développement Vite.
- `npm run build` : génère le bundle de production dans `dist/`.
- `npm run preview` : prévisualise localement le build de production.
- `npm run typecheck` : vérifie les types TypeScript avec `tsc --noEmit`.
- `npm run lint` : analyse le code avec ESLint.
- `npm run test` : exécute la suite de tests unitaires avec Vitest.

## Structure

- `src/types/solar.ts` : contrats TypeScript canoniques partagés entre modules.
- `src/main.ts` : point d'entrée principal de l'application.
