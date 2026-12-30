import * as THREE from 'three';
import { getCoastlineX } from './terrainAndWater.js';

function makeBox(sx, sy, sz, cx, cy, cz, material, name) {
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, cy, cz);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  return mesh;
}

function makeCylinder(rTop, rBot, height, radialSegments, cx, cy, cz, material, name) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, cy, cz);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  return mesh;
}

/**
 * Vérifie grossièrement si (x, z) est proche de l'axe de l'autoroute ou d'un point de sortie
 * afin de garder les chaussées dégagées.
 */
function isNearHighwayOrRoad(x, z, roadNetwork, minClearance = 13) {
  if (roadNetwork && Array.isArray(roadNetwork.highwaySpine)) {
    for (let i = 0; i < roadNetwork.highwaySpine.length; i += 2) {
      const p = roadNetwork.highwaySpine[i];
      if (Math.hypot(x - p.x, z - p.z) < minClearance + 8) {
        return true;
      }
    }
  }
  if (roadNetwork && Array.isArray(roadNetwork.exits)) {
    for (const ex of roadNetwork.exits) {
      if (Math.hypot(x - ex.x, z - ex.z) < minClearance + 10) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Construit un arbre feuillu ou pin en vrai volume, ancré sous `groundY`.
 */
function buildTree(x, z, groundY, scale, isPine, trunkMat, foliageMat, name) {
  const tree = new THREE.Group();
  tree.name = name;
  tree.position.set(x, 0, z);

  const anchor = 0.55 * scale;
  const trunkH = (isPine ? 3.4 : 2.5) * scale;
  const bottomY = groundY - anchor;
  const totalTrunkH = trunkH + anchor;

  tree.add(
    makeCylinder(
      0.14 * scale,
      0.22 * scale,
      totalTrunkH,
      7,
      0,
      bottomY + totalTrunkH * 0.5,
      0,
      trunkMat,
      `${name}_trunk`
    )
  );

  const topBaseY = groundY + trunkH;
  if (isPine) {
    // 3 cônes superposés pour un pin / cyprès de Val-des-Pins
    const tiers = [
      { r: 1.55 * scale, h: 2.1 * scale, yOff: 0.4 * scale },
      { r: 1.18 * scale, h: 1.9 * scale, yOff: 1.55 * scale },
      { r: 0.78 * scale, h: 1.6 * scale, yOff: 2.55 * scale },
    ];
    tiers.forEach((t, idx) => {
      tree.add(
        makeCylinder(
          0.06 * scale,
          t.r,
          t.h,
          8,
          0,
          topBaseY + t.yOff,
          0,
          foliageMat,
          `${name}_cone_${idx}`
        )
      );
    });
  } else {
    // Couronne feuillue en volumes imbriqués
    tree.add(
      makeBox(2.2 * scale, 1.7 * scale, 2.2 * scale, 0, topBaseY + 0.85 * scale, 0, foliageMat, `${name}_crown_main`),
      makeBox(1.5 * scale, 1.2 * scale, 1.5 * scale, 0.55 * scale, topBaseY + 0.65 * scale, 0.35 * scale, foliageMat, `${name}_crown_sub1`),
      makeBox(1.4 * scale, 1.15 * scale, 1.4 * scale, -0.5 * scale, topBaseY + 0.7 * scale, -0.3 * scale, foliageMat, `${name}_crown_sub2`)
    );
  }

  return tree;
}

/**
 * Construit un palmier côtier en vrai volume (tronc segmenté + palmes).
 */
function buildPalmTree(x, z, groundY, scale, leanX, leanZ, trunkMat, frondMat, name) {
  const palm = new THREE.Group();
  palm.name = name;
  palm.position.set(x, 0, z);

  const segments = 5;
  const segH = 1.05 * scale;
  let curX = 0;
  let curY = groundY - 0.45 * scale;
  let curZ = 0;

  for (let i = 0; i < segments; i += 1) {
    const frac = (i + 1) / segments;
    const nextX = leanX * frac * frac;
    const nextZ = leanZ * frac * frac;
    const nextY = groundY + (i + 1) * segH;

    const rBot = (0.24 - i * 0.022) * scale;
    const rTop = (0.21 - i * 0.022) * scale;
    const h = Math.max(0.4, nextY - curY);

    palm.add(
      makeCylinder(
        rTop,
        rBot,
        h,
        7,
        (curX + nextX) * 0.5,
        curY + h * 0.5,
        (curZ + nextZ) * 0.5,
        trunkMat,
        `${name}_seg_${i}`
      )
    );

    curX = nextX;
    curY = nextY;
    curZ = nextZ;
  }

  // 6 palmes rayonnantes en volume au sommet
  const frondCount = 6;
  for (let f = 0; f < frondCount; f += 1) {
    const angle = (f / frondCount) * Math.PI * 2;
    const frond = makeBox(1.75 * scale, 0.07 * scale, 0.36 * scale, 0, 0, 0, frondMat, `${name}_frond_${f}`);
    frond.position.set(
      curX + Math.cos(angle) * 0.72 * scale,
      curY + 0.08 * scale,
      curZ + Math.sin(angle) * 0.72 * scale
    );
    frond.rotation.y = -angle;
    frond.rotation.z = -0.28;
    palm.add(frond);
  }

  return palm;
}

/**
 * Construit un buisson ancré au sol.
 */
function buildBush(x, z, groundY, scale, bushMat, name) {
  const bush = new THREE.Group();
  bush.name = name;
  bush.position.set(x, 0, z);
  const baseY = groundY - 0.15;

  bush.add(
    makeBox(1.1 * scale, 0.75 * scale, 1.0 * scale, 0, baseY + 0.375 * scale, 0, bushMat, `${name}_b0`),
    makeBox(0.75 * scale, 0.55 * scale, 0.75 * scale, 0.38 * scale, baseY + 0.275 * scale, 0.15 * scale, bushMat, `${name}_b1`)
  );
  return bush;
}

/**
 * Construit un lampadaire urbain / côtier ancré sous `groundY`.
 */
function buildStreetLamp(x, z, groundY, yaw, poleMat, lampMat, name) {
  const lamp = new THREE.Group();
  lamp.name = name;
  lamp.position.set(x, 0, z);
  lamp.rotation.y = yaw;

  const bottomY = groundY - 0.4;
  const topY = groundY + 4.4;
  const h = topY - bottomY;

  lamp.add(
    makeCylinder(0.055, 0.085, h, 8, 0, bottomY + h * 0.5, 0, poleMat, `${name}_pole`),
    makeBox(0.65, 0.07, 0.14, 0.28, topY, 0, poleMat, `${name}_arm`),
    makeBox(0.28, 0.06, 0.16, 0.52, topY - 0.04, 0, lampMat, `${name}_bulb`)
  );
  return lamp;
}

/**
 * Construit un banc public ancré sous `groundY`.
 */
function buildBench(x, z, groundY, yaw, woodMat, metalMat, name) {
  const bench = new THREE.Group();
  bench.name = name;
  bench.position.set(x, 0, z);
  bench.rotation.y = yaw;

  const bottomY = groundY - 0.12;
  const seatY = groundY + 0.44;
  const legH = seatY - bottomY;

  [-0.65, 0.65].forEach((lx, idx) => {
    bench.add(
      makeBox(0.08, legH, 0.42, lx, bottomY + legH * 0.5, 0, metalMat, `${name}_leg_${idx}`),
      makeBox(0.07, 0.42, 0.07, lx, seatY + 0.22, -0.18, metalMat, `${name}_back_post_${idx}`)
    );
  });

  bench.add(
    makeBox(1.65, 0.06, 0.46, 0, seatY, 0, woodMat, `${name}_seat`),
    makeBox(1.65, 0.26, 0.05, 0, seatY + 0.28, -0.19, woodMat, `${name}_backrest`)
  );
  return bench;
}

/**
 * Construit un muret bas ancré sous `groundY`.
 */
function buildLowWall(x, z, groundY, length, yaw, wallMat, capMat, name) {
  const wall = new THREE.Group();
  wall.name = name;
  wall.position.set(x, 0, z);
  wall.rotation.y = yaw;

  const bottomY = groundY - 0.45;
  const topY = groundY + 0.75;
  const h = topY - bottomY;

  wall.add(
    makeBox(length, h, 0.34, 0, bottomY + h * 0.5, 0, wallMat, `${name}_body`),
    makeBox(length + 0.08, 0.08, 0.42, 0, topY + 0.04, 0, capMat, `${name}_cap`)
  );
  return wall;
}

/**
 * Construit une poubelle urbaine ancrée sous `groundY`.
 */
function buildTrashBin(x, z, groundY, binMat, lidMat, name) {
  const bin = new THREE.Group();
  bin.name = name;
  bin.position.set(x, 0, z);

  const bottomY = groundY - 0.08;
  const topY = groundY + 0.85;
  const h = topY - bottomY;

  bin.add(
    makeCylinder(0.26, 0.22, h, 10, 0, bottomY + h * 0.5, 0, binMat, `${name}_body`),
    makeCylinder(0.28, 0.28, 0.08, 10, 0, topY + 0.04, 0, lidMat, `${name}_lid`)
  );
  return bin;
}

/**
 * Construit un arrêt de bus (abri vitré léger + poteau + banc) ancré sous `groundY`.
 */
function buildBusStop(x, z, groundY, yaw, frameMat, glassMat, seatMat, name) {
  const stop = new THREE.Group();
  stop.name = name;
  stop.position.set(x, 0, z);
  stop.rotation.y = yaw;

  const bottomY = groundY - 0.25;
  const roofY = groundY + 2.45;
  const postH = roofY - bottomY;

  // 3 poteaux arrière + toit
  [-1.35, 0, 1.35].forEach((px, idx) => {
    stop.add(
      makeBox(0.09, postH, 0.09, px, bottomY + postH * 0.5, -0.65, frameMat, `${name}_post_${idx}`)
    );
  });
  stop.add(
    makeBox(2.95, 0.12, 1.55, 0, roofY + 0.06, 0, frameMat, `${name}_roof`),
    makeBox(2.7, 1.65, 0.03, 0, groundY + 1.15, -0.65, glassMat, `${name}_back_glass`),
    makeBox(1.8, 0.06, 0.42, 0, groundY + 0.44, -0.35, seatMat, `${name}_seat`)
  );
  return stop;
}

/**
 * Construit un bateau de plaisance amarré sur l'eau (niveau eau à y = -0.05).
 */
function buildPleasureBoat(x, z, yaw, scale, hullMat, deckMat, cabinMat, name) {
  const boat = new THREE.Group();
  boat.name = name;
  boat.position.set(x, -0.05, z);
  boat.rotation.y = yaw;

  const l = 6.8 * scale;
  const w = 2.2 * scale;

  // Coque partiellement immergée (-0.35 à +0.55 m relatif à l'eau)
  boat.add(
    makeBox(w, 0.9 * scale, l, 0, 0.1 * scale, 0, hullMat, `${name}_hull`),
    makeBox(w * 0.94, 0.12 * scale, l * 0.94, 0, 0.58 * scale, 0, deckMat, `${name}_deck`),
    makeBox(w * 0.62, 0.72 * scale, l * 0.36, 0, 0.96 * scale, -0.2 * scale, cabinMat, `${name}_cabin`),
    makeCylinder(0.03 * scale, 0.03 * scale, 3.6 * scale, 6, 0, 2.3 * scale, 0.4 * scale, deckMat, `${name}_mast`)
  );
  return boat;
}

/**
 * Construit la végétation, le mobilier urbain/côtier et les bateaux du port.
 * Retourne { group, propColliders, dispose }.
 */
export function buildPropsAndVegetation({ getGroundHeight, roadNetwork = null }) {
  if (typeof getGroundHeight !== 'function') {
    throw new Error('buildPropsAndVegetation requiert la fonction getGroundHeight(x, z).');
  }

  const group = new THREE.Group();
  group.name = 'world_props_and_vegetation';

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4e34, roughness: 0.9, metalness: 0.0 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x8a6d4b, roughness: 0.88, metalness: 0.0 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x4f7c3c, roughness: 0.85, metalness: 0.0 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x3b6335, roughness: 0.88, metalness: 0.0 });
  const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x5c8f3d, roughness: 0.8, metalness: 0.0 });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x568242, roughness: 0.88, metalness: 0.0 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b414a, roughness: 0.45, metalness: 0.65 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });
  const woodBenchMat = new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.75, metalness: 0.05 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xcbc4b6, roughness: 0.85, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeff8,
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.35,
  });
  const boatHullMat = new THREE.MeshStandardMaterial({ color: 0x285575, roughness: 0.45, metalness: 0.15 });
  const boatDeckMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.6, metalness: 0.05 });

  const allMats = [
    trunkMat,
    palmTrunkMat,
    foliageMat,
    pineMat,
    palmFrondMat,
    bushMat,
    poleMat,
    lampBulbMat,
    woodBenchMat,
    wallMat,
    glassMat,
    boatHullMat,
    boatDeckMat,
  ];

  const propColliders = [];

  // --- 1. PALMIERS PRÈS DE LA CÔTE & ARBRES / BUSHES ---
  const palmCoords = [
    [-275, 340, 1.15, 0.5, 0.2],
    [-265, 210, 1.0, -0.4, 0.3],
    [-255, 90, 1.2, 0.45, -0.2],
    [-245, -140, 1.05, 0.3, 0.4],
    [-195, 580, 1.1, -0.35, 0.25],
    [-125, 695, 1.0, 0.4, -0.3],
  ];

  palmCoords.forEach(([px, pz, sc, lx, lz], idx) => {
    if (isNearHighwayOrRoad(px, pz, roadNetwork, 10)) return;
    const gy = getGroundHeight(px, pz);
    if (gy < 0.2) return;
    group.add(buildPalmTree(px, pz, gy, sc, lx, lz, palmTrunkMat, palmFrondMat, `palm_${idx}`));
    propColliders.push({
      id: `palm_${idx}`,
      kind: 'cylinder',
      x: px,
      z: pz,
      radius: 0.35 * sc,
      height: 5.0 * sc,
    });
  });

  // Arbres feuillus et pins (notamment autour de Bellevue-sur-Mer et Val-des-Pins)
  const treeSpecs = [
    [-175, -310, 1.15, false],
    [-100, -490, 1.2, false],
    [-65, -365, 1.0, false],
    [485, -420, 1.25, true],
    [545, -595, 1.3, true],
    [680, -590, 1.2, true],
    [755, -340, 1.15, true],
    [580, -340, 1.05, false],
    [-55, 515, 1.1, false],
    [-165, 410, 1.0, false],
  ];

  treeSpecs.forEach(([tx, tz, sc, pine], idx) => {
    if (isNearHighwayOrRoad(tx, tz, roadNetwork, 12)) return;
    const gy = getGroundHeight(tx, tz);
    if (gy < 0.5) return;
    group.add(buildTree(tx, tz, gy, sc, pine, trunkMat, pine ? pineMat : foliageMat, `tree_${idx}`));
    propColliders.push({
      id: `tree_${idx}`,
      kind: 'cylinder',
      x: tx,
      z: tz,
      radius: 0.4 * sc,
      height: 4.5 * sc,
    });
  });

  // Buissons
  const bushCoords = [
    [-210, 440, 1.0],
    [-130, 480, 1.1],
    [-150, -355, 1.0],
    [-95, -410, 1.15],
    [525, -455, 1.1],
    [645, -445, 1.0],
  ];
  bushCoords.forEach(([bx, bz, sc], idx) => {
    if (isNearHighwayOrRoad(bx, bz, roadNetwork, 10)) return;
    const gy = getGroundHeight(bx, bz);
    if (gy < 0.5) return;
    group.add(buildBush(bx, bz, gy, sc, bushMat, `bush_${idx}`));
  });

  // --- 2. LAMPADAIRES, BANCS, MURETS, POUBELLES & ARRÊTS DE BUS ---
  const lampSpots = [
    [-125, 575, 0],
    [-165, 470, 0.2],
    [-225, 120, 0],
    [-145, -320, 0.2],
    [535, -495, -0.3],
    [655, -495, -0.3],
  ];

  lampSpots.forEach(([lx, lz, yaw], idx) => {
    const gy = getGroundHeight(lx, lz);
    if (gy < 0.2) return;
    group.add(buildStreetLamp(lx, lz, gy, yaw, poleMat, lampBulbMat, `street_lamp_${idx}`));
    propColliders.push({
      id: `street_lamp_${idx}`,
      kind: 'cylinder',
      x: lx,
      z: lz,
      radius: 0.22,
      height: 4.5,
    });
  });

  // Bancs et poubelles
  const benches = [
    [-155, 535, 0.3],
    [-135, -365, 0.2],
    [575, -450, -0.2],
  ];
  benches.forEach(([bx, bz, yaw], idx) => {
    const gy = getGroundHeight(bx, bz);
    if (gy < 0.3) return;
    group.add(
      buildBench(bx, bz, gy, yaw, woodBenchMat, poleMat, `bench_${idx}`),
      buildTrashBin(bx + 1.25, bz + 0.35, gy, poleMat, woodBenchMat, `trash_bin_${idx}`)
    );
  });

  // Murets bas côtiers / urbains
  const lowWalls = [
    [-235, 220, 6.0, 0.15],
    [-215, -190, 5.5, 0.2],
    [505, -430, 5.0, -0.25],
  ];
  lowWalls.forEach(([wx, wz, len, yaw], idx) => {
    const gy = getGroundHeight(wx, wz);
    if (gy < 0.3) return;
    group.add(buildLowWall(wx, wz, gy, len, yaw, wallMat, woodBenchMat, `low_wall_${idx}`));
    propColliders.push({
      id: `low_wall_${idx}`,
      kind: 'box',
      x: wx,
      y: gy + 0.35,
      z: wz,
      width: len,
      height: 1.1,
      depth: 0.45,
      yaw,
    });
  });

  // Arrêts de bus dans les 3 villes
  const busStops = [
    { x: -122, z: 595, yaw: -0.4, name: 'bus_stop_port_marina' },
    { x: -142, z: -305, yaw: -0.3, name: 'bus_stop_bellevue' },
    { x: 545, z: -445, yaw: 0.3, name: 'bus_stop_val_des_pins' },
  ];
  busStops.forEach((bs) => {
    const gy = getGroundHeight(bs.x, bs.z);
    if (gy < 0.3) return;
    group.add(buildBusStop(bs.x, bs.z, gy, bs.yaw, poleMat, glassMat, woodBenchMat, bs.name));
  });

  // --- 3. BATEAUX AU PORT DE PLAISANCE (PORT MARINA) ---
  const boatZList = [395, 455, 535, 605];
  boatZList.forEach((bz, idx) => {
    const coastX = getCoastlineX(bz);
    // Positionné dans la baie devant le quai (vers -X), sans toucher la terre ni le quai
    const bx = coastX - 24 - (idx % 2) * 5;
    group.add(
      buildPleasureBoat(bx, bz, idx % 2 === 0 ? 0.12 : -0.08, 1.0, boatHullMat, boatDeckMat, boatDeckMat, `marina_boat_${idx}`)
    );
    propColliders.push({
      id: `marina_boat_${idx}`,
      kind: 'box',
      x: bx,
      y: 0.35,
      z: bz,
      width: 2.4,
      height: 1.5,
      depth: 7.0,
      yaw: idx % 2 === 0 ? 0.12 : -0.08,
    });
  });

  function dispose() {
    allMats.forEach((m) => m.dispose());
    group.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        obj.geometry.dispose();
      }
    });
  }

  return {
    group,
    propColliders,
    dispose,
  };
}
