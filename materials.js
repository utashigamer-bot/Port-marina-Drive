import * as THREE from 'three';

/**
 * Fabrique et met en cache les matériaux partagés des intérieurs.
 * Chaque matériau est instancié une seule fois pour limiter la charge GPU/RAM.
 */
export function createSharedMaterials() {
  const materials = {
    // Sols & murs
    woodFloor: new THREE.MeshStandardMaterial({
      color: 0xc49a6c,
      roughness: 0.65,
      metalness: 0.05,
    }),
    darkWoodFloor: new THREE.MeshStandardMaterial({
      color: 0x7c5332,
      roughness: 0.6,
      metalness: 0.05,
    }),
    tileFloor: new THREE.MeshStandardMaterial({
      color: 0xe6e2da,
      roughness: 0.35,
      metalness: 0.05,
    }),
    ceiling: new THREE.MeshStandardMaterial({
      color: 0xf6f5f2,
      roughness: 0.9,
      metalness: 0.0,
    }),
    wallLight: new THREE.MeshStandardMaterial({
      color: 0xf2efe9,
      roughness: 0.85,
      metalness: 0.0,
    }),
    wallCoastalBlue: new THREE.MeshStandardMaterial({
      color: 0xb8cdd8,
      roughness: 0.82,
      metalness: 0.0,
    }),
    wallWarmSand: new THREE.MeshStandardMaterial({
      color: 0xe3d5be,
      roughness: 0.85,
      metalness: 0.0,
    }),

    // Menuiseries, tissus, métaux, céramique, verre
    trimWhite: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.5,
      metalness: 0.05,
    }),
    woodTrim: new THREE.MeshStandardMaterial({
      color: 0x8b5e34,
      roughness: 0.55,
      metalness: 0.05,
    }),
    fabricSofa: new THREE.MeshStandardMaterial({
      color: 0x4f6d7a,
      roughness: 0.92,
      metalness: 0.0,
    }),
    fabricLinen: new THREE.MeshStandardMaterial({
      color: 0xd8cfc2,
      roughness: 0.9,
      metalness: 0.0,
    }),
    metalBrushed: new THREE.MeshStandardMaterial({
      color: 0xb8bec4,
      roughness: 0.3,
      metalness: 0.85,
    }),
    metalDark: new THREE.MeshStandardMaterial({
      color: 0x2c3036,
      roughness: 0.45,
      metalness: 0.75,
    }),
    ceramic: new THREE.MeshStandardMaterial({
      color: 0xf8f9fa,
      roughness: 0.2,
      metalness: 0.05,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xdbeff8,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.35,
    }),
  };

  function dispose() {
    Object.values(materials).forEach((mat) => {
      if (mat && typeof mat.dispose === 'function') {
        mat.dispose();
      }
    });
  }

  return { materials, dispose };
}
