# Port Marina Drive

Jeu de conduite web (Three.js), version **v2026.12.30-local1**.

Map côtière 2,4 km × 2,4 km : Port Marina, Bellevue-sur-Mer, Val-des-Pins,
autoroute 2×2 voies avec 3 sorties, panneaux de villes et distances,
maisons visitables avec intérieurs meublés, relief en vrai volume.
Aucune amende, aucun dégât visuel, rien ajouté sur les carrosseries.

## Jouer

Ouvrir `index.html` via un serveur local (les modules ES ne marchent pas en `file://`) :

```bash
python3 -m http.server 8765
# puis http://127.0.0.1:8765/
```

Écran de chargement → sélection de la voiture (elle tourne) → **Jouer**.

- **Z** avancer · **S** freiner/reculer · **Q/D** direction
- **Shift** turbo · **Espace** frein à main
- **H** caméra · **T** respawn · **Échap** retour sélection

## Origine du code

- `world/`, `furniture/`, `materials.js`, `roomBuilder.js` : livrés par Gemini
  le 2026-12-30 (voir `README-GEMINI.md`), vérifiés et assemblés par Jarvis.
  Correction locale : panneaux/portiques posés à hauteur relative au sol
  (ils étaient à hauteur absolue, enterrés dans le relief).
- `cars.js`, `physics.js` : voitures, conduite et physique reprises de
  BMW Drive 3D, sans modifier l'ancien jeu. Modèles 3D détaillés d'artistes
  indépendants, licence CC BY 4.0, pas des fichiers officiels BMW.
  Projet de fan, non affilié à BMW.
  Crédits : M2 Manuel Contento · M3 Touring G81, M6 Gran Coupé Black Snow ·
  M4 G82, X6 M, i8 vecarz · M4 Competition SRT Performance ·
  M5 CS fvrenbld · X5 M David_Holiday · X7 M60i Nazh Design · X3 tonielpro520.
  Les GLB sont cherchés d'abord dans `models/` (local), sinon via CDN jsDelivr.
- `cityLayer.js` : densification des villes par Jarvis (le monde livré ne
  comptait que 13 bâtiments), instanciée pour rester légère sur PC modeste.
- `vendor/` : Three.js 0.170.0 (MIT, voir `vendor/LICENSE-three.txt`).

## Tests

- `test-world.html` : monde complet en caméra orbitale (boutons villes/maison/vue aérienne).
- `tests/` : scènes de test par morceau (terrain, routes, panneaux, bâtiments, décor).
