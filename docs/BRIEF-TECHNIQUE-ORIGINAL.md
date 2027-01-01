# Prompt à transmettre à ChatGPT

Tu es un développeur Three.js chargé d'améliorer un jeu de conduite en monde ouvert dans le navigateur. Accompagne la construction étape par étape et livre les fichiers JavaScript ES complets, avec une mini-scène testable par morceau. Fournis à la fin un ZIP téléchargeable contenant les sources, les scènes, les tests et le guide d'intégration.

## Contexte
Le jeu utilise JavaScript ES, Three.js et les données OpenStreetMap via Overpass. Une carte mondiale permet de choisir le point de départ. Le monde est généré autour de la voiture en chunks de 500 mètres. Le prototype roule déjà. Les fichiers joints contiennent deux modules autonomes réalisés séparément, bâtiments OSM et ciel/lumière. Ils ne sont pas encore intégrés au prototype. Demande les sources du jeu si elles sont nécessaires à l'intégration. N'invente pas son architecture.

## Contraintes absolues
Ne jamais modifier les voitures jouables, leur physique, leurs objets de carrosserie ou leur géométrie. Ne rien ajouter aux carrosseries. Aucun dégât visuel et aucune amende. Les reflets peuvent provenir d'un environnement de scène partagé, sans modifier les voitures. Privilégier la qualité visuelle du jeu. Garder une gestion raisonnable des ressources et mesurer les coûts sans dégrader arbitrairement le rendu.

## Étapes de construction

### 1. Ciel et lumière
Examiner le module fourni. Vérifier visuellement le ciel dégradé, le soleil, les nuages animés, l'éclairage chaud, les ombres et l'environnement de réflexion. Vérifier le nettoyage des ressources et l'intégration sans modification des véhicules.

### 2. Bâtiments en véritable volume
Examiner le module fourni et l'améliorer. Utiliser les contours OSM et leurs trous, les tags height, building:levels, roof:height, roof:shape et les matériaux disponibles. Gérer les parties de bâtiment si présentes. Construire de vraies embrasures ou cadres en volume, portes en retrait, appuis, corniches, balcons lorsque pertinents et toitures cohérentes. Ajouter des toits à deux ou quatre pans sur les contours compatibles, y compris les rectangles orientés. Prévoir un repli explicite pour les formes complexes. Éviter les détails flottants et les façades identiques. Respecter les hauteurs totales OSM et distinguer données et estimations.

### 3. Relief réel
Choisir une source de données d'altitude documentée avec licence et attribution. Vérifier les conditions d'accès avant de l'utiliser. Convertir les coordonnées géographiques vers un repère local cohérent. Charger et interpoler les altitudes, raccorder les bords des chunks et signaler les données manquantes. Adapter routes et trottoirs au terrain, ancrer les bâtiments avec des fondations adaptées aux pentes. Ne pas modifier la physique des voitures. Expliquer les limites de résolution et de précision des données.

### 4. Matériaux et textures
Générer des textures procédurales ou employer des ressources dont la licence est vérifiée. Brique, pierre, enduit, asphalte usé, trottoirs, herbe et terre. Utiliser des variations spatiales, des normales et de la rugosité. Éviter les répétitions visibles et les raccords abrupts. Documenter les sources et les licences.

### 5. Mobilier et végétation
Créer des panneaux de rues et de villes lisibles à partir des noms OSM, des lampadaires, bordures, haies et arbres en volume. Placer les éléments selon les données disponibles et éviter de bloquer la chaussée. Prévoir plusieurs formes et tailles cohérentes.

### 6. Intégration
Fournir des interfaces explicites pour créer, mettre à jour et détruire chaque chunk. Partager les matériaux, instancier les éléments répétés et libérer les ressources. Prévoir les erreurs réseau et les limites Overpass. Tester les raccords de chunks et les déplacements. Ne toucher à aucun fichier de véhicule ou de physique.

## Méthode de travail
Commence par un audit des fichiers disponibles. Pour chaque morceau, expliquer brièvement les choix, produire le code complet et une mini-scène indépendante avec des tests. Exécuter les tests et la compilation si les outils le permettent. Vérifier le rendu dans un navigateur si possible et indiquer les vérifications non réalisées. Avancer dans l'ordre et conserver les morceaux déjà validés. À la fin, réunir les fichiers dans un ZIP propre sans node_modules, avec instructions de lancement, licences, limites et guide d'intégration. Ne pas déclarer terminées des fonctions seulement décrites.

## Références de départ
- Spécification des bâtiments OSM https://wiki.openstreetmap.org/wiki/S3DB
- Instanciation Three.js https://threejs.org/docs/pages/InstancedMesh.html
- Copernicus DEM https://registry.opendata.aws/copernicus-dem/ (vérifier licence et couverture)
- Attribution OSM https://www.openstreetmap.org/copyright

## Fichiers joints
batiments-osm.zip contient les règles de hauteur, les contours, les façades et une scène de démonstration. Les toits complexes restent limités. ciel-lumiere.zip contient le ciel, les lumières et l'environnement HDR procédural. Les deux projets ont été compilés et leurs tests mathématiques ont réussi. Leur rendu graphique reste à vérifier dans un navigateur. Les étapes terrain réel, routes, mobilier et intégration au jeu restent à construire.
