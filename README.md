# Open World Driving — OpenStreetMap 3D (prototype Phase 3+4)

Jeu de conduite en monde ouvert sur la géographie réelle, style DriveForever :
écran carte du monde, clic n'importe où (ou recherche de ville), spawn sur la
route réelle la plus proche, génération 3D par chunks autour de la voiture.

Données cartographiques **© OpenStreetMap contributors** (licence ODbL),
récupérées via l'Overpass API et mises en cache dans le navigateur (IndexedDB).
Tuiles de la carte de départ : © OpenStreetMap contributors.
Leaflet 1.9.4 (BSD-2-Clause), Three.js (MIT, voir `vendor/LICENSE-three.txt`).
Voitures et physique reprises des projets de Léo-Paul (BMW Drive 3D /
Port Marina Drive), modèles 3D d'artistes en CC BY 4.0 (crédits dans `js/cars.js`),
rien ajouté sur les carrosseries, aucun dégât, aucune amende.

## Lancer le prototype

Il faut un petit serveur local (les modules JavaScript ne marchent pas en
double-cliquant le fichier) et une connexion internet (carte, Overpass,
recherche de ville). À Lavaur, un jeu de données de secours intégré
(`data/lavaur-fallback.json`) prend le relais si Overpass est injoignable.

```bash
cd open-world-driving-osm
python3 -m http.server 8771
# puis ouvrir http://127.0.0.1:8771/ dans le navigateur
```

Sur Windows sans Python : `npx serve .` fonctionne aussi (Node.js requis).

## Jouer

1. Clique sur la carte du monde où tu veux, ou cherche une ville
   (ex. « Paris », « New York », « Lavaur, France »).
2. Choisis ta voiture (M4 Competition, M3, X5 M — modèles inclus).
3. **Conduire ici** : la voiture apparaît sur la route réelle la plus proche,
   les zones autour se génèrent toutes seules pendant que tu roules.

Contrôles : **Z** avancer, **Q/D** tourner, **S** freiner/marche arrière,
**Espace** frein à main, **Shift** boost, **H** caméra, **T** respawn,
**Échap** retour à la carte du monde.

## Ce qui est dedans (prototype)

- Chunks de 500 m chargés autour de la voiture (3×3), déchargés au loin,
  file d'attente limitée à 2 requêtes Overpass simultanées, cache IndexedDB.
- Routes 3D depuis les tracés réels : largeur selon le type et les voies,
  trottoirs en ville, marquage central pointillé, chemins et pistes cyclables.
- Bâtiments détaillés depuis les contours réels (module livré par ChatGPT,
  intégré et fusionné par matériau pour la fluidité) : fenêtres et portes
  instanciées, matériaux de façade variés, hauteur depuis les tags OSM
  (`height`, `building:levels`) sinon estimation par type, toits deux pans
  quand le tag `roof:shape=gabled` et la forme le permettent.
- Eau, parcs et zones (forêt, résidentiel…) en surfaces colorées.
- Arbres et lampadaires instanciés le long des rues, collisions sur les
  vrais murs des bâtiments et les troncs.
- HUD : vitesse, rapport, nom de la rue, position GPS réelle, zones chargées.
- Physique et voitures de BMW Drive 3D, inchangées dans leurs projets d'origine.

## Limites connues du prototype

- Terrain plat : pas encore de relief, ponts surélevés ni tunnels (phase suivante).
- Fenêtres/portes génériques (pas les vraies ouvertures), toits souvent plats
  faute de tags OSM, hauteurs parfois estimées.
- Pas de circulation, pas de piétons, pas de panneaux.
- Les données OpenStreetMap sont parfois incomplètes (campagne, petits chemins).
- Overpass a des limites de requêtes : le cache aide, mais enchaîner les
  spawns très loin les uns des autres peut faire attendre.
- Fluidité à confirmer sur le PC Intel N150 de Léo-Paul (vérifié en rendu
  logiciel dans la VM : ~95-110 draw calls, ~545 000 triangles à Lavaur
  avec les bâtiments détaillés).

## Structure

- `index.html` — interface (carte du monde, HUD)
- `js/game.js` — scène, spawn, contrôles, streaming
- `js/world.js` — géographie GPS↔mètres, Overpass + cache, génération des chunks
- `js/buildings.js`, `js/building-rules.js` — bâtiments détaillés (ChatGPT + intégration Jarvis)
- `js/cars.js`, `js/physics.js` — voitures et physique (copies adaptées)
- `models/` — 3 modèles GLB inclus, `vendor/` — Three.js + Leaflet locaux
- `data/lavaur-fallback.json` — secours Lavaur, `screenshots/` — captures vérifiées
