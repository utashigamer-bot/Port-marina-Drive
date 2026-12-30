import * as THREE from 'three';

// Densification locale (Jarvis, 2026-12-30) : le monde Gemini livré ne compte
// que 13 bâtiments, les villes paraissent vides en rendu réel. Cette couche
// ajoute, en instancié léger pour Intel N150, des immeubles/maisons le long
// des routes connues, arbres et lampadaires, sans modifier les fichiers Gemini.
const ROUTES = [
  { pts: [[-240,740],[-140,620],[-110,560],[-170,420],[-250,260]], town: 'Port Marina', density: 1 },
  { pts: [[-250,260],[-230,-40],[-180,-240],[-130,-340],[-90,-560]], town: 'Bellevue-sur-Mer', density: 0.55 },
  { pts: [[170,-360],[360,-420],[560,-480],[740,-520],[820,-280]], town: 'Val-des-Pins', density: 0.8 },
  { pts: [[-110,560],[60,550],[290,530],[540,460],[680,180]], town: 'Transversale', density: 0.35 },
];
function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function facadeTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0,0,128,256);
  for (let r=0;r<8;r++) for (let col=0;col<4;col++) {
    x.fillStyle = (r+col)%5===0 ? '#9fc6dd' : '#2b3a46';
    x.fillRect(10+col*30, 14+r*30, 18, 20);
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.strokeRect(10+col*30, 14+r*30, 18, 20);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function buildCityLayer({ getGroundHeight, avoid = [] }) {
  const group = new THREE.Group(); group.name = 'city_density_layer_jarvis';
  const colliders = [];
  const rand = seeded(20261230);
  const placements = [];
  for (const route of ROUTES) {
    const curve = new THREE.CatmullRomCurve3(route.pts.map(([x,z]) => new THREE.Vector3(x,0,z)), false, 'catmullrom', 0.45);
    const len = curve.getLength();
    for (let d = 18; d < len - 10; d += 26) {
      const t = d / len, p = curve.getPointAt(t), tan = curve.getTangentAt(t);
      const nx = -tan.z, nz = tan.x;
      for (const side of [-1, 1]) {
        if (rand() > route.density) continue;
        const off = 17 + rand() * 16;
        const x = p.x + nx * side * off, z = p.z + nz * side * off;
        const h = getGroundHeight(x, z);
        if (h < 1.2 || h > 130) continue;
        if (Math.abs(getGroundHeight(x+6,z)-h) > 3.2 || Math.abs(getGroundHeight(x,z+6)-h) > 3.2) continue;
        if (avoid.some(a => Math.hypot(a.x-x, a.z-z) < 24)) continue;
        if (placements.some(a => Math.hypot(a.x-x, a.z-z) < 19)) continue;
        const floors = route.town === 'Port Marina' ? 2 + Math.floor(rand()*5)
          : route.town === 'Val-des-Pins' ? 2 + Math.floor(rand()*4) : 1 + Math.floor(rand()*3);
        placements.push({ x, z, h, yaw: Math.atan2(tan.x, tan.z) + (side>0?0:Math.PI),
          w: 10+rand()*6, d: 9+rand()*5, height: floors*3.1, town: route.town });
      }
    }
  }
  const palette = [0xd9cfc1,0x8ea8b8,0xc99c72,0xe6ddcf,0xb7c4c9,0xd8b48f,0xa8b8a2];
  const bodyGeo = new THREE.BoxGeometry(1,1,1); bodyGeo.translate(0,0.5,0);
  const bodyMat = new THREE.MeshStandardMaterial({ map: facadeTexture(), roughness: .82, metalness: .04 });
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, placements.length);
  const roofGeo = new THREE.BoxGeometry(1,1,1); roofGeo.translate(0,0.5,0);
  const roofs = new THREE.InstancedMesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0x4c3a30, roughness: .9 }), placements.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  placements.forEach((b,i) => {
    e.set(0,b.yaw,0); q.setFromEuler(e);
    v.set(b.x,b.h-1.2,b.z); sc.set(b.w,b.height+1.2,b.d);
    m.compose(v,q,sc); bodies.setMatrixAt(i,m); bodies.setColorAt(i,col.setHex(palette[i%palette.length]));
    v.set(b.x,b.h+b.height,b.z); sc.set(b.w+0.7,0.55,b.d+0.7);
    m.compose(v,q,sc); roofs.setMatrixAt(i,m);
    const ext = Math.max(b.w,b.d)*0.62;
    colliders.push({ minX:b.x-ext, maxX:b.x+ext, minZ:b.z-ext, maxZ:b.z+ext, y:b.h-1, h:b.height+2 });
  });
  bodies.receiveShadow = true; roofs.receiveShadow = true;
  group.add(bodies, roofs);

  // Arbres + lampadaires instanciés le long des mêmes routes
  const treePts = [], lampPts = [];
  for (const route of ROUTES) {
    const curve = new THREE.CatmullRomCurve3(route.pts.map(([x,z]) => new THREE.Vector3(x,0,z)), false, 'catmullrom', 0.45);
    const len = curve.getLength();
    for (let d=8; d<len; d+=17) {
      const p=curve.getPointAt(d/len), tan=curve.getTangentAt(d/len), nx=-tan.z, nz=tan.x;
      for (const side of [-1,1]) {
        const x=p.x+nx*side*8.2, z=p.z+nz*side*8.2, h=getGroundHeight(x,z);
        if (h<0.8) continue;
        if ((Math.floor(d/17)+(side>0?0:1))%2===0) lampPts.push({x,z,h}); else treePts.push({x,z,h,s:.8+rand()*.7});
      }
    }
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16,.22,2.6,6),
    new THREE.MeshStandardMaterial({color:0x5a4230,roughness:.95}), treePts.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7,1),
    new THREE.MeshStandardMaterial({color:0x3f6b35,roughness:.95,flatShading:true}), treePts.length);
  treePts.forEach((p,i)=>{ e.set(0,rand()*6.28,0); q.setFromEuler(e);
    v.set(p.x,p.h+1.3*p.s,p.z); sc.set(p.s,p.s,p.s); m.compose(v,q,sc); trunk.setMatrixAt(i,m);
    v.set(p.x,p.h+(2.6+1.4)*p.s,p.z); m.compose(v,q,sc); crown.setMatrixAt(i,m);
    colliders.push({circle:true,x:p.x,z:p.z,r:.45,y:p.h,h:5}); });
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.09,5.4,6),
    new THREE.MeshStandardMaterial({color:0x39424c,roughness:.6,metalness:.5}), lampPts.length);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(.9,.16,.3),
    new THREE.MeshStandardMaterial({color:0xfff2c4,emissive:0xffdf8a,emissiveIntensity:.55}), lampPts.length);
  lampPts.forEach((p,i)=>{ e.set(0,0,0); q.setFromEuler(e); sc.set(1,1,1);
    v.set(p.x,p.h+2.7,p.z); m.compose(v,q,sc); pole.setMatrixAt(i,m);
    v.set(p.x,p.h+5.45,p.z); m.compose(v,q,sc); head.setMatrixAt(i,m); });
  group.add(trunk,crown,pole,head);
  return { group, colliders, counts: { buildings: placements.length, trees: treePts.length, lamps: lampPts.length } };
}
