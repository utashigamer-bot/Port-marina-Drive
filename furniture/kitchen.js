import * as THREE from 'three';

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
 * Construit le linéaire bas (meubles bas + plan de travail + four + évier + plaque).
 * Façade tournée vers +Z par défaut, dos contre z = 0 du groupe.
 */
function buildBaseCounter(materials, length = 2.8) {
  const counter = new THREE.Group();
  counter.name = 'kitchen_base_counter';

  const depth = 0.6;
  const counterTopY = 0.88;
  const topThick = 0.04;
  const bodyH = counterTopY - topThick; // 0.84 m
  const plinthH = 0.1;

  // Plinthe en retrait
  counter.add(
    makeBox(length - 0.04, plinthH, depth - 0.08, 0, plinthH / 2, -0.02, materials.metalDark, 'counter_plinth')
  );

  // Corps des meubles bas
  counter.add(
    makeBox(length, bodyH - plinthH, depth - 0.02, 0, plinthH + (bodyH - plinthH) / 2, -0.01, materials.trimWhite, 'counter_carcass')
  );

  // Plan de travail
  counter.add(
    makeBox(length + 0.02, topThick, depth + 0.03, 0, counterTopY - topThick / 2, 0.01, materials.woodTrim, 'counter_worktop')
  );

  // Poignées horizontales simples sur la façade (+Z)
  const handleCount = Math.max(2, Math.floor(length / 0.65));
  for (let i = 0; i < handleCount; i += 1) {
    const hx = -length / 2 + 0.35 + i * ((length - 0.7) / Math.max(1, handleCount - 1));
    counter.add(
      makeBox(0.14, 0.02, 0.03, hx, 0.74, depth / 2 + 0.015, materials.metalBrushed, `counter_handle_${i}`)
    );
  }

  // Évier + robinet (côté gauche du plan)
  const sinkX = -length / 2 + 0.55;
  counter.add(
    makeBox(0.56, 0.02, 0.44, sinkX, counterTopY + 0.008, 0.02, materials.metalBrushed, 'sink_basin')
  );
  // Robinet vertical + col de cygne
  counter.add(
    makeCylinder(0.016, 0.018, 0.22, 8, sinkX, counterTopY + 0.12, -0.14, materials.metalBrushed, 'faucet_stem')
  );
  counter.add(
    makeBox(0.024, 0.024, 0.16, sinkX, counterTopY + 0.22, -0.07, materials.metalBrushed, 'faucet_spout')
  );

  // Plaque de cuisson + four intégré (côté droit du plan)
  const stoveX = length / 2 - 0.55;
  counter.add(
    makeBox(0.58, 0.015, 0.48, stoveX, counterTopY + 0.0075, 0.01, materials.metalDark, 'cooktop_glass')
  );
  const burnerOffsets = [
    [-0.14, -0.09],
    [0.14, -0.09],
    [-0.14, 0.11],
    [0.14, 0.11],
  ];
  burnerOffsets.forEach(([bx, bz], idx) => {
    counter.add(
      makeCylinder(0.065, 0.065, 0.008, 12, stoveX + bx, counterTopY + 0.018, 0.01 + bz, materials.metalBrushed, `burner_${idx}`)
    );
  });

  // Façade du four sous la plaque
  counter.add(
    makeBox(0.56, 0.56, 0.03, stoveX, plinthH + 0.28, depth / 2 + 0.005, materials.metalDark, 'oven_front')
  );
  counter.add(
    makeBox(0.46, 0.02, 0.035, stoveX, plinthH + 0.5, depth / 2 + 0.025, materials.metalBrushed, 'oven_handle')
  );

  return counter;
}

/**
 * Construit une hotte suspendue au-dessus de la plaque.
 */
