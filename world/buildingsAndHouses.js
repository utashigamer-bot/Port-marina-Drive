import * as THREE from 'three';
import { createSharedMaterials } from '../materials.js';
import { buildRoom, disposeGroupGeometries } from '../roomBuilder.js';
import { buildLivingRoom } from '../furniture/livingRoom.js';
import { buildKitchen } from '../furniture/kitchen.js';
import { buildBedroom } from '../furniture/bedroom.js';
import { buildBathroom } from '../furniture/bathroom.js';

function makeBox(sx, sy, sz, cx, cy, cz, material, name) {
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, cy, cz);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  return mesh;
}

/**
 * Calcule la hauteur d'assise d'un bâtiment sur le terrain en échantillonnant ses 4 coins
 * et son centre, puis ajoute une jupe/socle descendant sous le point le plus bas
 * pour qu'il n'y ait jamais de vide ou de flottement sur les pentes.
 */
function getFoundationMetrics(x, z, width, depth, getGroundHeight) {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const samples = [
    getGroundHeight(x, z),
    getGroundHeight(x - hw, z - hd),
    getGroundHeight(x + hw, z - hd),
    getGroundHeight(x - hw, z + hd),
    getGroundHeight(x + hw, z + hd),
  ];
  const baseY = Math.max(...samples);
  const minY = Math.min(...samples);
  const skirtHeight = Math.max(0.5, baseY - minY + 1.2);
  const skirtCenterY = baseY - skirtHeight * 0.5;
  return { baseY, skirtHeight, skirtCenterY };
}

/**
 * Ajoute des fenêtres en relief (cadre + vitrage + appui) sur une façade en Z (+Z ou -Z).
 */
function addFacadeWindowsZ({
  parent,
  width,
  floorY,
  floorHeight,
  zFace,
  facingSign,
  cols,
  frameMat,
  glassMat,
  prefix,
}) {
  const winW = 1.25;
  const winH = 1.3;
  const sillY = floorY + floorHeight * 0.42;
  const span = width - 2.0;

  for (let c = 0; c < cols; c += 1) {
    const wx = cols === 1 ? 0 : -span * 0.5 + (c / (cols - 1)) * span;
    const wz = zFace + facingSign * 0.04;

    // Appui de fenêtre
    parent.add(
      makeBox(winW + 0.24, 0.08, 0.16, wx, sillY - winH * 0.5 - 0.02, wz + facingSign * 0.02, frameMat, `${prefix}_sill_${c}`)
    );
    // Montants gauche / droit + linteau
    parent.add(
      makeBox(0.09, winH, 0.1, wx - winW * 0.5, sillY, wz, frameMat, `${prefix}_jamb_l_${c}`),
      makeBox(0.09, winH, 0.1, wx + winW * 0.5, sillY, wz, frameMat, `${prefix}_jamb_r_${c}`),
      makeBox(winW + 0.18, 0.09, 0.1, wx, sillY + winH * 0.5, wz, frameMat, `${prefix}_lintel_${c}`)
    );
    // Vitrage
    parent.add(
      makeBox(winW - 0.08, winH - 0.08, 0.025, wx, sillY, wz, glassMat, `${prefix}_glass_${c}`)
    );
  }
}

/**
 * Construit un immeuble ou bâtiment commercial en vrai volume 3D :
 * socle ancré, étages, corniches, balcons, vitrages, portes et toiture.
 */
