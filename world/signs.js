import * as THREE from 'three';

export const TOWN_CENTERS = {
  'Port Marina': { x: -150, z: 540 },
  'Bellevue-sur-Mer': { x: -160, z: -380 },
  'Val-des-Pins': { x: 600, z: -460 },
};

/**
 * Formate une distance en mètres en chaîne lisible ("450 m" ou "1,2 km").
 */
export function formatDistance(meters) {
  if (meters < 1000) {
    return `${Math.round(meters / 10) * 10} m`;
  }
  const km = (meters / 1000).toFixed(1).replace('.', ',');
  return `${km} km`;
}

/**
 * Calcule la distance euclidienne 2D entre deux points (en mètres).
 */
export function distanceMeters(x1, z1, x2, z2) {
  return Math.hypot(x2 - x1, z2 - z1);
}

/**
 * Crée une texture CanvasTexture nette pour un panneau rectangulaire.
 */
function createSignTexture({
  widthPx = 512,
  heightPx = 256,
  bgColor = '#1b5e38',
  borderColor = '#f4f6f8',
  textColor = '#ffffff',
  headerText = '',
  lines = [],
  headerBg = null,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');

  // Fond principal
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Bandeau supérieur optionnel (ex. "SORTIE 1" ou "ENTRÉE")
  let bodyTop = 18;
  if (headerText) {
    const headerH = Math.round(heightPx * 0.25);
    ctx.fillStyle = headerBg || 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(10, 10, widthPx - 20, headerH);
    ctx.fillStyle = textColor;
    ctx.font = `bold ${Math.round(headerH * 0.58)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(headerText, widthPx * 0.5, 10 + headerH * 0.5);
    bodyTop = 10 + headerH + 10;
  }

  // Bordure intérieure
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, widthPx - 28, heightPx - 28);

  // Lignes de texte (ex. nom de ville + distance)
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const bodyHeight = heightPx - bodyTop - 16;
  const count = Math.max(1, lines.length);
  const rowH = bodyHeight / count;

  lines.forEach((line, idx) => {
    const y = bodyTop + rowH * (idx + 0.5);
    const fontSize =
      typeof line.size === 'number'
        ? line.size
        : Math.min(Math.round(rowH * 0.56), Math.round(widthPx / Math.max(8, line.text.length * 0.62)));
    ctx.font = `${line.weight || 'bold'} ${fontSize}px system-ui, sans-serif`;
    ctx.fillText(line.text, widthPx * 0.5, y);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crée la texture d'un panneau rond de limitation de vitesse (ex. "110", "50", "70").
 */
function createSpeedLimitTexture(speedValue) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8f9fa';
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.46, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#c92a2a';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.41, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#181b20';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(speedValue), size * 0.5, size * 0.53);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crée la texture d'un panneau octogonal STOP.
 */
function createStopTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#c92a2a';
  ctx.beginPath();
  const r = size * 0.44;
  const cx = size * 0.5;
  const cy = size * 0.5;
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI / 8) + (i * Math.PI) / 4;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STOP', cx, cy + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Construit un panneau sur poteau unique bien ancré sous `getGroundHeight(x, z)`.
 * `yaw` oriente la face avant (+Z local) vers la direction souhaitée.
 */
function buildPostSign({
  x,
  z,
  yaw = 0,
  width = 1.6,
  height = 0.85,
  centerY = 2.15,
  frontMat,
  backMat,
  poleMat,
  getGroundHeight,
  name,
}) {
  const group = new THREE.Group();
  group.name = name;

  const groundY = getGroundHeight(x, z);
  const anchorDepth = 0.6;
  const bottomY = groundY - anchorDepth;
  const topOfPoleY = groundY + centerY + height * 0.5 + 0.08; // correction Jarvis : hauteur relative au sol, pas absolue
  const poleLen = topOfPoleY - bottomY;

  const poleGeo = new THREE.CylinderGeometry(0.045, 0.055, poleLen, 8);
  const poleMesh = new THREE.Mesh(poleGeo, poleMat);
  poleMesh.position.set(x, bottomY + poleLen * 0.5, z);
  poleMesh.castShadow = false;
  poleMesh.receiveShadow = true;
  group.add(poleMesh);

  const panelGroup = new THREE.Group();
  panelGroup.position.set(x, groundY + centerY, z);
  panelGroup.rotation.y = yaw;

  const boxThick = 0.06;
  const bodyGeo = new THREE.BoxGeometry(width, height, boxThick);
  const bodyMesh = new THREE.Mesh(bodyGeo, poleMat);
  bodyMesh.castShadow = false;
  bodyMesh.receiveShadow = true;
  panelGroup.add(bodyMesh);

  const faceGeo = new THREE.PlaneGeometry(width - 0.04, height - 0.04);
  const frontFace = new THREE.Mesh(faceGeo, frontMat);
  frontFace.position.z = boxThick * 0.5 + 0.004;
  panelGroup.add(frontFace);

  if (backMat) {
    const backFace = new THREE.Mesh(faceGeo, backMat);
    backFace.rotation.y = Math.PI;
    backFace.position.z = -boxThick * 0.5 - 0.004;
    panelGroup.add(backFace);
  }

  group.add(panelGroup);
  return group;
}

/**
 * Construit un portique d'autoroute traversant la chaussée avec deux montants ancrés
 * sous `getGroundHeight(x, z)` et un panneau suspendu à hauteur réglementaire (~5.4 m).
 */
function buildHighwayGantry({
  centerX,
  z,
  spanWidth = 13.5,
  deckHeight = 5.4,
  yaw = 0,
  signMat,
  steelMat,
  getGroundHeight,
  name,
}) {
  const group = new THREE.Group();
  group.name = name;

  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(centerX, getGroundHeight(centerX, z), z); // correction Jarvis : portique posé sur le relief
  gantryGroup.rotation.y = yaw;

  const halfSpan = spanWidth * 0.5;
  [-halfSpan, halfSpan].forEach((localX, idx) => {
    const worldPt = new THREE.Vector3(localX, 0, 0).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      yaw
    );
    const gx = centerX + worldPt.x;
    const gz = z + worldPt.z;
    const gy = getGroundHeight(gx, gz);
    const bottomY = gy - 0.8;
    const postH = Math.max(2.0, deckHeight - bottomY);

    const postGeo = new THREE.BoxGeometry(0.28, postH, 0.28);
    const postMesh = new THREE.Mesh(postGeo, steelMat);
    postMesh.position.set(localX, bottomY + postH * 0.5, 0);
    postMesh.castShadow = false;
    postMesh.receiveShadow = true;
    gantryGroup.add(postMesh);
    gantryGroup.userData[`post_${idx}`] = true;
  });

  // Poutre transversale supérieure
  const beamGeo = new THREE.BoxGeometry(spanWidth + 0.4, 0.26, 0.26);
  const beamMesh = new THREE.Mesh(beamGeo, steelMat);
  beamMesh.position.set(0, deckHeight, 0);
  beamMesh.castShadow = false;
  beamMesh.receiveShadow = true;
  gantryGroup.add(beamMesh);

  // Caisson d'affichage suspendu sous la poutre
  const signW = 4.6;
  const signH = 1.55;
  const signCenterY = deckHeight - 0.13 - signH * 0.5;

  const boxGeo = new THREE.BoxGeometry(signW, signH, 0.14);
  const boxMesh = new THREE.Mesh(boxGeo, steelMat);
  boxMesh.position.set(0, signCenterY, 0);
  gantryGroup.add(boxMesh);

  const faceGeo = new THREE.PlaneGeometry(signW - 0.08, signH - 0.08);
  const frontMesh = new THREE.Mesh(faceGeo, signMat);
  frontMesh.position.set(0, signCenterY, 0.076);
  gantryGroup.add(frontMesh);

  const backMesh = new THREE.Mesh(faceGeo, signMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.set(0, signCenterY, -0.076);
  gantryGroup.add(backMesh);

  group.add(gantryGroup);
  return group;
}

/**
 * Construit l'ensemble des panneaux de villes, distances, autoroute (2 sens, 3 sorties),
 * limitations de vitesse et stops.
 *
 * Retourne { group, signsCatalog, dispose }.
 */
export function buildSigns({ getGroundHeight, roadNetwork = null }) {
  if (typeof getGroundHeight !== 'function') {
    throw new Error('buildSigns requiert la fonction getGroundHeight(x, z).');
  }

  const group = new THREE.Group();
  group.name = 'world_signs';

  const texturesToDispose = [];
  const materialsToDispose = [];

  function makeTextMaterial(texOpts) {
    const tex = createSignTexture(texOpts);
    texturesToDispose.push(tex);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    materialsToDispose.push(mat);
    return mat;
  }

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x7c828a,
    roughness: 0.45,
    metalness: 0.65,
  });
  const gantrySteelMat = new THREE.MeshStandardMaterial({
    color: 0x454c54,
    roughness: 0.5,
    metalness: 0.7,
  });
  materialsToDispose.push(poleMat, gantrySteelMat);

  const signsCatalog = [];

  // --- 1. PANNEAUX D'ENTRÉE ET DE SORTIE DES 3 VILLES ---
  const townGates = [
    {
      town: 'Port Marina',
      entryPos: [-135, 675],
      exitPos: [-235, 315],
      yawEntry: Math.PI,
      yawExit: 0,
    },
    {
      town: 'Bellevue-sur-Mer',
      entryPos: [-155, -265],
      exitPos: [-105, -525],
      yawEntry: Math.PI,
      yawExit: 0,
    },
    {
      town: 'Val-des-Pins',
      entryPos: [445, -455],
      exitPos: [765, -435],
      yawEntry: Math.PI * 0.5,
      yawExit: -Math.PI * 0.5,
    },
  ];

  townGates.forEach((gate) => {
    const entryMat = makeTextMaterial({
      bgColor: '#1b5e38',
      headerText: 'ENTRÉE DE VILLE',
      headerBg: '#124227',
      lines: [{ text: gate.town.toUpperCase(), weight: 'bold' }],
    });
    const exitMat = makeTextMaterial({
      bgColor: '#2b333d',
      headerText: 'SORTIE DE VILLE',
      headerBg: '#1c2229',
      lines: [{ text: gate.town.toUpperCase(), weight: 'bold' }],
    });

    group.add(
      buildPostSign({
        x: gate.entryPos[0],
        z: gate.entryPos[1],
        yaw: gate.yawEntry,
        width: 1.8,
        height: 0.95,
        centerY: 2.2,
        frontMat: entryMat,
        backMat: exitMat,
        poleMat,
        getGroundHeight,
        name: `town_gate_${gate.town.toLowerCase().replace(/[^a-z]+/g, '_')}`,
      })
    );
    signsCatalog.push({
      type: 'town_gate',
      town: gate.town,
      x: gate.entryPos[0],
      z: gate.entryPos[1],
    });
  });

  // --- 2. PANNEAUX DIRECTIONNELS AUX CARREFOURS (VILLES + DISTANCES RÉELLES) ---
  const junctions = [
    {
      name: 'carrefour_sud_marina',
      x: -102,
      z: 552,
      yaw: -Math.PI * 0.35,
      destinations: ['Port Marina', 'Bellevue-sur-Mer', 'Val-des-Pins'],
    },
    {
      name: 'carrefour_cote_bellevue',
      x: -124,
      z: -332,
      yaw: -Math.PI * 0.25,
      destinations: ['Bellevue-sur-Mer', 'Port Marina', 'Val-des-Pins'],
    },
    {
      name: 'carrefour_val_des_pins',
      x: 552,
      z: -472,
      yaw: Math.PI * 0.6,
      destinations: ['Val-des-Pins', 'Bellevue-sur-Mer', 'Port Marina'],
    },
  ];

  junctions.forEach((junc) => {
    const lines = junc.destinations.map((destTown) => {
      const c = TOWN_CENTERS[destTown];
      const dist = distanceMeters(junc.x, junc.z, c.x, c.z);
      return {
        text: `${destTown} · ${formatDistance(dist)}`,
      };
    });

    const dirMat = makeTextMaterial({
      widthPx: 640,
      heightPx: 320,
      bgColor: '#1b5e38',
      headerText: 'DIRECTIONS & DISTANCES',
      headerBg: '#124227',
      lines,
    });

    group.add(
      buildPostSign({
        x: junc.x,
        z: junc.z,
        yaw: junc.yaw,
        width: 2.1,
        height: 1.15,
        centerY: 2.35,
        frontMat: dirMat,
        backMat: dirMat,
        poleMat,
        getGroundHeight,
        name: junc.name,
      })
    );
    signsCatalog.push({
      type: 'direction_junction',
      name: junc.name,
      x: junc.x,
      z: junc.z,
    });
  });

  // --- 3. PORTIQUES & PANNEAUX D'AUTOROUTE (3 SORTIES DANS LES 2 SENS + DISTANCES) ---
  const highwayExitsInfo = [
    { num: 1, town: 'Port Marina', z: 540 },
    { num: 2, town: 'Bellevue-sur-Mer', z: -120 },
    { num: 3, town: 'Val-des-Pins', z: -640 },
  ];

  // Trouve l'axe X de l'autoroute à une coordonnée Z donnée
  function getHighwayXAtZ(targetZ) {
    if (roadNetwork && Array.isArray(roadNetwork.highwaySpine) && roadNetwork.highwaySpine.length > 0) {
      let best = roadNetwork.highwaySpine[0];
      let bestDist = Math.abs(best.z - targetZ);
      for (const pt of roadNetwork.highwaySpine) {
        const d = Math.abs(pt.z - targetZ);
        if (d < bestDist) {
          bestDist = d;
          best = pt;
        }
      }
      return best.x;
    }
    return 150;
  }

  // Portiques principaux annonçant les 3 sorties dans les deux sens
  const gantryZPositions = [740, 180, -380];
  gantryZPositions.forEach((gz, idx) => {
    const gx = getHighwayXAtZ(gz);

    const exitLines = highwayExitsInfo.map((ex) => {
      const dist = Math.abs(ex.z - gz);
      return {
        text: `SORTIE ${ex.num} ${ex.town} · ${formatDistance(dist)}`,
      };
    });

    const gantryMat = makeTextMaterial({
      widthPx: 768,
      heightPx: 320,
      bgColor: '#125b8a',
      headerText: 'AUTOROUTE · 3 SORTIES (NORD / SUD)',
      headerBg: '#0b3e60',
      lines: exitLines,
    });

    group.add(
      buildHighwayGantry({
        centerX: gx,
        z: gz,
        spanWidth: 14.2,
        deckHeight: 5.5,
        yaw: 0,
        signMat: gantryMat,
        steelMat: gantrySteelMat,
        getGroundHeight,
        name: `highway_gantry_both_ways_${idx + 1}`,
      })
    );
    signsCatalog.push({
      type: 'highway_gantry',
      x: gx,
      z: gz,
    });
  });

  // Panneaux de sortie dédiés (sens Nord et sens Sud) pour chaque sortie
  highwayExitsInfo.forEach((ex) => {
    const hx = getHighwayXAtZ(ex.z);
    const townCenter = TOWN_CENTERS[ex.town];
    const distToTown = distanceMeters(hx, ex.z, townCenter.x, townCenter.z);

    const northSignMat = makeTextMaterial({
      widthPx: 640,
      heightPx: 256,
      bgColor: '#125b8a',
      headerText: `SORTIE ${ex.num} · SENS NORD`,
      headerBg: '#0b3e60',
      lines: [{ text: `${ex.town} · ${formatDistance(distToTown)}` }],
    });

    const southSignMat = makeTextMaterial({
      widthPx: 640,
      heightPx: 256,
      bgColor: '#125b8a',
      headerText: `SORTIE ${ex.num} · SENS SUD`,
      headerBg: '#0b3e60',
      lines: [{ text: `${ex.town} · ${formatDistance(distToTown)}` }],
    });

    // Panneau côté sens Nord (droite de la chaussée nord -> x + 10.2)
    group.add(
      buildPostSign({
        x: hx + 10.2,
        z: ex.z + 22,
        yaw: Math.PI,
        width: 2.2,
        height: 1.0,
        centerY: 2.4,
        frontMat: northSignMat,
        backMat: southSignMat,
        poleMat,
        getGroundHeight,
        name: `highway_exit_${ex.num}_sign`,
      })
    );
  });

  // --- 4. PANNEAUX DE LIMITATION DE VITESSE & STOPS AUX CARREFOURS ---
  const speedTex110 = createSpeedLimitTexture(110);
  const speedTex70 = createSpeedLimitTexture(70);
  const speedTex50 = createSpeedLimitTexture(50);
  const stopTex = createStopTexture();
  texturesToDispose.push(speedTex110, speedTex70, speedTex50, stopTex);

  const speedMat110 = new THREE.MeshBasicMaterial({ map: speedTex110 });
  const speedMat70 = new THREE.MeshBasicMaterial({ map: speedTex70 });
  const speedMat50 = new THREE.MeshBasicMaterial({ map: speedTex50 });
  const stopMat = new THREE.MeshBasicMaterial({ map: stopTex });
  materialsToDispose.push(speedMat110, speedMat70, speedMat50, stopMat);

  // Limitation 110 km/h sur l'autoroute
  const hwyMidX = getHighwayXAtZ(320);
  group.add(
    buildPostSign({
      x: hwyMidX + 10.0,
      z: 320,
      yaw: Math.PI,
      width: 0.78,
      height: 0.78,
      centerY: 2.0,
      frontMat: speedMat110,
      backMat: speedMat110,
      poleMat,
      getGroundHeight,
      name: 'speed_limit_110',
    })
  );

  // Limitation 70 km/h sur voie côtière / liaison
  group.add(
    buildPostSign({
      x: -236,
      z: 60,
      yaw: Math.PI,
      width: 0.72,
      height: 0.72,
      centerY: 1.95,
      frontMat: speedMat70,
      backMat: speedMat70,
      poleMat,
      getGroundHeight,
      name: 'speed_limit_70',
    })
  );

  // Limitation 50 km/h en ville + panneaux STOP aux carrefours
  const cityStopSpots = [
    { x: -115, z: 545, yaw: -Math.PI * 0.5, speedMat: speedMat50 },
    { x: -138, z: -342, yaw: -Math.PI * 0.4, speedMat: speedMat50 },
    { x: 542, z: -462, yaw: Math.PI * 0.5, speedMat: speedMat50 },
  ];

  cityStopSpots.forEach((spot, idx) => {
    group.add(
      buildPostSign({
        x: spot.x,
        z: spot.z,
        yaw: spot.yaw,
        width: 0.68,
        height: 0.68,
        centerY: 1.9,
        frontMat: stopMat,
        backMat: poleMat,
        poleMat,
        getGroundHeight,
        name: `stop_sign_${idx + 1}`,
      }),
      buildPostSign({
        x: spot.x + 1.8,
        z: spot.z + 1.8,
        yaw: spot.yaw,
        width: 0.68,
        height: 0.68,
        centerY: 1.95,
        frontMat: spot.speedMat,
        backMat: spot.speedMat,
        poleMat,
        getGroundHeight,
        name: `speed_limit_50_${idx + 1}`,
      })
    );
  });

  function dispose() {
    texturesToDispose.forEach((t) => t.dispose());
    materialsToDispose.forEach((m) => m.dispose());
    group.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        obj.geometry.dispose();
      }
    });
  }

  return {
    group,
    signsCatalog,
    dispose,
  };
}
