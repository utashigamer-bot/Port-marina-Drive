# Journal des modifications

## 0.3.0 — build jouable enrichi

- Interface de sélection de lieu et garage retravaillés.
- Les 11 entrées de voitures présentes dans le catalogue sont accessibles dans le garage.
- Commandes AZERTY corrigées et commandes tactiles ajoutées.
- Pause, changement de caméra et préréglages d'heure.
- Ciel procédural, nuages, soleil, éclairage et environnement de réflexion intégrés.
- Terrain global Copernicus DEM GLO-90 ajouté par chunks avec cache IndexedDB et repli plat.
- Routes, surfaces, bâtiments, arbres et lampadaires ancrés au relief.
- Statistiques de chunks déchargés corrigées.
- Tests unitaires de règles de bâtiments, altitude et calcul du ciel.
- Physique et catalogue des véhicules non modifiés.

## Améliorations de rendu et stabilité

- Textures procédurales discrètes sur les surfaces de terrain et les zones OSM.
- Normales de routes et trottoirs calculées depuis leurs triangles pour mieux suivre les pentes.
- Encadrements de fenêtres et panneaux de portes avec volume léger.
- Nettoyage des matériaux et géométries propres à chaque chunk ; suppression des demandes de chargement devenues obsolètes.