function buildVolumeBuilding({
  name,
  town,
  x,
  z,
  yaw = 0,
  width,
  depth,
  floors = 3,
  floorHeight = 3.2,
  wallMat,
  trimMat,
  roofMat,
  glassMat,
  hasBalconies = false,
  isShop = false,
  getGroundHeight,
}) {
  const { baseY, skirtHeight, skirtCenterY } = getFoundationMetrics(
    x,
    z,
    width,
    depth,
    getGroundHeight
  );

  const root = new THREE.Group();
  root.name = name;
  root.position.set(x, 0, z);
  root.rotation.y = yaw;

  // Socle / fondation ancré sous le terrain
  root.add(
    makeBox(width + 0.3, skirtHeight, depth + 0.3, 0, skirtCenterY, 0, trimMat, `${name}_foundation`)
  );

  const totalH = floors * floorHeight;

  // Corps principal du bâtiment (posé à baseY)
  root.add(
    makeBox(width, totalH, depth, 0, baseY + totalH * 0.5, 0, wallMat, `${name}_body`)
  );

  // Corniche supérieure et bandeaux d'étage en relief
  root.add(
    makeBox(width + 0.45, 0.28, depth + 0.45, 0, baseY + totalH + 0.14, 0, trimMat, `${name}_cornice`)
  );

  // Toiture en relief (acrotère ou pente légère)
  root.add(
    makeBox(width - 0.4, 0.35, depth - 0.4, 0, baseY + totalH + 0.45, 0, roofMat, `${name}_roof`)
  );

  // Porte d'entrée en volume sur la façade avant (+Z)
  const doorW = isShop ? 1.8 : 1.15;
  const doorH = 2.25;
  root.add(
    makeBox(doorW + 0.22, doorH + 0.14, 0.16, 0, baseY + (doorH + 0.14) * 0.5, depth * 0.5 + 0.05, trimMat, `${name}_door_frame`),
    makeBox(doorW, doorH, 0.08, 0, baseY + doorH * 0.5, depth * 0.5 + 0.08, glassMat, `${name}_door_leaf`)
  );

  // Fenêtres par étage (à partir de l'étage 1 pour les commerces, ou tous étages sinon)
  const cols = Math.max(2, Math.floor((width - 2.0) / 2.6));
  const startFloor = isShop ? 1 : 0;

  for (let f = startFloor; f < floors; f += 1) {
    const fY = baseY + f * floorHeight;

    // Bandeau d'étage
    if (f > 0) {
      root.add(
        makeBox(width + 0.24, 0.14, depth + 0.24, 0, fY, 0, trimMat, `${name}_band_${f}`)
      );
    }

    // Fenêtres façade avant (+Z) et arrière (-Z)
    addFacadeWindowsZ({
      parent: root,
      width,
      floorY: fY,
      floorHeight,
      zFace: depth * 0.5,
      facingSign: 1,
      cols,
      frameMat: trimMat,
      glassMat,
      prefix: `${name}_f${f}_front`,
    });
    addFacadeWindowsZ({
      parent: root,
      width,
      floorY: fY,
      floorHeight,
      zFace: -depth * 0.5,
      facingSign: -1,
      cols,
      frameMat: trimMat,
      glassMat,
      prefix: `${name}_f${f}_back`,
    });

    // Balcons en relief sur les étages supérieurs
    if (hasBalconies && f >= 1) {
      const balcW = Math.min(width - 2.4, 3.6);
      const balcD = 1.05;
      const balcY = fY + 0.12;
      const balcZ = depth * 0.5 + balcD * 0.5;
      root.add(
        makeBox(balcW, 0.16, balcD, 0, balcY, balcZ, trimMat, `${name}_balc_slab_${f}`),
        makeBox(balcW, 0.95, 0.08, 0, balcY + 0.52, depth * 0.5 + balcD - 0.04, trimMat, `${name}_balc_rail_${f}`)
      );
    }
  }

  // Vitrine commerciale au rez-de-chaussée si commerce
  if (isShop) {
    const shopWinW = Math.max(2.0, width * 0.34);
    [-1, 1].forEach((side, idx) => {
      const sx = side * (doorW * 0.5 + shopWinW * 0.5 + 0.55);
      root.add(
        makeBox(shopWinW, 1.75, 0.12, sx, baseY + 1.15, depth * 0.5 + 0.04, glassMat, `${name}_shop_win_${idx}`),
        makeBox(shopWinW + 0.16, 0.1, 0.16, sx, baseY + 2.05, depth * 0.5 + 0.05, trimMat, `${name}_shop_lintel_${idx}`)
      );
    });
  }

  return {
    group: root,
    meta: {
      id: name,
      name,
      town,
      type: isShop ? 'commerce' : 'immeuble',
      visitables: false,
      x,
      y: baseY,
      z,
      yaw,
      width,
      depth,
      height: totalH + 0.6,
    },
  };
}

