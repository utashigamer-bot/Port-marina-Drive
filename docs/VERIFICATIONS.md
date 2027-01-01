# Vérifications de la livraison 0.3.0

## Effectuées

- `npm test` : 7 tests réussis, 0 échec.
- `node --check` sur chacun des fichiers `js/*.js` : syntaxe valide.
- Vérification des identifiants DOM : les 34 identifiants lus par `game.js` existent dans `index.html`.
- Test de génération d'un bâtiment synthétique avec Three.js : génération du volume, toit, fenêtres instanciées et porte ; libération des ressources.
- Test d'intégration synthétique de `World.buildChunk` : construction d'un chunk contenant une route et un bâtiment, statistiques correctes, puis nettoyage de scène réussi.
- SHA-256 de `js/cars.js` et `js/physics.js` identiques à ceux de l'archive source reçue.

## Non effectuées

- Pas de validation visuelle WebGL dans un navigateur : l'environnement de travail ne dispose pas d'un contexte graphique/WebGL exploitable.
- Pas de test réseau réel des services Overpass, Nominatim, OpenStreetMap et Open-Meteo depuis cet environnement.
- Pas de validation des modèles GLB distants : ils ne sont pas inclus dans le ZIP source et leur chargement dépend de la connexion Internet au lancement.

## Limites fonctionnelles

Cette livraison est une première version jouable d'exploration libre, inspirée du principe de conduite sur carte réelle. Elle n'est pas encore équivalente à une application commerciale complète : trafic IA, missions, courses, progression sauvegardée et multijoueur ne sont pas inclus.
