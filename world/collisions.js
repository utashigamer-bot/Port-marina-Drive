import * as THREE from 'three';

/**
 * Extrait les segments de mur (en coordonnées mondiales XZ) d'un groupe maison visitable.
 */
function extractHouseWallSegments(houseGroup) {
  const segments = [];
  houseGroup.updateMatrixWorld(true);

  houseGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.name) return;
    // On cible les segments de mur générés par roomBuilder (`_wall_`)
    if (!obj.name.includes('_wall_')) return;

    obj.geometry.computeBoundingBox();
    const bb = obj.geometry.boundingBox;
    if (!bb) return;

    const sx = (bb.max.x - bb.min.x) * obj.scale.x;
    const sz = (bb.max.z - bb.min.z) * obj.scale.z;

    // On ignore les très petits éléments d'ornement ou d'allège trop fine
    if (Math.max(sx, sz) < 0.35) return;

    const worldCenter = new THREE.Vector3();
    obj.getWorldPosition(worldCenter);

    const worldQuat = new THREE.Quaternion();
    obj.getWorldQuaternion(worldQuat);
    const euler = new THREE.Euler().setFromQuaternion(worldQuat, 'YXZ');
    const yaw = euler.y;

    const halfLen = Math.max(sx, sz) * 0.5;
    const alongX = sx >= sz;
    const localAx = alongX ? -halfLen : 0;
    const localAz = alongX ? 0 : -halfLen;
    const localBx = alongX ? halfLen : 0;
    const localBz = alongX ? 0 : halfLen;

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const ax = worldCenter.x + localAx * cosY + localAz * sinY;
    const az = worldCenter.z - localAx * sinY + localAz * cosY;
    const bx = worldCenter.x + localBx * cosY + localAz * sinY;
    const bz = worldCenter.z - localBx * sinY + localAz * cosY;

    segments.push({
      id: obj.name,
      ax,
      az,
      bx,
      bz,
      thickness: Math.min(sx, sz) || 0.2,
    });
  });

  return segments;
}

/**
 * Construit la liste consolidée de collisions (volumes boîtes, cylindres et segments de murs)
 * à partir des catalogues de bâtiments, accessoires/végétation et routes.
 */
export function buildCollisions({
  buildingsCatalog = [],
  buildingsGroup = null,
  propColliders = [],
  roadNetwork = null,
}) {
  const boxes = [];
  const cylinders = [];
  const segments = [];

  // 1. Bâtiments non visitables (boîte pleine) et seuils/emprises des maisons visitables
  buildingsCatalog.forEach((b) => {
    if (!b.visitables) {
      boxes.push({
        id: b.id,
        kind: 'building',
        town: b.town,
        x: b.x,
        y: b.y + (b.height || 8) * 0.5,
        z: b.z,
        width: b.width,
        height: b.height || 8,
        depth: b.depth,
        yaw: b.yaw || 0,
      });
    } else {
      // Pour une maison visitable, on ajoute un volume de toiture/structure extérieure
      // tout en extrayant les segments de murs intérieurs/extérieurs pour le personnage
      boxes.push({
        id: `${b.id}_outer_shell`,
        kind: 'visitable_house_shell',
        town: b.town,
        x: b.x,
        y: b.y + 2.8,
        z: b.z,
        width: b.width,
        height: 0.6,
        depth: b.depth,
        yaw: b.yaw || 0,
      });
    }
  });

  // 2. Segments de murs des maisons visitables
  if (buildingsGroup) {
    buildingsGroup.children.forEach((child) => {
      if (child.name && child.name.includes('visitable')) {
        const wallSegs = extractHouseWallSegments(child);
        segments.push(...wallSegs);
      }
    });
  }

  // 3. Arbres, palmiers, lampadaires, murets et bateaux
  propColliders.forEach((p) => {
    if (p.kind === 'cylinder') {
      cylinders.push({
        id: p.id,
        x: p.x,
        z: p.z,
        radius: p.radius,
        height: p.height,
      });
    } else if (p.kind === 'box') {
      boxes.push({
        id: p.id,
        kind: 'prop_box',
        x: p.x,
        y: p.y,
        z: p.z,
        width: p.width,
        height: p.height,
        depth: p.depth,
        yaw: p.yaw || 0,
      });
    }
  });

  // 4. Glissières / muret central d'autoroute (segments approximatifs tous les 6 points)
  if (roadNetwork && Array.isArray(roadNetwork.highwaySpine)) {
    const spine = roadNetwork.highwaySpine;
    for (let i = 0; i < spine.length - 6; i += 6) {
      const p1 = spine[i];
      const p2 = spine[i + 6];
      segments.push({
        id: `highway_median_${i}`,
        ax: p1.x,
        az: p1.z,
        bx: p2.x,
        bz: p2.z,
        thickness: 0.5,
      });
    }
  }

  /**
   * Résout simplement une collision circulaire 2D (voiture ou personnage de rayon `radius`)
   * contre les cylindres et segments. Retourne { x, z, hit }.
   */
  function resolveCircleCollision2D(x, z, radius = 0.6) {
    let rx = x;
    let rz = z;
    let hit = false;

    for (let i = 0; i < cylinders.length; i += 1) {
      const c = cylinders[i];
      const dx = rx - c.x;
      const dz = rz - c.z;
      const minDist = radius + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = minDist - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
        hit = true;
      }
    }

    for (let i = 0; i < segments.length; i += 1) {
      const s = segments[i];
      const abx = s.bx - s.ax;
      const abz = s.bz - s.az;
      const lenSq = abx * abx + abz * abz || 1;
      const t = Math.max(0, Math.min(1, ((rx - s.ax) * abx + (rz - s.az) * abz) / lenSq));
      const projX = s.ax + abx * t;
      const projZ = s.az + abz * t;

      const dx = rx - projX;
      const dz = rz - projZ;
      const minDist = radius + (s.thickness || 0.2) * 0.5;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = minDist - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
        hit = true;
      }
    }

    return { x: rx, z: rz, hit };
  }

  return {
    boxes,
    cylinders,
    segments,
    resolveCircleCollision2D,
  };
}
