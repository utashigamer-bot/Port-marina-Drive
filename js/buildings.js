// Bâtiments détaillés OSM — module livré par ChatGPT à Léo-Paul (2027-01-01),
// intégré par Jarvis : géométries fusionnées par matériau (perf PC modeste),
// ombres activées, compteurs exposés. Fenêtres/portes instanciées d'origine.
import * as THREE from 'three';
import {mergeGeometries} from '../vendor/addons/utils/BufferGeometryUtils.js';
import {buildingSpec, cleanRing, signedArea} from './building-rules.js?v=20270101-batiments';

// Coordinates are local metres [x,z]. Each record contains id, outer, holes?, tags?.
export function createBuildings(records, {details = true} = {}) {
  const group = new THREE.Group();
  const wallMats = new Map(), windows = [], frames = [], doors = [];
  const wallGeos = new Map(), roofGeos = new Map(); // fusion par matériau/couleur
  const wallMaterial = (color, material) => {
    if (!wallMats.has(color)) wallMats.set(color, new THREE.MeshStandardMaterial({color, map:facadeTexture(material), roughness:material==='glass'?0.3:0.87}));
    return wallMats.get(color);
  };
  const transform = (x,y,z,angle,w,h) => {
    const o = new THREE.Object3D();
    o.position.set(x,y,z); o.rotation.y=angle; o.scale.set(w,h,1); o.updateMatrix();
    return o.matrix.clone();
  };
  for (const record of records) {
    const outer=cleanRing(record.outer);
    if (!outer.length) continue;
    const holes=(record.holes ?? []).map(cleanRing).filter(r=>r.length);
    const spec=buildingSpec(record.tags,record.id);
    const baseY=Number.isFinite(record.baseY)?record.baseY:0;
    const xs=outer.map(p=>p[0]), zs=outer.map(p=>p[1]);
    const x0=Math.min(...xs), x1=Math.max(...xs), z0=Math.min(...zs), z1=Math.max(...zs);
    const rect=outer.length===4 && !holes.length && outer.every(([x,z])=>(x===x0||x===x1)&&(z===z0||z===z1));
    if (!spec.gabled || !rect) {
      // Preserve the total tagged height when the roof shape is unsupported.
      spec.wall=spec.height; spec.roof=0;
    }
    const doorEdge=outer.findIndex(([x,z],i)=>Math.hypot(x-outer[(i+1)%outer.length][0],z-outer[(i+1)%outer.length][1])>=3);
    const shape=new THREE.Shape(outer.map(([x,z])=>new THREE.Vector2(x,-z)));
    for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x,z])=>new THREE.Vector2(x,-z))));
    const geo=new THREE.ExtrudeGeometry(shape,{depth:spec.wall,bevelEnabled:false,steps:1});
    geo.rotateX(-Math.PI/2);
    geo.translate(0,baseY,0); // ancre le bâtiment sur le MNT du terrain
    const wkey=spec.color+'|'+spec.material;
    if(!wallGeos.has(wkey)) wallGeos.set(wkey,{mat:wallMaterial(spec.color,spec.material),geos:[]});
    wallGeos.get(wkey).geos.push(geo);
    // Flat roof for general footprints. Gabled roofs are supported on axis-aligned rectangles.

    if (spec.gabled && rect) {
      const alongX=(x1-x0)>=(z1-z0), y=spec.wall, h=spec.roof;
      const A=[x0,y+baseY,z0], B=[x1,y+baseY,z0], C=[x1,y+baseY,z1], D=[x0,y+baseY,z1];
      const E=alongX?[x0,y+h+baseY,(z0+z1)/2]:[(x0+x1)/2,y+h+baseY,z0];
      const F=alongX?[x1,y+h+baseY,(z0+z1)/2]:[(x0+x1)/2,y+h+baseY,z1];
      const tris=alongX?[A,E,B,B,E,F,D,C,E,C,F,E,A,D,E,B,F,C]:[A,D,E,D,F,E,B,E,C,C,E,F,A,E,B,D,C,F];
      const rg=new THREE.BufferGeometry();
      rg.setAttribute('position',new THREE.Float32BufferAttribute(tris.flat(),3)); rg.computeVertexNormals();
      rg.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(tris.length*2),2));
      const rcol=({metal:0x777e81,slate:0x535b64,tiles:0x99533d,concrete:0x92908a}[record.tags?.['roof:material']] ?? 0x795044);
      if(!roofGeos.has(rcol)) roofGeos.set(rcol,[]);
      roofGeos.get(rcol).push(rg);
    }
    for (const ring of [outer,...holes]) {
      const isHole=ring!==outer;
      const sign=(signedArea(ring)>0?1:-1)*(isHole?-1:1);
      for (let i=0;i<ring.length;i++) {
        const [ax,az]=ring[i], [bx,bz]=ring[(i+1)%ring.length];
        const dx=bx-ax, dz=bz-az, len=Math.hypot(dx,dz);
        if (len<2) continue;
        const nx=sign*dz/len, nz=-sign*dx/len, angle=Math.atan2(nx,nz);
        const cols=Math.floor((len-1)/2.8);
        const doorHere=!isHole && i===doorEdge && len>=3;
        if (doorHere && details) doors.push(transform((ax+bx)/2+nx*0.055,baseY+1.05,(az+bz)/2+nz*0.055,angle,0.92,2.02,0.07));
        if (!details) continue;
        for (let f=0;f<spec.floors;f++) for(let c=0;c<cols;c++) {
          const t=(c+1)/(cols+1);
          if (doorHere && f===0 && Math.abs(t-0.5)*len<1.5) continue;
          const y=(f+0.58)*spec.wall/spec.floors;
          const h=Math.min(1.45,spec.wall/spec.floors*0.55);
          const w=Math.min(1.25,len/(cols+1)*0.55);
          const wx=ax+t*dx+nx*0.045, wz=az+t*dz+nz*0.045;
          // Cadre = 1 plan légèrement plus grand derrière la vitre (2 triangles)
          // au lieu de 4 boîtes (48 triangles) : même lisibilité, perf N150.
          frames.push(transform(wx,baseY+y,wz,angle,w+0.14,h+0.14));
          windows.push(transform(ax+t*dx+nx*0.065,baseY+y,az+t*dz+nz*0.065,angle,w,h));
        }
      }
    }
  }
  const addInstances=(matrices,color,geometry)=>{
    if (!matrices.length) { geometry?.dispose(); return; }
    const obj=new THREE.InstancedMesh(geometry || new THREE.PlaneGeometry(1,1),new THREE.MeshStandardMaterial({color,roughness:0.35,side:THREE.DoubleSide}),matrices.length);
    matrices.forEach((m,i)=>obj.setMatrixAt(i,m)); obj.instanceMatrix.needsUpdate=true;
    obj.castShadow=false; obj.receiveShadow=false; obj.userData.noShadow=true; group.add(obj);
  };
  // Fusion : 1 maillage par matériau de mur / couleur de toit, au lieu d'1 par bâtiment
  for(const {mat,geos} of wallGeos.values()){
    const merged=geos.length>1?mergeGeometries(geos,false):geos[0];
    if(merged){const m=new THREE.Mesh(merged,mat); m.castShadow=true; m.receiveShadow=true; group.add(m);}
    if(merged!==geos[0]) geos.forEach(g=>g.dispose());
  }
  for(const [rcol,geos] of roofGeos){
    const merged=geos.length>1?mergeGeometries(geos,false):geos[0];
    if(merged){const m=new THREE.Mesh(merged,new THREE.MeshStandardMaterial({color:rcol,side:THREE.DoubleSide,roughness:0.9})); m.castShadow=true; m.receiveShadow=true; group.add(m);}
    if(merged!==geos[0]) geos.forEach(g=>g.dispose());
  }
  addInstances(frames,0xb6aea0,new THREE.PlaneGeometry(1,1));
  addInstances(windows,0x354f60,new THREE.PlaneGeometry(1,1));
  addInstances(doors,0x604536,new THREE.BoxGeometry(1,1,1));
  group.traverse(o=>{ if(o.isMesh && !o.userData.noShadow){o.castShadow=true;o.receiveShadow=true;} });
  return {group, counts:{windows:windows.length,doors:doors.length,wallMeshes:wallGeos.size,roofMeshes:roofGeos.size}, dispose() {
    const geometries=new Set(), materials=new Set();
    group.traverse(o=>{if(o.geometry) geometries.add(o.geometry); if(o.material) for(const m of Array.isArray(o.material)?o.material:[o.material]) materials.add(m);});
    geometries.forEach(g=>g.dispose()); materials.forEach(m=>m.dispose());
  }};
}

