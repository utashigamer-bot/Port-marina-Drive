import * as THREE from 'three';

const ROAD_DECK_OFFSET = 0.06; // Légèrement au-dessus du terrain brut pour éviter le z-fighting
const MARKING_OFFSET = 0.025; // Au-dessus du bitume pour éviter le scintillement

/**
 * Évalue une spline 3D en échantillonnant `getGroundHeight(x, z)` et en lissant
 * légèrement la hauteur pour des pentes praticables et sans à-coups.
 */
function sampleSmoothRoadPoints(waypoints2D, getGroundHeight, samplesCount = 180, closed = false) {
  const rawCurvePoints = waypoints2D.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve2D = new THREE.CatmullRomCurve3(rawCurvePoints, closed, 'catmullrom', 0.45);

  const sampled = [];
  for (let i = 0; i <= samplesCount; i += 1) {
    const t = i / samplesCount;
    const pt = curve2D.getPointAt(t);
    const tangent = curve2D.getTangentAt(t);
    const h = getGroundHeight(pt.x, pt.z) + ROAD_DECK_OFFSET;
    sampled.push({
      x: pt.x,
      y: h,
      z: pt.z,
      tx: tangent.x,
      tz: tangent.z,
    });
  }

  // Passe de lissage léger sur Y pour éviter les micro-cassures dues à la grille de terrain
  const smoothRadius = 2;
  const smoothedY = sampled.map((_, idx) => {
    let sum = 0;
    let count = 0;
    for (let k = -smoothRadius; k <= smoothRadius; k += 1) {
      const j = Math.max(0, Math.min(sampled.length - 1, idx + k));
      sum += sampled[j].y;
      count += 1;
    }
    return sum / count;
  });

  return sampled.map((p, idx) => ({ ...p, y: smoothedY[idx] }));
}

/**
 * Construit un ruban routier (BufferGeometry) de largeur `width` avec un socle
 * descendant de `skirtDepth` sous `y` pour épouser parfaitement les collines et coteaux.
 */