/**
 * Construit une maison visitable complète en vrai volume :
 * - socle ancré au terrain ;
 * - 4 pièces intérieures assemblées avec `buildRoom` (salon, cuisine, chambre, salle de bain)
 *   et meublées avec `buildLivingRoom`, `buildKitchen`, `buildBedroom` et `buildBathroom` ;
 * - porte d'entrée accessible au sol, encadrements de fenêtres, vitrages et toiture.
 */
function buildVisitableHouse({
  id,
  town,
  x,
  z,
  yaw = 0,
  variant = 'coastalHouse', // 'coastalHouse' | 'portApartment' | 'seafrontVilla'
  sharedMaterials,
  getGroundHeight,
}) {
  const { materials } = sharedMaterials;

  // Dimensions intérieures selon la variante
  const dims =
    variant === 'seafrontVilla'
      ? { livingW: 5.4, livingD: 4.4, kitchenW: 4.6, kitchenD: 4.2, bedW: 4.6, bedD: 4.2, bathW: 3.4, bathD: 3.2 }
      : variant === 'portApartment'
        ? { livingW: 4.2, livingD: 3.8, kitchenW: 3.8, kitchenD: 3.6, bedW: 3.8, bedD: 3.6, bathW: 3.0, bathD: 3.0 }
        : { livingW: 4.8, livingD: 4.2, kitchenW: 4.2, kitchenD: 3.8, bedW: 4.2, bedD: 3.8, bathW: 3.2, bathD: 3.0 };

  const wallThick = 0.2;
  const wallH = 2.7;

  // Empreinte globale de la maison (2x2 pièces accolées)
  const totalW = Math.max(dims.livingW + dims.kitchenW, dims.bedW + dims.bathW) + wallThick * 3;
  const totalD = Math.max(dims.livingD + dims.bedD, dims.kitchenD + dims.bathD) + wallThick * 3;

  const { baseY, skirtHeight, skirtCenterY } = getFoundationMetrics(
    x,
    z,
    totalW,
    totalD,
    getGroundHeight
  );

  const houseGroup = new THREE.Group();
  houseGroup.name = id;
  houseGroup.position.set(x, 0, z);
  houseGroup.rotation.y = yaw;

  // Socle extérieur ancré sous la maison (épargnant le seuil d'entrée avant +Z)
  houseGroup.add(
    makeBox(totalW + 0.4, skirtHeight, totalD + 0.4, 0, skirtCenterY, 0, materials.woodTrim, `${id}_foundation`)
  );

  // Groupe intérieur calé à y = baseY (sol intérieur à y = 0 dans ce groupe)
  const interiorGroup = new THREE.Group();
  interiorGroup.name = `${id}_interior`;
  interiorGroup.position.set(0, baseY, 0);

  // --- Pièce 1 : Salon (avant-gauche, avec ouverture d'entrée sur mur sud +Z) ---
  const livingRoom = buildRoom({
    name: `${id}_salon`,
    width: dims.livingW,
    depth: dims.livingD,
    height: wallH,
    wallThickness: wallThick,
    includeCeiling: false,
    materials,
    wallMaterials: {
      north: materials.wallCoastalBlue,
      west: materials.wallWarmSand,
    },
    openings: {
      south: [{ offset: dims.livingW * 0.5, width: 1.0, bottom: 0, top: 2.1 }],
      east: [{ offset: dims.livingD * 0.5, width: 1.0, bottom: 0, top: 2.1 }],
      north: [{ offset: dims.livingW * 0.5, width: 1.0, bottom: 0, top: 2.1 }],
    },
  });
  livingRoom.position.set(-dims.livingW * 0.5 - wallThick * 0.5, 0, dims.livingD * 0.5 + wallThick * 0.5);
  livingRoom.add(
    buildLivingRoom({
      materials,
      options: { name: `${id}_living_furniture`, position: [0, 0, -0.2] },
    })
  );
  interiorGroup.add(livingRoom);

  // --- Pièce 2 : Cuisine (avant-droite) ---
  const kitchenRoom = buildRoom({
    name: `${id}_cuisine`,
    width: dims.kitchenW,
    depth: dims.kitchenD,
    height: wallH,
    wallThickness: wallThick,
    includeCeiling: false,
    materials,
    wallMaterials: {
      north: materials.wallLight,
      east: materials.wallWarmSand,
    },
    openings: {
      west: [{ offset: dims.kitchenD * 0.5, width: 1.0, bottom: 0, top: 2.1 }],
      north: [{ offset: dims.kitchenW * 0.5, width: 1.0, bottom: 0, top: 2.1 }],
    },
  });
  kitchenRoom.position.set(dims.kitchenW * 0.5 + wallThick * 0.5, 0, dims.kitchenD * 0.5 + wallThick * 0.5);
  kitchenRoom.add(
    buildKitchen({
      materials,
      options: {
        name: `${id}_kitchen_furniture`,
        position: [0, 0, -0.25],
        counterLength: Math.min(2.6, dims.kitchenW - 1.4),
        includeIsland: variant === 'seafrontVilla',
      },
    })
  );
  interiorGroup.add(kitchenRoom);

  // --- Pièce 3 : Chambre (arrière-gauche) ---
  const bedroomRoom = buildRoom({
    name: `${id}_chambre`,
    width: dims.bedW,
    depth: dims.bedD,
    height: wallH,
    wallThickness: wallThick,
    includeCeiling: false,
    materials,
    wallMaterials: {
      north: materials.wallCoastalBlue,
      west: materials.wallLight,
    },
    openings: {
      south: [{ offset: dims.bedW * 0.5, width: 1.0, bottom: 0, top: 2.1 }],
      east: [{ offset: dims.bedD * 0.5, width: 0.9, bottom: 0, top: 2.1 }],
    },
  });
  bedroomRoom.position.set(-dims.bedW * 0.5 - wallThick * 0.5, 0, -dims.bedD * 0.5 - wallThick * 0.5);
  bedroomRoom.add(
    buildBedroom({
      materials,
      options: { name: `${id}_bedroom_furniture`, position: [0, 0, 0] },
    })
  );
  interiorGroup.add(bedroomRoom);

  // --- Pièce 4 : Salle de bain (arrière-droite) ---
  const bathroomRoom = buildRoom({
    name: `${id}_salle_de_bain`,
    width: dims.bathW,
    depth: dims.bathD,
    height: wallH,
    wallThickness: wallThick,
    includeCeiling: false,
    materials,
    wallMaterials: {
      north: materials.tileFloor,
      west: materials.tileFloor,
    },
    openings: {
      west: [{ offset: dims.bathD * 0.5, width: 0.9, bottom: 0, top: 2.1 }],
    },
  });
  bathroomRoom.position.set(dims.bathW * 0.5 + wallThick * 0.5, 0, -dims.bathD * 0.5 - wallThick * 0.5);
  bathroomRoom.add(
    buildBathroom({
      materials,
      options: { name: `${id}_bathroom_furniture`, position: [0, 0, 0] },
    })
  );
  interiorGroup.add(bathroomRoom);

  houseGroup.add(interiorGroup);

  // Encadrement de porte d'entrée au niveau du sol (y = baseY) et toiture en bordure
  const frontZ = dims.livingD + wallThick;
  const doorCenterX = -dims.livingW * 0.5 - wallThick * 0.5;
  houseGroup.add(
    makeBox(1.16, 0.1, 0.24, doorCenterX, baseY + 2.14, frontZ, materials.woodTrim, `${id}_entry_lintel`),
    makeBox(0.08, 2.1, 0.24, doorCenterX - 0.54, baseY + 1.05, frontZ, materials.woodTrim, `${id}_entry_jamb_l`),
    makeBox(0.08, 2.1, 0.24, doorCenterX + 0.54, baseY + 1.05, frontZ, materials.woodTrim, `${id}_entry_jamb_r`)
  );

  // Corniche et toiture posées à baseY + wallH
  houseGroup.add(
    makeBox(totalW + 0.3, 0.16, totalD + 0.3, 0, baseY + wallH + 0.08, 0, materials.trimWhite, `${id}_eaves`),
    makeBox(totalW - 0.2, 0.24, totalD - 0.2, 0, baseY + wallH + 0.28, 0, materials.woodTrim, `${id}_roof_slab`)
  );

  // Position de seuil d'entrée en coordonnées mondiales (pour le joueur / test)
  const localEntry = new THREE.Vector3(doorCenterX, baseY, frontZ + 0.8);
  const worldEntry = localEntry.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(x, 0, z));

  return {
    group: houseGroup,
    interiorGroup,
    meta: {
      id,
      name: id,
      town,
      type: 'maison_visitable',
      variant,
      visitables: true,
      x,
      y: baseY,
      z,
      yaw,
      width: totalW,
      depth: totalD,
      entryPos: { x: worldEntry.x, y: worldEntry.y, z: worldEntry.z },
    },
  };
}

