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
 * Construit une cabine / douche d'angle (coin arrière à x = 0, z = 0).
 */
function buildShower(materials) {
  const shower = new THREE.Group();
  shower.name = 'bathroom_shower';

  const w = 0.95;
  const d = 0.95;
  const trayH = 0.1;
  const glassH = 1.95;

  // Receveur
  shower.add(
    makeBox(w, trayH, d, w / 2, trayH / 2, d / 2, materials.ceramic, 'shower_tray')
  );

  // Paroi vitrée frontale (z = d) et latérale (x = w)
  shower.add(
    makeBox(w, glassH, 0.02, w / 2, trayH + glassH / 2, d - 0.01, materials.glass, 'shower_glass_front')
  );
  shower.add(
    makeBox(0.02, glassH, d, w - 0.01, trayH + glassH / 2, d / 2, materials.glass, 'shower_glass_side')
  );

  // Profilés / barre de douche métalliques sur le mur fond (z = 0.02)
  shower.add(
    makeCylinder(0.014, 0.014, 1.1, 8, w * 0.5, trayH + 1.25, 0.03, materials.metalBrushed, 'shower_rail')
  );
  shower.add(
    makeCylinder(0.07, 0.07, 0.025, 12, w * 0.5, trayH + 1.8, 0.14, materials.metalBrushed, 'shower_head')
  );

  return shower;
}

/**
 * Construit le meuble vasque, lavabo, robinet et miroir encadré.
 */
function buildVanityAndMirror(materials) {
  const vanity = new THREE.Group();
  vanity.name = 'bathroom_vanity';

  const w = 0.85;
  const d = 0.46;
  const cabinetH = 0.78;

  // Meuble sous-vasque
  vanity.add(
    makeBox(w, cabinetH, d, 0, cabinetH / 2, 0, materials.woodTrim, 'vanity_cabinet')
  );
  vanity.add(
    makeBox(0.14, 0.02, 0.025, -0.18, cabinetH * 0.65, d / 2 + 0.012, materials.metalBrushed, 'vanity_handle_l')
  );
  vanity.add(
    makeBox(0.14, 0.02, 0.025, 0.18, cabinetH * 0.65, d / 2 + 0.012, materials.metalBrushed, 'vanity_handle_r')
  );

  // Vasque en céramique posée sur le meuble
  const sinkTopY = cabinetH + 0.08;
  vanity.add(
    makeBox(0.54, 0.08, 0.36, 0, cabinetH + 0.04, 0.02, materials.ceramic, 'vanity_basin')
  );

  // Robinet
  vanity.add(
    makeCylinder(0.014, 0.016, 0.16, 8, 0, sinkTopY + 0.08, -0.1, materials.metalBrushed, 'vanity_faucet_stem')
  );
  vanity.add(
    makeBox(0.02, 0.02, 0.11, 0, sinkTopY + 0.15, -0.05, materials.metalBrushed, 'vanity_faucet_spout')
  );

  // Miroir encadré (posé à y = 1.15 m, dos vers -Z)
  const mirrorW = 0.72;
  const mirrorH = 0.82;
  const mirrorY = 1.54;
  vanity.add(
    makeBox(mirrorW + 0.06, mirrorH + 0.06, 0.03, 0, mirrorY, -d / 2 + 0.02, materials.woodTrim, 'mirror_frame')
  );
  vanity.add(
    makeBox(mirrorW, mirrorH, 0.015, 0, mirrorY, -d / 2 + 0.038, materials.metalBrushed, 'mirror_surface')
  );

  return vanity;
}

/**
 * Construit des toilettes en volume (réservoir + cuvette + abattant).
 */
function buildToilet(materials) {
  const toilet = new THREE.Group();
  toilet.name = 'bathroom_toilet';

  // Réservoir arrière
  toilet.add(
    makeBox(0.42, 0.42, 0.18, 0, 0.58, -0.22, materials.ceramic, 'toilet_cistern')
  );
  // Pied / cuvette
  toilet.add(
    makeBox(0.38, 0.38, 0.44, 0, 0.19, 0.04, materials.ceramic, 'toilet_bowl')
  );
  // Abattant
  toilet.add(
    makeBox(0.4, 0.035, 0.45, 0, 0.395, 0.04, materials.trimWhite, 'toilet_seat')
  );

  return toilet;
}

/**
 * Construit un porte-serviettes mural avec serviette pliée.
 */
function buildTowelRack(materials) {
  const rack = new THREE.Group();
  rack.name = 'bathroom_towel_rack';

  // Barre horizontale + 2 supports muraux (dos vers -Z)
  rack.add(
    makeCylinder(0.012, 0.012, 0.56, 8, 0, 0, 0.06, materials.metalBrushed, 'towel_bar')
  );
  [-0.24, 0.24].forEach((bx, i) => {
    rack.add(
      makeBox(0.025, 0.025, 0.07, bx, 0, 0.03, materials.metalBrushed, `towel_bracket_${i}`)
    );
  });

  // Serviette suspendue / pliée en volume
  rack.add(
    makeBox(0.36, 0.42, 0.03, 0, -0.18, 0.06, materials.fabricLinen, 'towel_fabric')
  );

  return rack;
}

/**
 * Assemble un groupe salle de bain complet.
 */
export function buildBathroom({ materials, options = {} } = {}) {
  if (!materials) {
    throw new Error('buildBathroom requiert un objet `materials` issu de createSharedMaterials().');
  }

  const group = new THREE.Group();
  group.name = options.name || 'bathroom_furniture';

  const shower = buildShower(materials);
  shower.position.set(-1.25, 0, -1.25);
  group.add(shower);

  const vanity = buildVanityAndMirror(materials);
  vanity.position.set(0.55, 0, -1.02);
  group.add(vanity);

  const toilet = buildToilet(materials);
  toilet.position.set(1.05, 0, 0.45);
  toilet.rotation.y = -Math.PI / 2; // Orienté vers le centre
  group.add(toilet);

  const towelRack = buildTowelRack(materials);
  towelRack.position.set(-0.1, 1.25, -1.24);
  group.add(towelRack);

  if (options.position) {
    group.position.set(...options.position);
  }
  if (typeof options.rotationY === 'number') {
    group.rotation.y = options.rotationY;
  }

  return group;
}
