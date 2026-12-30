import * as THREE from 'three';

export const WORLD_SIZE = 2400; // 2400 m x 2400 m (-1200 à +1200)
export const SEA_LEVEL = 0.0;
const WATER_SURFACE_Y = -0.05; // Sous le niveau 0 et sous les semelles de quais/digue pour zéro scintillement

/**
 * Retourne la coordonnée X du trait de côte (y = 0) pour une position Z donnée.
 */
export function getCoastlineX(z) {
  const normalizedZ = z / (WORLD_SIZE * 0.5); // -1 (nord) à +1 (sud)
  const bayCurve = normalizedZ > 0 ? Math.pow(normalizedZ, 1.3) * 240 : normalizedZ * 110;
  const coveWave =
    Math.sin(z * 0.005) * 44 +
    Math.cos(z * 0.0125 + 0.6) * 16 +
    Math.sin(z * 0.024 - 0.4) * 5;
  return -330 + bayCurve + coveWave;
}

/**
 * Indique si une zone côtière correspond à une falaise (nord/coteaux) plutôt qu'à une plage/dunes.
 * Retourne un facteur entre 0 et 1.
 */
export function getCliffFactor(x, z) {
  const coastX = getCoastlineX(z);
  const distFromCoast = x - coastX;

  // Falaise côtière marquée au nord-ouest / coteaux de Bellevue-sur-Mer (-820 < z < -220)
  const northCliffBand =
    smoothstep(-900, -640, z) * (1 - smoothstep(-320, -140, z));
  const nearCoast = 1 - smoothstep(-18, 65, distFromCoast);
  return Math.max(0, Math.min(1, northCliffBand * nearCoast));
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Hauteur du terrain (en mètres, Y vers le haut) en fonction de (x, z).
 * Ancrée à y = 0 au niveau de la mer avec transitions progressives et relief modelé.
 */
export function getGroundHeight(x, z) {
  const coastX = getCoastlineX(z);
  const distFromCoast = x - coastX; // < 0 en mer, > 0 à terre

  if (distFromCoast < 0) {
    // Fond marin progressif sans cassure brutale
    const offshoreDist = Math.abs(distFromCoast);
    const depthCurve = Math.pow(Math.min(1, offshoreDist / 620), 0.82) * 15.5;
    const sandbar =
      Math.sin(offshoreDist * 0.045 + Math.sin(z * 0.01) * 1.5) *
      0.35 *
      (1 - smoothstep(10, 180, offshoreDist));
    const microBed = Math.sin(x * 0.014) * Math.cos(z * 0.012) * 0.25;
    return -depthCurve + sandbar + microBed;
  }

  const cliff = getCliffFactor(x, z);

  // 1. Transition côtière : soit plage + dunes, soit coteau/falaise littorale
  const beachReach = 44;
  const beachT = smoothstep(0, beachReach, distFromCoast);
  const beachHeight = beachT * 2.4;

  // Cordon dunaire doux sur les zones de plage (hors falaises et hors zone portuaire sud)
  const portZoneMask = 1 - smoothstep(260, 480, z);
  const duneEnvelope =
    (1 - cliff) *
    portZoneMask *
    smoothstep(12, 34, distFromCoast) *
    (1 - smoothstep(45, 115, distFromCoast));
  const dunes =
    duneEnvelope *
    (3.2 +
      Math.sin(z * 0.022 + Math.cos(x * 0.015) * 1.4) * 1.6 +
      Math.cos(x * 0.035 - z * 0.018) * 0.7);

  // Escarpement / falaise là où cliff > 0
  const cliffRise =
    cliff *
    smoothstep(-4, 48, distFromCoast) *
    (18.5 + Math.sin(z * 0.028) * 3.2);

  // 2. Relief intérieur : collines, coteaux et plateaux pour les 3 villes
  const inlandBlend = smoothstep(25, 220, distFromCoast);

  // Collines de Bellevue-sur-Mer (nord-ouest / hauteurs côtières)
  const bellevueRidge =
    34 *
      Math.exp(-((x + 30) * (x + 30) + (z + 560) * (z + 560)) / (2 * 340 * 340)) +
    18 *
      Math.exp(-((x - 160) * (x - 160) + (z + 320) * (z + 320)) / (2 * 260 * 260));

  // Massif / coteaux de Val-des-Pins (nord-est / intérieur)
  const valDesPinsMassif =
    54 *
      Math.exp(-((x - 560) * (x - 560) + (z + 520) * (z + 520)) / (2 * 430 * 430)) +
    24 *
      Math.exp(-((x - 760) * (x - 760) + (z + 140) * (z + 140)) / (2 * 310 * 310));

  // Coteau / plateau de Port Marina (sud-est / arrière-port)
  const marinaCoteau =
    14 *
      Math.exp(-((x - 80) * (x - 80) + (z - 540) * (z - 540)) / (2 * 330 * 330));

  // Modelé naturel multi-échelles (collines secondaires + ondulations douces)
  const secondaryHills =
    Math.sin(x * 0.0045 + 0.5) * Math.cos(z * 0.0041 - 0.3) * 7.5 +
    Math.sin(x * 0.011 + z * 0.0085) * 2.1 +
    Math.cos(x * 0.023 - z * 0.019) * 0.65;

  const interiorRelief =
    inlandBlend *
    (5.5 +
      bellevueRidge +
      valDesPinsMassif +
      marinaCoteau +
      secondaryHills * smoothstep(25, 140, distFromCoast));

  return Math.max(-16, beachHeight + dunes + cliffRise + interiorRelief);
}

/**
 * Calcule une couleur de vertex naturelle selon l'altitude, la pente et la proximité de la côte.
 */
function computeVertexColor(x, z, y, slopeY, targetColor) {
  const coastX = getCoastlineX(z);
  const distFromCoast = x - coastX;
  const cliff = getCliffFactor(x, z);

  if (y < -0.3) {
    targetColor.setHex(0x3f6f80); // Fond marin
  } else if (y < 0.45 && distFromCoast < 18) {
    targetColor.setHex(0xc4ab7e); // Sable humide au bord de l'eau
  } else if (distFromCoast >= 0 && distFromCoast < 68 && y < 6.5 && cliff < 0.35) {
    targetColor.setHex(0xe5d2a7); // Plage et dunes de sable clair
  } else if (cliff > 0.25 || slopeY < 0.72) {
    // Parois de falaise ou pentes marquées : roche calcaire/grès clair
    targetColor.setHex(0x8c8376);
  } else if (y < 28) {
    // Pelouse et garrigue côtière
    targetColor.setHex(0x668a4f);
  } else {
    // Hauteurs et coteaux intérieurs
    targetColor.setHex(0x5a7848);
  }
}

/**
 * Construit une digue de protection côtière ancrée profondément dans le sol/fond marin.
 */
function buildSeawall(stoneMat, copingMat) {
  const group = new THREE.Group();
  group.name = 'coastal_seawall';

  // Digue le long de la zone nord-centre de la côte (z de -220 à +180)
  const segments = 40;
  const zStart = -220;
  const zEnd = 180;
  const segLen = (zEnd - zStart) / segments;
  const wallThick = 2.4;
  const topY = 1.65;

  const baseGeo = new THREE.BoxGeometry(wallThick, 1, segLen + 0.08);
  const capGeo = new THREE.BoxGeometry(wallThick + 0.35, 0.22, segLen + 0.1);

  for (let i = 0; i < segments; i += 1) {
    const zMid = zStart + (i + 0.5) * segLen;
    const coastX = getCoastlineX(zMid);
    const xWall = coastX - 2.5;
    const groundY = getGroundHeight(xWall, zMid);

    // Ancrage sous le terrain/fond marin pour éviter tout jour
    const bottomY = Math.min(groundY, -2.5) - 1.0;
    const height = Math.max(1.5, topY - bottomY);

    const bodyMesh = new THREE.Mesh(baseGeo, stoneMat);
    bodyMesh.scale.y = height;
    bodyMesh.position.set(xWall, bottomY + height / 2, zMid);
    bodyMesh.receiveShadow = true;
    bodyMesh.castShadow = false;
    group.add(bodyMesh);

    const capMesh = new THREE.Mesh(capGeo, copingMat);
    capMesh.position.set(xWall, topY + 0.11, zMid);
    capMesh.receiveShadow = true;
    capMesh.castShadow = false;
    group.add(capMesh);
  }

  return group;
}

/**
 * Construit les quais portuaires de Port Marina (sud de la côte) avec semelles ancrées.
 */
function buildPortQuays(quayMat, edgeMat, postMat) {
  const group = new THREE.Group();
  group.name = 'port_marina_quays';

  const quayDeckY = 1.35;
  const quayDeckThick = 0.45;

  // Quai principal le long de la baie sud (z de +320 à +680)
  const zStart = 320;
  const zEnd = 680;
  const quayWidth = 18;
  const segments = 24;
  const segLen = (zEnd - zStart) / segments;

  const pierGeo = new THREE.BoxGeometry(1, 1, segLen + 0.06);
  const deckGeo = new THREE.BoxGeometry(quayWidth, quayDeckThick, segLen + 0.04);
  const curbGeo = new THREE.BoxGeometry(0.45, 0.24, segLen + 0.04);
  const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.45, 8);

  for (let i = 0; i < segments; i += 1) {
    const zMid = zStart + (i + 0.5) * segLen;
    const coastX = getCoastlineX(zMid);
    // Avancée vers la mer tout en restant bien ancrée dans la berge côté est
    const xCenter = coastX - 2.0;
    const xMin = xCenter - quayWidth / 2;
    const xMax = xCenter + quayWidth / 2;

    const minGroundY = Math.min(
      getGroundHeight(xMin, zMid),
      getGroundHeight(xCenter, zMid),
      getGroundHeight(xMax, zMid)
    );
    const pierBottom = Math.min(minGroundY, -3.5) - 1.0;
    const pierHeight = Math.max(1.5, quayDeckY - quayDeckThick - pierBottom);

    // Masse / socle de quai ancré jusqu'au fond
    const pierMesh = new THREE.Mesh(pierGeo, quayMat);
    pierMesh.scale.set(quayWidth - 0.2, pierHeight, 1);
    pierMesh.position.set(xCenter, pierBottom + pierHeight / 2, zMid);
    pierMesh.receiveShadow = true;
    pierMesh.castShadow = false;
    group.add(pierMesh);

    // Dalle supérieure du quai
    const deckMesh = new THREE.Mesh(deckGeo, quayMat);
    deckMesh.position.set(xCenter, quayDeckY - quayDeckThick / 2, zMid);
    deckMesh.receiveShadow = true;
    deckMesh.castShadow = false;
    group.add(deckMesh);

    // Bordure côté mer (xMin)
    const curbMesh = new THREE.Mesh(curbGeo, edgeMat);
    curbMesh.position.set(xMin + 0.22, quayDeckY + 0.12, zMid);
    curbMesh.receiveShadow = true;
    group.add(curbMesh);

    // Borne d'amarrage tous les 3 segments
    if (i % 3 === 1) {
      const postMesh = new THREE.Mesh(postGeo, postMat);
      postMesh.position.set(xMin + 0.65, quayDeckY + 0.22, zMid);
      postMesh.castShadow = false;
      postMesh.receiveShadow = true;
      group.add(postMesh);
    }
  }

  // Jetée / brise-lames secondaire s'avançant en mer à z = 480
  const jettyZ = 480;
  const jettyCoastX = getCoastlineX(jettyZ);
  const jettyLen = 46;
  const jettyW = 6.5;
  const jettyXCenter = jettyCoastX - quayWidth / 2 - jettyLen / 2 + 1.0;

  const jettyGroundY = getGroundHeight(jettyXCenter, jettyZ);
  const jettyBottom = Math.min(jettyGroundY, -4.5) - 1.0;
  const jettyH = quayDeckY - jettyBottom;

  const jettyGeo = new THREE.BoxGeometry(jettyLen, jettyH, jettyW);
  const jettyMesh = new THREE.Mesh(jettyGeo, quayMat);
  jettyMesh.position.set(jettyXCenter, jettyBottom + jettyH / 2, jettyZ);
  jettyMesh.receiveShadow = true;
  jettyMesh.castShadow = false;
  group.add(jettyMesh);

  return group;
}

