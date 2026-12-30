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
 * Construit un lit complet orienté vers +Z (tête de lit vers -Z).
 */
function buildBed(materials) {
  const bed = new THREE.Group();
  bed.name = 'bedroom_bed';

  const w = 1.64;
  const l = 2.08;
  const legH = 0.12;
  const frameH = 0.2;
  const frameTopY = legH + frameH; // 0.32 m

  // 4 pieds
  [-1, 1].forEach((sx, ix) => {
    [-1, 1].forEach((sz, iz) => {
      bed.add(
        makeCylinder(
          0.035,
          0.025,
          legH,
          8,
          sx * (w / 2 - 0.08),
          legH / 2,
          sz * (l / 2 - 0.08),
          materials.woodTrim,
          `bed_leg_${ix}_${iz}`
        )
      );
    });
  });

  // Cadre / sommier en bois
  bed.add(
    makeBox(w, frameH, l, 0, legH + frameH / 2, 0, materials.woodTrim, 'bed_frame')
  );

  // Tête de lit en volume côté -Z
  const headboardH = 0.98;
  bed.add(
    makeBox(w + 0.06, headboardH, 0.08, 0, legH + headboardH / 2, -l / 2 + 0.02, materials.woodTrim, 'bed_headboard')
  );
  // Panneau textile centré sur la tête de lit
  bed.add(
    makeBox(w - 0.22, 0.56, 0.03, 0, legH + 0.54, -l / 2 + 0.065, materials.fabricLinen, 'bed_headboard_panel')
  );

  // Matelas posé sur le sommier
  const mattressH = 0.22;
  bed.add(
    makeBox(w - 0.08, mattressH, l - 0.1, 0, frameTopY + mattressH / 2, 0.03, materials.ceramic, 'bed_mattress')
  );

  // Couette couvrant les 2/3 avant du matelas avec retombées latérales
  const duvetTopY = frameTopY + mattressH;
  const duvetLen = l * 0.68;
  const duvetZ = 0.24;
  bed.add(
    makeBox(w - 0.02, 0.07, duvetLen, 0, duvetTopY + 0.035, duvetZ, materials.fabricSofa, 'bed_duvet_top')
  );
  // Retombées gauche/droite de la couette
  [-1, 1].forEach((side, i) => {
    bed.add(
      makeBox(
        0.04,
        0.18,
        duvetLen,
        side * (w / 2 - 0.01),
        duvetTopY - 0.055,
        duvetZ,
        materials.fabricSofa,
        `bed_duvet_side_${i}`
      )
    );
  });

  // 2 oreillers en volume côté tête de lit
  [-0.38, 0.38].forEach((px, i) => {
    const pillow = makeBox(0.56, 0.11, 0.38, px, duvetTopY + 0.055, -l / 2 + 0.34, materials.fabricLinen, `bed_pillow_${i}`);
    pillow.rotation.x = 0.16;
    bed.add(pillow);
  });

  return bed;
}

/**
 * Construit une table de chevet compacte.
 */
function buildNightstand(materials, suffix = '') {
  const stand = new THREE.Group();
  stand.name = `bedroom_nightstand${suffix}`;

  const w = 0.48;
  const d = 0.4;
  const h = 0.48;
  const legH = 0.12;

  [-1, 1].forEach((sx, ix) => {
    [-1, 1].forEach((sz, iz) => {
      stand.add(
        makeBox(0.035, legH, 0.035, sx * (w / 2 - 0.05), legH / 2, sz * (d / 2 - 0.05), materials.woodTrim, `stand_leg_${ix}_${iz}`)
      );
    });
  });

  stand.add(
    makeBox(w, h - legH, d, 0, legH + (h - legH) / 2, 0, materials.woodTrim, 'stand_body')
  );
  stand.add(
    makeBox(w - 0.08, 0.12, 0.025, 0, legH + 0.16, d / 2 + 0.012, materials.trimWhite, 'stand_drawer')
  );
  stand.add(
    makeBox(0.1, 0.016, 0.025, 0, legH + 0.16, d / 2 + 0.03, materials.metalBrushed, 'stand_handle')
  );

  return stand;
}

/**
 * Construit une armoire double en volume avec portes et poignées.
 */
function buildWardrobe(materials) {
  const wardrobe = new THREE.Group();
  wardrobe.name = 'bedroom_wardrobe';

  const w = 1.35;
  const h = 2.05;
  const d = 0.58;
  const plinthH = 0.08;

  wardrobe.add(
    makeBox(w - 0.04, plinthH, d - 0.06, 0, plinthH / 2, -0.02, materials.metalDark, 'wardrobe_plinth')
  );
  wardrobe.add(
    makeBox(w, h - plinthH, d, 0, plinthH + (h - plinthH) / 2, 0, materials.trimWhite, 'wardrobe_body')
  );

  // Rainure centrale séparant 2 portes battantes
  wardrobe.add(
    makeBox(0.015, h - plinthH - 0.06, 0.02, 0, plinthH + (h - plinthH) / 2, d / 2 + 0.005, materials.woodTrim, 'wardrobe_seam')
  );

  // 2 poignées verticales
  [-0.06, 0.06].forEach((hx, i) => {
    wardrobe.add(
      makeBox(0.02, 0.18, 0.035, hx, 1.05, d / 2 + 0.02, materials.metalBrushed, `wardrobe_handle_${i}`)
    );
  });

  return wardrobe;
}

/**
 * Assemble un groupe chambre complet.
 */
export function buildBedroom({ materials, options = {} } = {}) {
  if (!materials) {
    throw new Error('buildBedroom requiert un objet `materials` issu de createSharedMaterials().');
  }

  const group = new THREE.Group();
  group.name = options.name || 'bedroom_furniture';

  const bed = buildBed(materials);
  bed.position.set(0, 0, -0.65);
  group.add(bed);

  const leftStand = buildNightstand(materials, '_left');
  leftStand.position.set(-1.12, 0, -1.25);
  group.add(leftStand);

  const rightStand = buildNightstand(materials, '_right');
  rightStand.position.set(1.12, 0, -1.25);
  group.add(rightStand);

  const wardrobe = buildWardrobe(materials);
  wardrobe.position.set(-1.35, 0, 1.05);
  wardrobe.rotation.y = Math.PI / 2; // Orientée vers l'intérieur de la pièce
  group.add(wardrobe);

  if (options.position) {
    group.position.set(...options.position);
  }
  if (typeof options.rotationY === 'number') {
    group.rotation.y = options.rotationY;
  }

  return group;
}
