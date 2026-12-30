import * as THREE from 'three';
import { buildTerrainAndWater, WORLD_SIZE } from './terrainAndWater.js';
import { buildSkyAndLighting } from './skyAndLighting.js';
import { buildRoadsAndHighway } from './roadsAndHighway.js';
import { buildSigns, TOWN_CENTERS } from './signs.js';
import { buildBuildingsAndHouses } from './buildingsAndHouses.js';
import { buildPropsAndVegetation } from './propsAndVegetation.js';
import { buildCollisions } from './collisions.js';

/**
 * Construit le monde complet de Port Marina Drive (2400 m x 2400 m, 1 unité = 1 m, Y vers le haut).
 * Ne crée ni ne modifie aucune voiture jouable, conduite, physique véhicule, dégât ou amende.
 *
 * @param {Object} [params]
 * @param {THREE.Scene} [params.scene] - Scène optionnelle pour appliquer brouillard/fond du ciel
 * @param {number} [params.terrainSegments=320] - Résolution du maillage terrain (adaptée Intel N150)
 * @returns {{
 *   group: THREE.Group,
 *   getGroundHeight: (x: number, z: number) => number,
 *   colliders: Object,
 *   landmarks: Object,
 *   sunLight: THREE.DirectionalLight | null,
 *   dispose: () => void
 * }}
 */
export function createWorld({ scene = null, terrainSegments = 320 } = {}) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'port_marina_drive_world';

  // 1. Ciel & éclairage
  const skyResult = scene ? buildSkyAndLighting(scene) : null;
  if (skyResult) {
    rootGroup.add(skyResult.group);
  }

  // 2. Terrain, relief, côte, digue, quais & eau
  const terrainResult = buildTerrainAndWater({
    size: WORLD_SIZE,
    segments: terrainSegments,
  });
  const { getGroundHeight } = terrainResult;
  rootGroup.add(terrainResult.group);

  // 3. Routes, autoroute 2x2 voies & 3 sorties
  const roadsResult = buildRoadsAndHighway({ getGroundHeight });
  rootGroup.add(roadsResult.group);

  // 4. Panneaux de villes, distances & autoroute
  const signsResult = buildSigns({
    getGroundHeight,
    roadNetwork: roadsResult.roadNetwork,
  });
  rootGroup.add(signsResult.group);

  // 5. Bâtiments en relief & maisons visitables (avec intérieurs)
  const buildingsResult = buildBuildingsAndHouses({ getGroundHeight });
  rootGroup.add(buildingsResult.group);

  // 6. Végétation, décor urbain/côtier & bateaux
  const propsResult = buildPropsAndVegetation({
    getGroundHeight,
    roadNetwork: roadsResult.roadNetwork,
  });
  rootGroup.add(propsResult.group);

  // 7. Collisions réutilisables (voiture / personnage / murs)
  const colliders = buildCollisions({
    buildingsCatalog: buildingsResult.buildingsCatalog,
    buildingsGroup: buildingsResult.group,
    propColliders: propsResult.propColliders,
    roadNetwork: roadsResult.roadNetwork,
  });

  // 8. Repères / points d'accroche (villes, sorties d'autoroute, maisons visitables, spawns)
  const visitableHouses = buildingsResult.buildingsCatalog
    .filter((b) => b.visitables)
    .map((h) => ({
      id: h.id,
      town: h.town,
      variant: h.variant,
      housePos: { x: h.x, y: h.y, z: h.z },
      yaw: h.yaw,
      entryDoorPos: h.entryPos,
    }));

  const playerSpawns = Object.entries(TOWN_CENTERS).map(([town, center]) => {
    const sx = center.x + 18;
    const sz = center.z + 18;
    return {
      town,
      x: sx,
      y: getGroundHeight(sx, sz) + 0.1,
      z: sz,
    };
  });

  const vehicleAnchorPoints = [
    {
      id: 'spawn_port_marina_avenue',
      town: 'Port Marina',
      x: -135,
      y: getGroundHeight(-135, 580) + 0.15,
      z: 580,
      yaw: Math.PI,
    },
    {
      id: 'spawn_highway_south',
      town: 'Autoroute (Sens Nord)',
      x: 155,
      y: getGroundHeight(155, 420) + 0.15,
      z: 420,
      yaw: Math.PI,
    },
    {
      id: 'spawn_bellevue_coast',
      town: 'Bellevue-sur-Mer',
      x: -155,
      y: getGroundHeight(-155, -350) + 0.15,
      z: -350,
      yaw: Math.PI,
    },
    {
      id: 'spawn_val_des_pins',
      town: 'Val-des-Pins',
      x: 580,
      y: getGroundHeight(580, -470) + 0.15,
      z: -470,
      yaw: Math.PI * 0.5,
    },
  ];

  const landmarks = {
    towns: TOWN_CENTERS,
    highwayExits: roadsResult.roadNetwork.exits,
    visitableHouses,
    playerSpawns,
    vehicleAnchorPoints,
    buildingsCatalog: buildingsResult.buildingsCatalog,
    signsCatalog: signsResult.signsCatalog,
  };

  function dispose() {
    propsResult.dispose();
    buildingsResult.dispose();
    signsResult.dispose();
    roadsResult.dispose();
    terrainResult.dispose();
    if (skyResult) {
      skyResult.dispose();
    }
  }

  return {
    group: rootGroup,
    getGroundHeight,
    colliders,
    landmarks,
    sunLight: skyResult ? skyResult.sunLight : null,
    dispose,
  };
}
