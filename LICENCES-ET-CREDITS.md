# Licences et crédits — Port Marina Drive

## Cartographie

Les données OpenStreetMap sont © OpenStreetMap contributors et sont distribuées sous licence ODbL 1.0. Attribution requise : https://www.openstreetmap.org/copyright

Les fonds de carte sont servis depuis `tile.openstreetmap.org`. Respecter la politique d'utilisation des tuiles : https://operations.osmfoundation.org/policies/tiles/

La recherche de lieux utilise Nominatim. Respecter sa politique d'utilisation : https://operations.osmfoundation.org/policies/nominatim/

Les géométries sont récupérées auprès des instances Overpass publiques. Ce service est communautaire et soumis à des limites de charge.

## Relief

Le jeu interroge l'API d'altitude Open-Meteo. Le modèle utilisé par cette API est Copernicus DEM 2021 GLO-90, résolution annoncée de 90 mètres. Les données API sont publiées sous Creative Commons Attribution 4.0 International (CC BY 4.0) selon la page de licence Open-Meteo. L'API gratuite est destinée à un usage non commercial ; une version commerciale doit vérifier les conditions et la licence commerciale Open-Meteo en vigueur.

Attribution à conserver : « Elevation data by Open-Meteo, based on Copernicus DEM GLO-90 ».

- Documentation : https://open-meteo.com/en/docs/elevation-api
- Licence : https://open-meteo.com/en/license
- CC BY 4.0 : https://creativecommons.org/licenses/by/4.0/

## Bibliothèques

- Three.js : licence MIT ; voir `vendor/LICENSE-three.txt`.
- Leaflet : licence BSD-2-Clause ; https://github.com/Leaflet/Leaflet/blob/main/LICENSE

## Véhicules

Le catalogue et les crédits des modèles sont dans `js/cars.js`. Cette livraison ne contient pas les fichiers GLB ; ils restent chargés à distance selon les URL définies dans ce fichier. Vérifier les conditions de chaque ressource auprès de son auteur avant toute redistribution ou usage commercial.

## Modifications de cette version

- Intégration du ciel procédural et du cycle jour/nuit.
- Ajout du terrain interpolé alimenté par l'API d'altitude.
- Adaptation des routes, bâtiments, arbres et lampadaires à l'altitude des chunks.
- Refonte de l'interface, commandes AZERTY et tactiles, garage et pause.
- `js/cars.js` et `js/physics.js` conservés octet pour octet par rapport à l'archive source reçue.
