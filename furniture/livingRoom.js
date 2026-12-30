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
 * Construit un canapé orienté vers +Z par défaut (dossier vers -Z).
 */
function buildSofa(materials) {
  const sofa = new THREE.Group();
  sofa.name = 'living_sofa';

  const width = 2.1;
  const depth = 0.88;
  const legH = 0.1;
  const baseTopY = legH + 0.24; // 0.34 m

  // 4 pieds
  const legOffsetsX = [-width / 2 + 0.1, width / 2 - 0.1];
  const legOffsetsZ = [-depth / 2 + 0.1, depth / 2 - 0.1];
  legOffsetsX.forEach((lx, ix) => {
    legOffsetsZ.forEach((lz, iz) => {
      sofa.add(
        makeCylinder(0.035, 0.025, legH, 8, lx, legH / 2, lz, materials.woodTrim, `sofa_leg_${ix}_${iz}`)
      );
    });
  });

  // Caisson bas
  sofa.add(
    makeBox(width, 0.24, depth, 0, legH + 0.12, 0, materials.fabricSofa, 'sofa_base')
  );

  // 3 coussins d'assise en volume
  const seatWidth = (width - 0.32) / 3;
  for (let i = 0; i < 3; i += 1) {
    const sx = -width / 2 + 0.16 + seatWidth / 2 + i * seatWidth;
    sofa.add(
      makeBox(
        seatWidth - 0.015,
        0.13,
        depth - 0.22,
        sx,
        baseTopY + 0.065,
        0.06,
        materials.fabricSofa,
        `sofa_seat_${i}`
      )
    );
  }

  // Dossier arrière légèrement incliné
  const backGroup = new THREE.Group();
  backGroup.position.set(0, baseTopY + 0.26, -depth / 2 + 0.11);
  backGroup.rotation.x = -0.12;
  backGroup.add(
    makeBox(width - 0.24, 0.52, 0.18, 0, 0, 0, materials.fabricSofa, 'sofa_backrest')
  );

  // 3 coussins de dossier
  for (let i = 0; i < 3; i += 1) {
    const bx = -width / 2 + 0.16 + seatWidth / 2 + i * seatWidth;
    backGroup.add(
      makeBox(
        seatWidth - 0.02,
        0.38,
        0.11,
        bx,
        0.02,
        0.11,
        materials.fabricLinen,
        `sofa_back_cushion_${i}`
      )
    );
  }
  sofa.add(backGroup);

  // 2 accoudoirs latéraux
  [-1, 1].forEach((side, idx) => {
    const ax = side * (width / 2 - 0.09);
    sofa.add(
      makeBox(
        0.18,
        0.34,
        depth - 0.06,
        ax,
        baseTopY + 0.17,
        0.02,
        materials.fabricSofa,
        `sofa_armrest_${idx}`
      )
    );
  });

  return sofa;
}

/**
 * Construit la table basse devant le canapé.
 */
function buildCoffeeTable(materials) {
  const table = new THREE.Group();
  table.name = 'living_coffee_table';

  const w = 1.15;
  const d = 0.62;
  const h = 0.4;
  const topThick = 0.04;

  table.add(
    makeBox(w, topThick, d, 0, h - topThick / 2, 0, materials.woodTrim, 'coffee_table_top')
  );

  // Étagère basse légère
  table.add(
    makeBox(w - 0.18, 0.02, d - 0.16, 0, 0.14, 0, materials.woodFloor, 'coffee_table_shelf')
  );

  const legH = h - topThick;
  const lx = w / 2 - 0.08;
  const lz = d / 2 - 0.08;
  [-1, 1].forEach((sx, ix) => {
    [-1, 1].forEach((sz, iz) => {
      table.add(
        makeBox(
          0.045,
          legH,
          0.045,
          sx * lx,
          legH / 2,
          sz * lz,
          materials.metalDark,
          `coffee_table_leg_${ix}_${iz}`
        )
      );
    });
  });

  return table;
}

/**
 * Construit le meuble TV et l'écran en relief.
 */
