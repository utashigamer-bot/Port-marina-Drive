# Port Marina Drive — Open World Driving

Une expérience de conduite libre dans le navigateur, construite autour des routes et lieux réels d'OpenStreetMap, avec le garage BMW du projet. **Version 0.3.0.** Cette évolution du prototype améliore l'interface, le choix des voitures, les commandes clavier/tactiles, le ciel, les matériaux et l'intégration d'un relief mondial.

## Lancer le jeu

### Windows

1. Décompresse entièrement le dossier.
2. Double-clique sur `LANCER-JEU.bat`.
3. Garde la fenêtre noire ouverte pendant que tu joues.
4. Le navigateur s'ouvre sur `http://127.0.0.1:8771/`.

Python 3 doit être installé. Autre possibilité : ouvre un terminal dans le dossier et lance `python -m http.server 8771`, puis ouvre l'adresse ci-dessus.

### Vérifier le code

Avec Node.js 20 ou plus récent :

```bash
node --test
```

Ou double-clique sur `TESTER-JEU.bat` sous Windows.

## Jouer

1. Cherche une ville ou une adresse, utilise le bouton de position, ou clique directement sur la carte.
2. Choisis l'un des modèles du garage.
3. Clique sur **Démarrer la conduite**. Le jeu cherche la route carrossable la plus proche puis construit les alentours.
4. Explore librement : les chunks de 500 m sont ajoutés autour du véhicule et les zones éloignées sont déchargées.

### Commandes PC

| Action | Touches |
|---|---|
| Accélérer | `Z` ou `W` ou `↑` |
| Freiner / marche arrière | `S` ou `↓` |
| Tourner à gauche | `Q` ou `A` ou `←` |
| Tourner à droite | `D` ou `→` |
| Frein à main | `Espace` |
| Boost | `Maj` |
| Changer de caméra | `H` |
| Revenir au point de départ | `T` |
| Pause / reprise | `Échap` ou `P` |
| Retour à la carte | `M` |

Sur écran tactile, les boutons de direction, de frein et d'accélération apparaissent pendant la conduite.

Dans la pause, tu peux changer l'heure de la journée : matin, jour, coucher du soleil ou nuit.

## Contenu de cette version

- Carte mondiale Leaflet et tuiles OpenStreetMap ; recherche d'adresse/ville via Nominatim.
- Apparition sur la route carrossable la plus proche du point choisi.
- Streaming de chunks de 500 m autour de la voiture, requêtes Overpass limitées à deux en parallèle et cache IndexedDB.
- Routes, trottoirs, lignes centrales, zones, bâtiments, arbres et lampadaires issus d'OpenStreetMap. Les surfaces reçoivent une texture procédurale discrète ; les routes et zones sont drapées sur le relief avec des normales adaptées aux pentes.
- Relief issu du MNT Copernicus DEM GLO-90, interrogé via l'API d'altitude Open-Meteo. Chaque chunk utilise une grille de 7 × 7 échantillons, interpolée pour construire le maillage. Le même échantillonneur d'altitude est transmis au système de pneus de `physics.js`, sans modifier ce fichier.
- Ciel shader avec nuages animés, soleil réglable, éclairage, ombres et environnement de réflexion pour les matériaux de la scène.
- Cycle de lumière réglable depuis la pause.
- Garage listant les 11 entrées déjà présentes dans `js/cars.js`.
- Interface réorganisée, HUD, compteur, altitude, caméra et commandes tactiles.
- Secours local OpenStreetMap de Lavaur si Overpass ne répond pas pour cette zone.

## Voitures et fichiers d'origine

`js/cars.js` et `js/physics.js` sont conservés sans modification dans cette livraison. Les modèles GLB ne sont pas inclus dans le ZIP reçu : `cars.js` tente de les charger depuis les URL distantes qu'il contient. Une connexion Internet est donc nécessaire pour obtenir les modèles 3D référencés. Si un téléchargement échoue, le jeu utilise le modèle de secours géométrique et l'indique dans le HUD.

Certains modèles sont des équivalents approchants plutôt que la variante exacte annoncée dans le catalogue. Le crédit et la référence de chaque modèle sont maintenus dans `js/cars.js`.

## Limites connues — à ne pas confondre avec des fonctionnalités terminées

- Le MNT GLO-90 a une résolution de 90 m : il restitue les grandes pentes et les collines, pas les dévers, trottoirs ou bosses de chaussée au mètre. Les échantillons sont espacés d'environ 83 m ; l'interpolation adoucit le maillage mais n'ajoute pas de précision aux données source.
- L'altitude vient d'un service distant. Les grilles sont mises en cache dans IndexedDB. Si le service est indisponible au premier chargement, le chunk retombe à plat et le jeu reste jouable.
- Les routes sont drapées sur le relief, mais les ponts, tunnels, échangeurs et chaussées superposées ne sont pas encore reconstruits comme des ouvrages 3D complets.
- Les bâtiments OSM sont extrudés à partir des contours simples des voies `building`. Les relations multipolygones, parties de bâtiments, toitures complexes et ouvertures réelles ne sont pas encore entièrement gérées. Les encadrements de fenêtres et les panneaux de porte ont un faible relief, mais les vitrages ne sont pas des ouvertures traversantes.
- Il n'y a pas encore de trafic IA, de piétons, de missions, de courses, de sauvegarde de progression, de multijoueur ni d'éditeur de garage.
- La couverture et la précision d'OpenStreetMap varient selon les endroits. Overpass, Nominatim, les tuiles cartographiques et le service d'altitude demandent Internet et peuvent imposer des limites de requêtes.
- La qualité graphique et les performances doivent encore être vérifiées sur plusieurs navigateurs et appareils. Aucun test de rendu WebGL complet n'est revendiqué dans cette archive.

## Architecture

- `index.html` — interface, carte, garage, HUD, pause et commandes tactiles.
- `js/game.js` — scène, contrôles, caméra, cycle lumineux et lancement.
- `js/world.js` — données OSM, chunks, routes, bâtiments, objets urbains, altitude et collisions.
- `js/elevation.js` — grille d'altitude, validation et interpolation bilinéaire.
- `js/sky.js`, `js/sky-math.js` — ciel, soleil, nuages, éclairage et environnement.
- `js/buildings.js`, `js/building-rules.js` — génération des volumes de bâtiments.
- `js/cars.js`, `js/physics.js` — catalogue, chargement des voitures et physique d'origine, non modifiés.
- `data/lavaur-fallback.json` — données OSM de secours pour Lavaur.
- `vendor/` — Three.js, modules Three.js et Leaflet locaux.

## Données, licences et crédits

- Données géographiques : © OpenStreetMap contributors, licence ODbL 1.0. Attribution : https://www.openstreetmap.org/copyright
- Altitude : API Open-Meteo, données Copernicus DEM GLO-90, 90 m. Les données API sont publiées sous CC BY 4.0 ; attribution et détails : https://open-meteo.com/en/license et https://open-meteo.com/en/docs/elevation-api
- Three.js : licence MIT, copie présente dans `vendor/LICENSE-three.txt`.
- Leaflet : licence BSD-2-Clause, détails : https://github.com/Leaflet/Leaflet/blob/main/LICENSE
- Crédits et liens des modèles de véhicules : commentaires dans `js/cars.js`. Les fichiers GLB distants ne sont pas redistribués dans cette archive.