const textureCache = new Map();
function facadeTexture(kind) {
  // A small repeating tile, shared by every facade of the same material.
  if (textureCache.has(kind)) return textureCache.get(kind);
  const size=128, data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const noise=((Math.imul(x+17,374761393)^Math.imul(y+31,668265263))>>>0)%17-8;
    let v=239+noise;
    if(kind==='brick' || kind==='stone') {
      const rowHeight=kind==='brick'?8:16, width=kind==='brick'?24:32;
      const row=Math.floor(y/rowHeight), xx=(x+(row%2)*Math.floor(width/2))%width;
      const joint=y%rowHeight<2 || xx<2;
      v=joint?175:228+noise+((Math.floor((x+(row%2)*Math.floor(width/2))/width)*13+row*7)%17);
    } else if(kind==='wood') {
      v=x%12<1?170:225+noise+Math.round(7*Math.sin(y*0.15+x));
    } else if(kind==='glass') {
      v=210+Math.round(25*Math.sin((x+y)*0.04));
    }
    const i=(y*size+x)*4;
    data[i]=data[i+1]=data[i+2]=Math.max(0,Math.min(255,v)); data[i+3]=255;
  }
  const tex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.repeat.set(0.5,0.5);
  tex.magFilter=THREE.LinearFilter; tex.minFilter=THREE.LinearMipMapLinearFilter;
  tex.generateMipmaps=true; tex.needsUpdate=true;
  textureCache.set(kind,tex);
  return tex;
}