/**
 * Crée le terrain (surface modelée + socle plein), la digue, les quais et la surface d'eau.
 * Retourne { group, getGroundHeight, dispose }.
 */
export function buildTerrainAndWater({
  size = WORLD_SIZE,
  segments = 320,
} = {}) {
  const group = new THREE.Group();
  group.name = 'world_terrain_and_water';

  // 1. Maillage du terrain
  const terrainGeo = new THREE.PlaneGeometry(size, size, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, getGroundHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const normAttr = terrainGeo.attributes.normal;
  const colors = new Float32Array(posAttr.count * 3);
  const tempColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = posAttr.getY(i);
    const ny = normAttr.getY(i);

    computeVertexColor(x, z, y, ny, tempColor);
    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.0,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'terrain_surface';
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  // 2. Socle fermé sous la carte (aucun trou ni bord ouvert)
  const baseSlabHeight = 24;
  const baseSlabGeo = new THREE.BoxGeometry(size, baseSlabHeight, size);
  const baseSlabMat = new THREE.MeshStandardMaterial({
    color: 0x35474f,
    roughness: 0.95,
    metalness: 0.0,
  });
  const baseSlab = new THREE.Mesh(baseSlabGeo, baseSlabMat);
  baseSlab.name = 'terrain_base_volume';
  baseSlab.position.set(0, -16 - baseSlabHeight / 2, 0);
  baseSlab.receiveShadow = false;
  baseSlab.castShadow = false;
  group.add(baseSlab);

  // 3. Digue côtière et quais portuaires ancrés
  const seawallStoneMat = new THREE.MeshStandardMaterial({
    color: 0x9c9588,
    roughness: 0.88,
    metalness: 0.05,
  });
  const seawallCapMat = new THREE.MeshStandardMaterial({
    color: 0xc8c2b6,
    roughness: 0.78,
    metalness: 0.05,
  });
  const quayMat = new THREE.MeshStandardMaterial({
    color: 0x8f8a80,
    roughness: 0.85,
    metalness: 0.05,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x383e46,
    roughness: 0.55,
    metalness: 0.5,
  });

  const seawall = buildSeawall(seawallStoneMat, seawallCapMat);
  const quays = buildPortQuays(quayMat, seawallCapMat, postMat);
  group.add(seawall);
  group.add(quays);

  // 4. Surface d'eau légère à WATER_SURFACE_Y (-0.05 m)
  const waterGeo = new THREE.PlaneGeometry(size * 1.15, size * 1.15, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshLambertMaterial({
    color: 0x1b7692,
    transparent: true,
    opacity: 0.86,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.name = 'ocean_water_plane';
  waterMesh.position.set(0, WATER_SURFACE_Y, 0);
  waterMesh.receiveShadow = false;
  waterMesh.castShadow = false;
  group.add(waterMesh);

  function dispose() {
    terrainGeo.dispose();
    terrainMat.dispose();
    baseSlabGeo.dispose();
    baseSlabMat.dispose();
    waterGeo.dispose();
    waterMat.dispose();
    seawallStoneMat.dispose();
    seawallCapMat.dispose();
    quayMat.dispose();
    postMat.dispose();
    seawall.traverse((obj) => {
      if (obj.isMesh && obj.geometry) obj.geometry.dispose();
    });
    quays.traverse((obj) => {
      if (obj.isMesh && obj.geometry) obj.geometry.dispose();
    });
  }

  return {
    group,
    getGroundHeight,
    dispose,
  };
}
