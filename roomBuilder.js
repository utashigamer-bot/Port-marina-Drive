import * as THREE from 'three';

export const DEFAULT_WALL_THICKNESS = 0.2;
export const DEFAULT_WALL_HEIGHT = 2.7;

/**
 * Ajoute un bloc BoxGeometry positionné par son centre (cx, cy, cz)
 * et ses dimensions (sx, sy, sz).
 */
function createBoxSegment(sx, sy, sz, cx, cy, cz, material, options = {}) {
  if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) return null;

  const geometry = new THREE.BoxGeometry(sx, sy, sz);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(cx, cy, cz);
  mesh.castShadow = Boolean(options.castShadow);
  mesh.receiveShadow = options.receiveShadow !== false;
  if (options.name) mesh.name = options.name;
  return mesh;
}

/**
 * Construit un mur le long d'un axe :
 * - orientation 'horizontal' : court le long de X (de xMin à xMax) à la coordonnée zCenter.
 * - orientation 'vertical'   : court le long de Z (de zMin à zMax) à la coordonnée xCenter.
 *
 * `openings`: tableau d'objets :
 *   { offset, width, bottom = 0, top = 2.1 }
 *   où `offset` est la position le long du mur relative au début (xMin ou zMin).
 */
function buildWallWithOpenings({
  axis,
  start,
  end,
  fixedCoord,
  height,
  thickness,
  openings = [],
  material,
  namePrefix,
  shadowOptions,
}) {
  const group = new THREE.Group();
  group.name = `${namePrefix}_group`;

  const wallLength = end - start;
  if (wallLength <= 0) return group;

  // Trie et borne les ouvertures le long du mur
  const clampedOpenings = [...openings]
    .map((op) => {
      const halfW = op.width / 2;
      const center = Math.max(halfW, Math.min(wallLength - halfW, op.offset));
      const bottom = Math.max(0, op.bottom ?? 0);
      const top = Math.min(height, op.top ?? 2.1);
      return {
        minU: center - halfW,
        maxU: center + halfW,
        bottom,
        top,
      };
    })
    .filter((op) => op.maxU > op.minU && op.top > op.bottom)
    .sort((a, b) => a.minU - b.minU);

  // 1. Piliers pleins entre les ouvertures (toute la hauteur du mur)
  let cursorU = 0;
  clampedOpenings.forEach((op, idx) => {
    if (op.minU > cursorU) {
      const segLen = op.minU - cursorU;
      const midU = start + cursorU + segLen / 2;
      const seg =
        axis === 'x'
          ? createBoxSegment(segLen, height, thickness, midU, height / 2, fixedCoord, material, {
              ...shadowOptions,
              name: `${namePrefix}_pillar_${idx}`,
            })
          : createBoxSegment(thickness, height, segLen, fixedCoord, height / 2, midU, material, {
              ...shadowOptions,
              name: `${namePrefix}_pillar_${idx}`,
            });
      if (seg) group.add(seg);
    }
    cursorU = Math.max(cursorU, op.maxU);
  });

  if (cursorU < wallLength) {
    const segLen = wallLength - cursorU;
    const midU = start + cursorU + segLen / 2;
    const seg =
      axis === 'x'
        ? createBoxSegment(segLen, height, thickness, midU, height / 2, fixedCoord, material, {
            ...shadowOptions,
            name: `${namePrefix}_pillar_end`,
          })
        : createBoxSegment(thickness, height, segLen, fixedCoord, height / 2, midU, material, {
            ...shadowOptions,
            name: `${namePrefix}_pillar_end`,
          });
    if (seg) group.add(seg);
  }

  // 2. Allèges (sous une fenêtre, bottom > 0) et linteaux (au-dessus d'une porte ou fenêtre, top < height)
  clampedOpenings.forEach((op, idx) => {
    const opLen = op.maxU - op.minU;
    const midU = start + op.minU + opLen / 2;

    if (op.bottom > 0.001) {
      const sillH = op.bottom;
      const sill =
        axis === 'x'
          ? createBoxSegment(opLen, sillH, thickness, midU, sillH / 2, fixedCoord, material, {
              ...shadowOptions,
              name: `${namePrefix}_sill_${idx}`,
            })
          : createBoxSegment(thickness, sillH, opLen, fixedCoord, sillH / 2, midU, material, {
              ...shadowOptions,
              name: `${namePrefix}_sill_${idx}`,
            });
      if (sill) group.add(sill);
    }

    if (op.top < height - 0.001) {
      const lintelH = height - op.top;
      const lintelCenterY = op.top + lintelH / 2;
      const lintel =
        axis === 'x'
          ? createBoxSegment(opLen, lintelH, thickness, midU, lintelCenterY, fixedCoord, material, {
              ...shadowOptions,
              name: `${namePrefix}_lintel_${idx}`,
            })
          : createBoxSegment(thickness, lintelH, opLen, fixedCoord, lintelCenterY, midU, material, {
              ...shadowOptions,
              name: `${namePrefix}_lintel_${idx}`,
            });
      if (lintel) group.add(lintel);
    }
  });

  return group;
}