function buildRoadRibbonGeometry(points, width, skirtDepth = 3.5) {
  const n = points.length;
  const halfW = width * 0.5;

  // 4 sommets par section transversale :
  // 0: bord gauche haut, 1: bord droit haut, 2: bord gauche bas (socle), 3: bord droit bas (socle)
  const positions = new Float32Array(n * 4 * 3);
  const uvs = new Float32Array(n * 4 * 2);
  const indices = [];

  let accumDist = 0;

  for (let i = 0; i < n; i += 1) {
    if (i > 0) {
      const dx = points[i].x - points[i - 1].x;
      const dz = points[i].z - points[i - 1].z;
      accumDist += Math.hypot(dx, dz);
    }

    // Normale horizontale perpendiculaire à la tangente (tx, tz)
    const len = Math.hypot(points[i].tx, points[i].tz) || 1;
    const tx = points[i].tx / len;
    const tz = points[i].tz / len;
    const nx = -tz;
    const nz = tx;

    const lx = points[i].x + nx * halfW;
    const lz = points[i].z + nz * halfW;
    const rx = points[i].x - nx * halfW;
    const rz = points[i].z - nz * halfW;

    const topY = points[i].y;
    const botY = topY - skirtDepth;

    const baseV = i * 4;
    positions.set([lx, topY, lz], (baseV + 0) * 3);
    positions.set([rx, topY, rz], (baseV + 1) * 3);
    positions.set([lx, botY, lz], (baseV + 2) * 3);
    positions.set([rx, botY, rz], (baseV + 3) * 3);

    const vCoord = accumDist * 0.12;
    uvs.set([0, vCoord], (baseV + 0) * 2);
    uvs.set([1, vCoord], (baseV + 1) * 2);
    uvs.set([0, vCoord], (baseV + 2) * 2);
    uvs.set([1, vCoord], (baseV + 3) * 2);

    if (i < n - 1) {
      const nextV = (i + 1) * 4;
      // Surface supérieure
      indices.push(baseV + 0, nextV + 0, baseV + 1);
      indices.push(baseV + 1, nextV + 0, nextV + 1);

      // Socle gauche (extérieur)
      indices.push(baseV + 2, nextV + 2, baseV + 0);
      indices.push(baseV + 0, nextV + 2, nextV + 0);

      // Socle droit (extérieur)
      indices.push(baseV + 1, nextV + 1, baseV + 3);
      indices.push(baseV + 3, nextV + 1, nextV + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Construit un ruban de marquage ou de bande (sans socle vertical), posé à +MARKING_OFFSET.
 */
function buildStripeRibbonGeometry(points, lateralOffset, stripeWidth, stepStride = 1, dashRatio = 1.0) {
  const positions = [];
  const indices = [];

  const n = points.length;
  for (let i = 0; i < n - 1; i += stepStride) {
    const endIdx = Math.min(n - 1, i + stepStride);
    const pA = points[i];
    const pB = points[endIdx];

    // Si tirets (dashRatio < 1), on garde seulement la première fraction de l'intervalle
    const pEnd =
      dashRatio < 0.999
        ? {
            x: pA.x + (pB.x - pA.x) * dashRatio,
            y: pA.y + (pB.y - pA.y) * dashRatio,
            z: pA.z + (pB.z - pA.z) * dashRatio,
            tx: pA.tx,
            tz: pA.tz,
          }
        : pB;

    const segPts = [pA, pEnd];
    const vStartIndex = positions.length / 3;

    for (let k = 0; k < 2; k += 1) {
      const p = segPts[k];
      const len = Math.hypot(p.tx, p.tz) || 1;
      const nx = -(p.tz / len);
      const nz = p.tx / len;

      const cx = p.x + nx * lateralOffset;
      const cz = p.z + nz * lateralOffset;
      const y = p.y + MARKING_OFFSET;

      const halfS = stripeWidth * 0.5;
      positions.push(cx + nx * halfS, y, cz + nz * halfS);
      positions.push(cx - nx * halfS, y, cz - nz * halfS);
    }

    indices.push(vStartIndex, vStartIndex + 2, vStartIndex + 1);
    indices.push(vStartIndex + 1, vStartIndex + 2, vStartIndex + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ajoute des glissières ou murets en vrai volume le long d'une suite de points échantillonnés.
 */
function buildBarrierAlongPoints(points, lateralOffset, width, height, material, step = 2) {
  const group = new THREE.Group();
  const boxGeo = new THREE.BoxGeometry(width, height, 1);

  for (let i = 0; i < points.length - step; i += step) {
    const p1 = points[i];
    const p2 = points[i + step];
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.1) continue;

    const len = Math.hypot(p1.tx, p1.tz) || 1;
    const nx = -(p1.tz / len);
    const nz = p1.tx / len;

    const mx = (p1.x + p2.x) * 0.5 + nx * lateralOffset;
    const mz = (p1.z + p2.z) * 0.5 + nz * lateralOffset;
    const my = (p1.y + p2.y) * 0.5;

    // Ancrage de 0.35 m sous le niveau route pour éviter tout jour en pente
    const totalH = height + 0.35;
    const mesh = new THREE.Mesh(boxGeo, material);
    mesh.scale.set(1, totalH, segLen + 0.08);
    mesh.position.set(mx, my - 0.35 + totalH * 0.5, mz);
    mesh.rotation.y = Math.atan2(dx, dz);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    group.add(mesh);
  }

  return group;
}

/**
 * Ajoute un passage piéton transversal en léger relief à une position/cap donné.
 */
function buildCrosswalk(x, y, z, yaw, roadWidth, stripeMat) {
  const cwGroup = new THREE.Group();
  cwGroup.position.set(x, y + MARKING_OFFSET, z);
  cwGroup.rotation.y = yaw;

  const barCount = Math.max(4, Math.floor(roadWidth / 0.85));
  const barGeo = new THREE.BoxGeometry(0.42, 0.015, 2.2);
  const span = roadWidth - 1.2;

  for (let i = 0; i < barCount; i += 1) {
    const offsetX = -span * 0.5 + (i / Math.max(1, barCount - 1)) * span;
    const bar = new THREE.Mesh(barGeo, stripeMat);
    bar.position.set(offsetX, 0.0075, 0);
    bar.receiveShadow = true;
    bar.castShadow = false;
    cwGroup.add(bar);
  }

  return cwGroup;
}

/**
 * Construit le réseau routier complet :
 * - Autoroute 2x2 voies nord-sud avec terre-plein central, murets/glissières et 3 sorties
 *   (Sortie 1 Port Marina, Sortie 2 Bellevue-sur-Mer, Sortie 3 Val-des-Pins)
 * - Routes urbaines et côtières avec trottoirs/bordures et passages piétons.
 *
 * Retourne { group, roadNetwork, dispose }.
 */
export function buildRoadsAndHighway({ getGroundHeight }) {
  if (typeof getGroundHeight !== 'function') {
    throw new Error('buildRoadsAndHighway requiert la fonction getGroundHeight(x, z).');
  }

  const group = new THREE.Group();
  group.name = 'world_roads_and_highway';

  // Matériaux partagés légers
  const highwayAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x343940,
    roughness: 0.86,
    metalness: 0.05,
  });
  const cityRoadAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x3e444c,
    roughness: 0.88,
    metalness: 0.04,
  });
  const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf2f4f7 });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xe6b83a });
  const medianMat = new THREE.MeshStandardMaterial({
    color: 0x6b8852,
    roughness: 0.9,
    metalness: 0.0,
  });
  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0xb5b9be,
    roughness: 0.55,
    metalness: 0.45,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xc5c0b6,
    roughness: 0.82,
    metalness: 0.05,
  });

  const geometriesToDispose = [];
  function trackGeo(g) {
    geometriesToDispose.push(g);
    return g;
  }

  // --- 1. AUTOROUTE 2x2 VOIES (axe principal de z = +1050 à z = -1050) ---
  // Chaque chaussée fait 7.6 m de large (2 voies de ~3.8 m), séparées par un terre-plein de 3.2 m
  const highwaySpine = sampleSmoothRoadPoints(
    [
      [140, 1060],
      [155, 580],
      [120, 120],
      [170, -360],
      [230, -820],
      [260, -1060],
    ],
    getGroundHeight,
    220,
    false
  );

  const laneSeparation = 5.4; // Centre de chaque sens à +-5.4 m de l'axe central
  const carriageWidth = 7.4;

  const northBoundPts = highwaySpine.map((p) => {
    const len = Math.hypot(p.tx, p.tz) || 1;
    const nx = -(p.tz / len);
    const nz = p.tx / len;
    return { ...p, x: p.x - nx * laneSeparation, z: p.z - nz * laneSeparation };
  });

  const southBoundPts = highwaySpine.map((p) => {
    const len = Math.hypot(p.tx, p.tz) || 1;
    const nx = -(p.tz / len);
    const nz = p.tx / len;
    return { ...p, x: p.x + nx * laneSeparation, z: p.z + nz * laneSeparation };
  });

  // Chaussées + socles
  group.add(
    new THREE.Mesh(
      trackGeo(buildRoadRibbonGeometry(northBoundPts, carriageWidth, 4.0)),
      highwayAsphaltMat
    )
  );
  group.add(
    new THREE.Mesh(
      trackGeo(buildRoadRibbonGeometry(southBoundPts, carriageWidth, 4.0)),
      highwayAsphaltMat
    )
  );

  // Terre-plein central en volume (herbe + muret central)
  group.add(
    new THREE.Mesh(
      trackGeo(buildRoadRibbonGeometry(highwaySpine, 2.8, 1.5)),
      medianMat
    )
  );
  group.add(buildBarrierAlongPoints(highwaySpine, 0, 0.36, 0.72, barrierMat, 3));

  // Glissières extérieures de sécurité sur l'autoroute
  group.add(buildBarrierAlongPoints(northBoundPts, -carriageWidth * 0.5 - 0.25, 0.25, 0.65, barrierMat, 3));
  group.add(buildBarrierAlongPoints(southBoundPts, carriageWidth * 0.5 + 0.25, 0.25, 0.65, barrierMat, 3));

  // Marquages d'autoroute : lignes de rive blanches + ligne pointillée centrale
  [northBoundPts, southBoundPts].forEach((pts) => {
    group.add(
      new THREE.Mesh(trackGeo(buildStripeRibbonGeometry(pts, -3.4, 0.16, 1, 1.0)), whiteLineMat),
      new THREE.Mesh(trackGeo(buildStripeRibbonGeometry(pts, 3.4, 0.16, 1, 1.0)), whiteLineMat),
      new THREE.Mesh(trackGeo(buildStripeRibbonGeometry(pts, 0, 0.14, 3, 0.45)), whiteLineMat)
    );
  });

  // --- 2. LES 3 SORTIES D'AUTOROUTE (Sortie + Entrée) ---
  const exits = [
    {
      id: 'exit_1_port_marina',
      name: 'Sortie 1 — Port Marina',
      town: 'Port Marina',
      highwayZ: 540,
      targetTownPos: [-110, 560],
    },
    {
      id: 'exit_2_bellevue',
      name: 'Sortie 2 — Bellevue-sur-Mer',
      town: 'Bellevue-sur-Mer',
      highwayZ: -120,
      targetTownPos: [-130, -340],
    },
    {
      id: 'exit_3_val_des_pins',
      name: 'Sortie 3 — Val-des-Pins',
      town: 'Val-des-Pins',
      highwayZ: -640,
      targetTownPos: [560, -480],
    },
  ];

  const rampJunctions = [];

  exits.forEach((ex) => {
    // Trouve le point d'autoroute le plus proche de ex.highwayZ
    let anchor = highwaySpine[0];
    let bestDz = Infinity;
    for (const pt of highwaySpine) {
      const d = Math.abs(pt.z - ex.highwayZ);
      if (d < bestDz) {
        bestDz = d;
        anchor = pt;
      }
    }

    const [tx, tz] = ex.targetTownPos;
    const dirToTownX = tx - anchor.x;
    const dirToTownZ = tz - anchor.z;
    const distToTown = Math.hypot(dirToTownX, dirToTownZ) || 1;
    const ux = dirToTownX / distToTown;
    const uz = dirToTownZ / distToTown;

    // Bretelle de sortie (quitte l'autoroute vers la ville)
    const exitPts = sampleSmoothRoadPoints(
      [
        [anchor.x, anchor.z + 45],
        [anchor.x + ux * 55, anchor.z + uz * 45 + 15],
        [anchor.x + ux * 135, anchor.z + uz * 105],
        [tx, tz],
      ],
      getGroundHeight,
      64,
      false
    );

    // Bretelle d'entrée (rejoint l'autoroute un peu plus loin)
    const entryPts = sampleSmoothRoadPoints(
      [
        [tx + uz * 28, tz - ux * 28],
        [anchor.x + ux * 135 + uz * 18, anchor.z + uz * 105 - ux * 18],
        [anchor.x + ux * 55 + uz * 10, anchor.z + uz * 45 - 65],
        [anchor.x, anchor.z - 75],
      ],
      getGroundHeight,
      64,
      false
    );

    group.add(
      new THREE.Mesh(trackGeo(buildRoadRibbonGeometry(exitPts, 6.2, 3.5)), cityRoadAsphaltMat),
      new THREE.Mesh(trackGeo(buildRoadRibbonGeometry(entryPts, 6.2, 3.5)), cityRoadAsphaltMat),
      new THREE.Mesh(trackGeo(buildStripeRibbonGeometry(exitPts, 0, 0.14, 1, 1.0)), whiteLineMat),
      new THREE.Mesh(trackGeo(buildStripeRibbonGeometry(entryPts, 0, 0.14, 1, 1.0)), whiteLineMat)
    );

    const endPt = exitPts[exitPts.length - 1];
    rampJunctions.push({
      id: ex.id,
      name: ex.name,
      town: ex.town,
      x: endPt.x,
      y: endPt.y,
      z: endPt.z,
    });
  });

  // --- 3. RÉSEAU ROUTIER URBAIN & CÔTIER RELIANT LES 3 VILLES ---
  const townRoutes = [
    // Port Marina (sud / front de mer & port)
    {
      name: 'route_port_marina_boulevard',
      width: 9.2,
      waypoints: [
        [-240, 740],
        [-140, 620],
        [-110, 560],
        [-170, 420],
        [-250, 260],
      ],
      cityStyle: true,
    },
    // Liaison côtière vers Bellevue-sur-Mer
    {
      name: 'route_cotiere_bellevue',
      width: 8.6,
      waypoints: [
        [-250, 260],
        [-230, -40],
        [-180, -240],
        [-130, -340],
        [-90, -560],
      ],
      cityStyle: true,
    },
    // Liaison intérieure / coteaux vers Val-des-Pins
    {
      name: 'route_val_des_pins_est',
      width: 8.8,
      waypoints: [
        [170, -360],
        [360, -420],
        [560, -480],
        [740, -520],
        [820, -280],
      ],
      cityStyle: true,
    },
    // Transversale sud-est (reliant Port Marina à l'axe est)
    {
      name: 'route_transversale_sud',
      width: 8.4,
      waypoints: [
        [-110, 560],
        [60, 550],
        [290, 530],
        [540, 460],
        [680, 180],
      ],
      cityStyle: false,
    },
  ];

  const crosswalks = [];

  townRoutes.forEach((rt) => {
    const pts = sampleSmoothRoadPoints(rt.waypoints, getGroundHeight, 120, false);

    group.add(
      new THREE.Mesh(
        trackGeo(buildRoadRibbonGeometry(pts, rt.width, 3.8)),
        cityRoadAsphaltMat
      ),
      // Axe central jaune
      new THREE.Mesh(
        trackGeo(buildStripeRibbonGeometry(pts, 0, 0.14, 2, 0.55)),
        yellowLineMat
      ),
      // Bords blancs
      new THREE.Mesh(
        trackGeo(buildStripeRibbonGeometry(pts, -rt.width * 0.5 + 0.35, 0.14, 1, 1.0)),
        whiteLineMat
      ),
      new THREE.Mesh(
        trackGeo(buildStripeRibbonGeometry(pts, rt.width * 0.5 - 0.35, 0.14, 1, 1.0)),
        whiteLineMat
      )
    );

    // Trottoirs et bordures en volume en zone urbaine
    if (rt.cityStyle) {
      group.add(
        buildBarrierAlongPoints(pts, -rt.width * 0.5 - 0.85, 1.7, 0.16, curbMat, 2),
        buildBarrierAlongPoints(pts, rt.width * 0.5 + 0.85, 1.7, 0.16, curbMat, 2)
      );
    }

    // Passages piétons sur des points clés (milieu et extrémités internes)
    [0.25, 0.5, 0.75].forEach((frac) => {
      const idx = Math.min(pts.length - 1, Math.floor(pts.length * frac));
      const p = pts[idx];
      const yaw = Math.atan2(p.tx, p.tz);
      const cw = buildCrosswalk(p.x, p.y, p.z, yaw, rt.width - 0.5, whiteLineMat);
      group.add(cw);
      crosswalks.push({ x: p.x, y: p.y, z: p.z, road: rt.name });
    });
  });

  const roadNetwork = {
    highwaySpine,
    exits: rampJunctions,
    crosswalks,
  };

  function dispose() {
    geometriesToDispose.forEach((g) => g.dispose());
    highwayAsphaltMat.dispose();
    cityRoadAsphaltMat.dispose();
    whiteLineMat.dispose();
    yellowLineMat.dispose();
    medianMat.dispose();
    barrierMat.dispose();
    curbMat.dispose();
    group.traverse((obj) => {
      if (obj.isMesh && obj.geometry && !geometriesToDispose.includes(obj.geometry)) {
        obj.geometry.dispose();
      }
    });
  }

  return {
    group,
    roadNetwork,
    dispose,
  };
}