/**
 * Construit tous les bâtiments en relief et maisons visitables des 3 villes :
 * Port Marina, Bellevue-sur-Mer et Val-des-Pins.
 *
 * Retourne { group, buildingsCatalog, dispose }.
 */
export function buildBuildingsAndHouses({ getGroundHeight }) {
  if (typeof getGroundHeight !== 'function') {
    throw new Error('buildBuildingsAndHouses requiert la fonction getGroundHeight(x, z).');
  }

  const group = new THREE.Group();
  group.name = 'world_buildings_and_houses';

  const sharedMaterials = createSharedMaterials();
  const { materials } = sharedMaterials;

  const extraMats = [
    new THREE.MeshStandardMaterial({ color: 0xd9cfc1, roughness: 0.82, metalness: 0.04 }), // Façade claire
    new THREE.MeshStandardMaterial({ color: 0x8ea8b8, roughness: 0.78, metalness: 0.06 }), // Façade côtière bleu-gris
    new THREE.MeshStandardMaterial({ color: 0xc99c72, roughness: 0.8, metalness: 0.05 }),  // Pierre / terre cuite
    new THREE.MeshStandardMaterial({ color: 0x5c646e, roughness: 0.75, metalness: 0.15 }), // Toiture / acrotère
  ];
  const [facadeCream, facadeBlueGrey, facadeTerracotta, roofSlate] = extraMats;

  const buildingsCatalog = [];

  // --- 1. PORT MARINA (Immeubles, commerces portuaires & maisons visitables) ---
  const portSpecs = [
    { name: 'marina_immeuble_1', x: -205, z: 620, yaw: 0.4, w: 12, d: 10, floors: 4, mat: facadeCream, balc: true, shop: false },
    { name: 'marina_commerce_1', x: -185, z: 515, yaw: 0.3, w: 11, d: 9, floors: 2, mat: facadeTerracotta, balc: false, shop: true },
    { name: 'marina_immeuble_2', x: -75, z: 650, yaw: -0.2, w: 13, d: 10, floors: 5, mat: facadeBlueGrey, balc: true, shop: false },
    { name: 'marina_commerce_2', x: -65, z: 485, yaw: -0.35, w: 10, d: 8.5, floors: 2, mat: facadeCream, balc: false, shop: true },
  ];

  portSpecs.forEach((b) => {
    const res = buildVolumeBuilding({
      name: b.name,
      town: 'Port Marina',
      x: b.x,
      z: b.z,
      yaw: b.yaw,
      width: b.w,
      depth: b.d,
      floors: b.floors,
      wallMat: b.mat,
      trimMat: materials.trimWhite,
      roofMat: roofSlate,
      glassMat: materials.glass,
      hasBalconies: b.balc,
      isShop: b.shop,
      getGroundHeight,
    });
    group.add(res.group);
    buildingsCatalog.push(res.meta);
  });

  // Maisons visitables à Port Marina
  const portHouse1 = buildVisitableHouse({
    id: 'maison_visitable_marina_1',
    town: 'Port Marina',
    x: -145,
    z: 455,
    yaw: 0.2,
    variant: 'portApartment',
    sharedMaterials,
    getGroundHeight,
  });
  group.add(portHouse1.group);
  buildingsCatalog.push(portHouse1.meta);

  // --- 2. BELLEVUE-SUR-MER (Maisons côtières, villas & maison visitable) ---
  const bellevueSpecs = [
    { name: 'bellevue_villa_1', x: -215, z: -290, yaw: 0.25, w: 11, d: 9.5, floors: 2, mat: facadeCream, balc: true, shop: false },
    { name: 'bellevue_maison_2', x: -180, z: -435, yaw: 0.4, w: 9.5, d: 8.5, floors: 2, mat: facadeBlueGrey, balc: true, shop: false },
    { name: 'bellevue_commerce_1', x: -85, z: -275, yaw: -0.2, w: 10, d: 8, floors: 2, mat: facadeTerracotta, balc: false, shop: true },
  ];

  bellevueSpecs.forEach((b) => {
    const res = buildVolumeBuilding({
      name: b.name,
      town: 'Bellevue-sur-Mer',
      x: b.x,
      z: b.z,
      yaw: b.yaw,
      width: b.w,
      depth: b.d,
      floors: b.floors,
      wallMat: b.mat,
      trimMat: materials.trimWhite,
      roofMat: roofSlate,
      glassMat: materials.glass,
      hasBalconies: b.balc,
      isShop: b.shop,
      getGroundHeight,
    });
    group.add(res.group);
    buildingsCatalog.push(res.meta);
  });

  const bellevueVillaVisitable = buildVisitableHouse({
    id: 'villa_visitable_bellevue_1',
    town: 'Bellevue-sur-Mer',
    x: -115,
    z: -430,
    yaw: 0.15,
    variant: 'seafrontVilla',
    sharedMaterials,
    getGroundHeight,
  });
  group.add(bellevueVillaVisitable.group);
  buildingsCatalog.push(bellevueVillaVisitable.meta);

  // --- 3. VAL-DES-PINS (Maisons, petits immeubles & maison visitable) ---
  const valSpecs = [
    { name: 'val_immeuble_1', x: 515, z: -545, yaw: -0.2, w: 11.5, d: 9.5, floors: 3, mat: facadeCream, balc: true, shop: false },
    { name: 'val_commerce_1', x: 655, z: -535, yaw: -0.35, w: 10.5, d: 8.5, floors: 2, mat: facadeTerracotta, balc: false, shop: true },
    { name: 'val_immeuble_2', x: 705, z: -385, yaw: -0.5, w: 11, d: 9, floors: 3, mat: facadeBlueGrey, balc: false, shop: false },
  ];

  valSpecs.forEach((b) => {
    const res = buildVolumeBuilding({
      name: b.name,
      town: 'Val-des-Pins',
      x: b.x,
      z: b.z,
      yaw: b.yaw,
      width: b.w,
      depth: b.d,
      floors: b.floors,
      wallMat: b.mat,
      trimMat: materials.trimWhite,
      roofMat: roofSlate,
      glassMat: materials.glass,
      hasBalconies: b.balc,
      isShop: b.shop,
      getGroundHeight,
    });
    group.add(res.group);
    buildingsCatalog.push(res.meta);
  });

  const valHouseVisitable = buildVisitableHouse({
    id: 'maison_visitable_val_des_pins_1',
    town: 'Val-des-Pins',
    x: 615,
    z: -405,
    yaw: -0.25,
    variant: 'coastalHouse',
    sharedMaterials,
    getGroundHeight,
  });
  group.add(valHouseVisitable.group);
  buildingsCatalog.push(valHouseVisitable.meta);

  function dispose() {
    group.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        obj.geometry.dispose();
      }
    });
    disposeGroupGeometries(group);
    extraMats.forEach((m) => m.dispose());
    sharedMaterials.dispose();
  }

  return {
    group,
    buildingsCatalog,
    dispose,
  };
}