function buildRangeHood(materials) {
  const hood = new THREE.Group();
  hood.name = 'kitchen_range_hood';

  // Fût vertical
  hood.add(
    makeBox(0.28, 0.55, 0.22, 0, 0.275, -0.08, materials.metalBrushed, 'hood_chimney')
  );
  // Caisson filtrant
  hood.add(
    makeBox(0.62, 0.12, 0.46, 0, -0.04, 0.02, materials.metalBrushed, 'hood_canopy')
  );

  return hood;
}

/**
 * Construit un réfrigérateur en volume.
 */
function buildFridge(materials) {
  const fridge = new THREE.Group();
  fridge.name = 'kitchen_fridge';

  const w = 0.72;
  const h = 1.85;
  const d = 0.65;

  fridge.add(
    makeBox(w, h, d, 0, h / 2, 0, materials.metalBrushed, 'fridge_body')
  );
  // Séparation congélateur / réfrigérateur
  fridge.add(
    makeBox(w + 0.006, 0.015, d + 0.006, 0, h * 0.72, 0, materials.metalDark, 'fridge_divider')
  );
  // Poignées
  fridge.add(
    makeBox(0.025, 0.35, 0.04, w / 2 - 0.08, h * 0.85, d / 2 + 0.02, materials.metalDark, 'fridge_handle_top')
  );
  fridge.add(
    makeBox(0.025, 0.55, 0.04, w / 2 - 0.08, h * 0.42, d / 2 + 0.02, materials.metalDark, 'fridge_handle_bottom')
  );

  return fridge;
}

/**
 * Construit un îlot de cuisine avec deux tabourets.
 */
function buildKitchenIsland(materials) {
  const island = new THREE.Group();
  island.name = 'kitchen_island';

  const w = 1.5;
  const d = 0.75;
  const h = 0.9;

  island.add(
    makeBox(w, h - 0.04, d, 0, (h - 0.04) / 2, 0, materials.trimWhite, 'island_base')
  );
  island.add(
    makeBox(w + 0.06, 0.04, d + 0.06, 0, h - 0.02, 0, materials.woodTrim, 'island_top')
  );

  // 2 tabourets côté +Z
  [-0.38, 0.38].forEach((sx, idx) => {
    const stool = new THREE.Group();
    stool.position.set(sx, 0, d / 2 + 0.24);
    stool.add(
      makeCylinder(0.17, 0.17, 0.04, 12, 0, 0.62, 0, materials.woodTrim, `stool_seat_${idx}`)
    );
    stool.add(
      makeCylinder(0.02, 0.02, 0.6, 8, 0, 0.3, 0, materials.metalDark, `stool_leg_${idx}`)
    );
    stool.add(
      makeCylinder(0.15, 0.17, 0.02, 12, 0, 0.01, 0, materials.metalDark, `stool_base_${idx}`)
    );
    island.add(stool);
  });

  return island;
}

/**
 * Assemble un groupe cuisine complet.
 */
export function buildKitchen({ materials, options = {} } = {}) {
  if (!materials) {
    throw new Error('buildKitchen requiert un objet `materials` issu de createSharedMaterials().');
  }

  const group = new THREE.Group();
  group.name = options.name || 'kitchen_furniture';

  const counter = buildBaseCounter(materials, options.counterLength || 2.6);
  counter.position.set(-0.35, 0, -1.2);
  group.add(counter);

  const hood = buildRangeHood(materials);
  hood.position.set(-0.35 + (options.counterLength || 2.6) / 2 - 0.55, 1.52, -1.2);
  group.add(hood);

  const fridge = buildFridge(materials);
  fridge.position.set(1.45, 0, -1.15);
  group.add(fridge);

  if (options.includeIsland !== false) {
    const island = buildKitchenIsland(materials);
    island.position.set(0.1, 0, 0.45);
    group.add(island);
  }

  if (options.position) {
    group.position.set(...options.position);
  }
  if (typeof options.rotationY === 'number') {
    group.rotation.y = options.rotationY;
  }

  return group;
}