function buildTvUnit(materials) {
  const tvGroup = new THREE.Group();
  tvGroup.name = 'living_tv_unit';

  const unitW = 1.65;
  const unitD = 0.42;
  const unitH = 0.48;

  // Meuble bas + pieds
  tvGroup.add(
    makeBox(unitW, unitH - 0.08, unitD, 0, 0.08 + (unitH - 0.08) / 2, 0, materials.woodTrim, 'tv_cabinet')
  );
  [-1, 1].forEach((sx, i) => {
    tvGroup.add(
      makeBox(0.05, 0.08, unitD - 0.06, sx * (unitW / 2 - 0.12), 0.04, 0, materials.metalDark, `tv_stand_foot_${i}`)
    );
  });

  // Pied central de l'écran posé sur le meuble
  const screenBaseY = unitH;
  tvGroup.add(
    makeBox(0.36, 0.025, 0.22, 0, screenBaseY + 0.0125, 0, materials.metalDark, 'tv_pedestal')
  );
  tvGroup.add(
    makeBox(0.08, 0.12, 0.05, 0, screenBaseY + 0.06, -0.02, materials.metalDark, 'tv_neck')
  );

  // Écran en volume (cadre sombre + dalle)
  const screenW = 1.24;
  const screenH = 0.7;
  const screenCenterY = screenBaseY + 0.12 + screenH / 2;
  tvGroup.add(
    makeBox(screenW, screenH, 0.045, 0, screenCenterY, -0.02, materials.metalDark, 'tv_bezel')
  );
  tvGroup.add(
    makeBox(screenW - 0.04, screenH - 0.04, 0.012, 0, screenCenterY, 0.004, materials.metalBrushed, 'tv_screen')
  );

  return tvGroup;
}

/**
 * Construit une plante en pot simple en volume.
 */
function buildPottedPlant(materials) {
  const plant = new THREE.Group();
  plant.name = 'living_potted_plant';

  // Pot conique
  plant.add(
    makeCylinder(0.21, 0.16, 0.34, 12, 0, 0.17, 0, materials.ceramic, 'plant_pot')
  );
  // Terre
  plant.add(
    makeCylinder(0.19, 0.19, 0.03, 10, 0, 0.33, 0, materials.metalDark, 'plant_soil')
  );

  // Feuillage (amas de volumes simples)
  const foliageOffsets = [
    [0, 0.56, 0, 0.34, 0.36, 0.34],
    [-0.14, 0.48, 0.08, 0.22, 0.24, 0.22],
    [0.14, 0.5, -0.06, 0.24, 0.26, 0.22],
  ];
  foliageOffsets.forEach(([fx, fy, fz, sx, sy, sz], i) => {
    plant.add(
      makeBox(sx, sy, sz, fx, fy, fz, materials.wallCoastalBlue, `plant_foliage_${i}`)
    );
  });

  return plant;
}

/**
 * Assemble un groupe salon complet.
 * Par défaut : canapé au nord/arrière (-Z) regardant vers +Z, TV face à lui.
 */
export function buildLivingRoom({ materials, options = {} } = {}) {
  if (!materials) {
    throw new Error('buildLivingRoom requiert un objet `materials` issu de createSharedMaterials().');
  }

  const group = new THREE.Group();
  group.name = options.name || 'living_room_furniture';

  // Tapis épais au sol (0.015 m)
  const rug = makeBox(2.6, 0.015, 1.9, 0, 0.0075, 0.15, materials.fabricLinen, 'living_rug');
  group.add(rug);

  const sofa = buildSofa(materials);
  sofa.position.set(0, 0, -0.55);
  group.add(sofa);

  const coffeeTable = buildCoffeeTable(materials);
  coffeeTable.position.set(0, 0, 0.45);
  group.add(coffeeTable);

  const tvUnit = buildTvUnit(materials);
  tvUnit.position.set(0, 0, 1.45);
  tvUnit.rotation.y = Math.PI; // Tourné vers le canapé
  group.add(tvUnit);

  const plant = buildPottedPlant(materials);
  plant.position.set(-1.35, 0, -0.65);
  group.add(plant);

  if (options.position) {
    group.position.set(...options.position);
  }
  if (typeof options.rotationY === 'number') {
    group.rotation.y = options.rotationY;
  }

  return group;
}