/**
 * Crée un groupe THREE.Group représentant une pièce intérieure.
 *
 * @param {Object} config
 * @param {string} [config.name='room']
 * @param {number} config.width - Dimension intérieure le long de X (mètres)
 * @param {number} config.depth - Dimension intérieure le long de Z (mètres)
 * @param {number} [config.height=2.7] - Hauteur sous plafond (mètres)
 * @param {number} [config.wallThickness=0.2] - Épaisseur des murs (mètres)
 * @param {boolean} [config.includeCeiling=true]
 * @param {Object} config.materials - Dictionnaire issu de createSharedMaterials()
 * @param {Object} [config.wallMaterials] - Surcharges par mur : { north, south, east, west }
 * @param {Object} [config.openings] - Ouvertures par mur : { north: [], south: [], east: [], west: [] }
 */
export function buildRoom(config) {
  const {
    name = 'room',
    width,
    depth,
    height = DEFAULT_WALL_HEIGHT,
    wallThickness = DEFAULT_WALL_THICKNESS,
    includeCeiling = true,
    materials,
    wallMaterials = {},
    openings = {},
  } = config;

  if (!materials) {
    throw new Error('buildRoom requiert un objet `materials` issu de createSharedMaterials().');
  }

  const roomGroup = new THREE.Group();
  roomGroup.name = name;

  const halfW = width / 2;
  const halfD = depth / 2;
  const floorThickness = 0.15;

  // Sol : surface supérieure exactement à y = 0
  const floor = createBoxSegment(
    width + wallThickness * 2,
    floorThickness,
    depth + wallThickness * 2,
    0,
    -floorThickness / 2,
    0,
    materials.woodFloor,
    { castShadow: false, receiveShadow: true, name: `${name}_floor` }
  );
  if (floor) roomGroup.add(floor);

  // Plafond : surface inférieure à y = height
  if (includeCeiling) {
    const ceiling = createBoxSegment(
      width + wallThickness * 2,
      floorThickness,
      depth + wallThickness * 2,
      0,
      height + floorThickness / 2,
      0,
      materials.ceiling,
      { castShadow: false, receiveShadow: false, name: `${name}_ceiling` }
    );
    if (ceiling) roomGroup.add(ceiling);
  }

  const matNorth = wallMaterials.north || materials.wallLight;
  const matSouth = wallMaterials.south || materials.wallLight;
  const matWest = wallMaterials.west || materials.wallLight;
  const matEast = wallMaterials.east || materials.wallLight;

  const wallShadow = { castShadow: false, receiveShadow: true };

  // Mur Nord (z = -halfD - wallThickness/2), court de -halfW à +halfW le long de X
  const northWall = buildWallWithOpenings({
    axis: 'x',
    start: -halfW,
    end: halfW,
    fixedCoord: -halfD - wallThickness / 2,
    height,
    thickness: wallThickness,
    openings: openings.north || [],
    material: matNorth,
    namePrefix: `${name}_wall_north`,
    shadowOptions: wallShadow,
  });
  roomGroup.add(northWall);

  // Mur Sud (z = +halfD + wallThickness/2), court de -halfW à +halfW le long de X
  const southWall = buildWallWithOpenings({
    axis: 'x',
    start: -halfW,
    end: halfW,
    fixedCoord: halfD + wallThickness / 2,
    height,
    thickness: wallThickness,
    openings: openings.south || [],
    material: matSouth,
    namePrefix: `${name}_wall_south`,
    shadowOptions: wallShadow,
  });
  roomGroup.add(southWall);

  // Mur Ouest (x = -halfW - wallThickness/2), court de -halfD à +halfD le long de Z
  // Décalé pour s'emboîter proprement entre mur Nord et mur Sud
  const westWall = buildWallWithOpenings({
    axis: 'z',
    start: -halfD - wallThickness,
    end: halfD + wallThickness,
    fixedCoord: -halfW - wallThickness / 2,
    height,
    thickness: wallThickness,
    openings: openings.west || [],
    material: matWest,
    namePrefix: `${name}_wall_west`,
    shadowOptions: wallShadow,
  });
  roomGroup.add(westWall);

  // Mur Est (x = +halfW + wallThickness/2), court de -halfD à +halfD le long de Z
  const eastWall = buildWallWithOpenings({
    axis: 'z',
    start: -halfD - wallThickness,
    end: halfD + wallThickness,
    fixedCoord: halfW + wallThickness / 2,
    height,
    thickness: wallThickness,
    openings: openings.east || [],
    material: matEast,
    namePrefix: `${name}_wall_east`,
    shadowOptions: wallShadow,
  });
  roomGroup.add(eastWall);

  return roomGroup;
}

/**
 * Libère proprement toutes les géométries d'une pièce ou d'un groupe.
 * N'appelle pas .dispose() sur les matériaux partagés sauf si explicitement demandé.
 */
export function disposeGroupGeometries(root) {
  root.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      obj.geometry.dispose();
    }
  });
}
