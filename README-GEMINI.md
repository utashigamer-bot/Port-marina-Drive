# Port Marina Drive — Monde & Intérieurs (Three.js ESM)

Ce module fournit la carte complète (`2400 m × 2400 m`, `1 unité = 1 m`, axe `Y` vers le haut), les trois villes (**Port Marina**, **Bellevue-sur-Mer**, **Val-des-Pins**), l'autoroute 2×2 voies avec ses 3 sorties, les panneaux de villes et distances, les bâtiments en relief, les maisons visitables avec leurs intérieurs meublés en volume, la végétation/décor et les structures de collision.

> **Périmètre :** aucune voiture jouable, conduite, physique véhicule, dégât visuel ou amende n'est incluse ni modifiée ici.

---

## Ordre des fichiers

1. **Intérieurs & mobilier**
   - `materials.js` — matériaux partagés et méthode `dispose()`.
   - `roomBuilder.js` — construction de pièces avec ouvertures (`portes` / `fenêtres`) et nettoyage des géométries.
   - `furniture/livingRoom.js` — salon en volume 3D.
   - `furniture/kitchen.js` — cuisine en volume 3D.
   - `furniture/bedroom.js` — chambre en volume 3D.
   - `furniture/bathroom.js` — salle de bain en volume 3D.
2. **Monde extérieur**
   - `world/terrainAndWater.js` — relief, côte, digue, quais, eau et `getGroundHeight(x, z)`.
   - `world/skyAndLighting.js` — ciel, brouillard léger et éclairage adapté à un Intel N150 / 8 Go RAM.
   - `world/roadsAndHighway.js` — autoroute 2×2 voies, 3 sorties, routes urbaines/côtières, marquages, bordures et passages piétons.
   - `world/signs.js` — panneaux d'entrée/sortie de villes, directions + distances, portiques d'autoroute (2 sens), limitations et stops.
   - `world/buildingsAndHouses.js` — bâtiments en volume et maisons visitables reliées aux intérieurs.
   - `world/propsAndVegetation.js` — palmiers, arbres, buissons, lampadaires, bancs, murets, poubelles, arrêts de bus et bateaux.
   - `world/collisions.js` — boîtes, cylindres, segments de murs et helper `resolveCircleCollision2D(x, z, radius)`.
   - `world/createWorld.js` — point d'entrée unique retournant `{ group, getGroundHeight, colliders, landmarks, sunLight, dispose }`.

---

## Comment intégrer le monde dans Port Marina Drive

```js
import { createWorld } from './world/createWorld.js';

const world = createWorld({ scene, terrainSegments: 320 });
scene.add(world.group);

// Dans la boucle d'animation :
const gh = world.getGroundHeight(playerX, playerZ);
const resolved = world.colliders.resolveCircleCollision2D(nextX, nextZ, radius);

// Au démontage :
world.dispose();
