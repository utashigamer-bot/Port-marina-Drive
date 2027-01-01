import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/addons/libs-meshopt.js';

// Voitures reprises de BMW Drive 3D (fichier local homeforge3d/index.html,
// lignes 702-733 et 1205-1232), sans modifier l'ancien jeu ni son dépôt.
// Modèles 3D détaillés d'artistes, licence CC BY 4.0, pas officiels BMW.
// Rien n'est ajouté sur les carrosseries.
const MODELS=[
 {id:"m2",name:"BMW M2",sub:"Coupé · G87 (2024)",body:"coupe",L:4.58,W:1.89,H:1.40,power:"480 ch",accel:"4,0 s",vmax:"250 km/h",extra:"285 km/h pack M Driver",engine:"6 cyl. 3.0 biturbo"},
 {id:"m3",name:"BMW M3",sub:"Berline · G80",body:"sedan",L:4.80,W:1.90,H:1.44,power:"480 ch",accel:"4,2 s",vmax:"250 km/h",extra:"Boîte manuelle 6 rapports",engine:"6 cyl. 3.0 biturbo"},
 {id:"m4",name:"BMW M4",sub:"Coupé · G82",body:"coupe",L:4.80,W:1.92,H:1.40,power:"480 ch",accel:"4,2 s",vmax:"250 km/h",extra:"Boîte manuelle 6 rapports",engine:"6 cyl. 3.0 biturbo"},
 {id:"m4c",name:"BMW M4 Competition",sub:"Coupé M xDrive · G82 (2024)",body:"coupe",L:4.80,W:1.92,H:1.40,power:"530 ch",accel:"3,5 s",vmax:"250 km/h",extra:"290 km/h pack M Driver",engine:"6 cyl. 3.0 biturbo"},
 {id:"m5",name:"BMW M5",sub:"Berline hybride · G90 (2024)",body:"sedan",L:5.10,W:1.97,H:1.51,power:"727 ch",accel:"3,5 s",vmax:"250 km/h",extra:"305 km/h pack M Driver",engine:"V8 4.4 biturbo hybride"},
 {id:"m8",name:"BMW M8 Competition",sub:"Coupé · F92",body:"gt",L:4.87,W:1.91,H:1.36,power:"625 ch",accel:"3,2 s",vmax:"250 km/h",extra:"305 km/h pack M Driver",engine:"V8 4.4 biturbo"},
 {id:"x5m",name:"BMW X5 M Competition",sub:"SUV · F95 (2023)",body:"suv",L:4.94,W:2.01,H:1.75,power:"625 ch",accel:"3,9 s",vmax:"250 km/h",extra:"285 km/h pack M Driver",engine:"V8 4.4 biturbo 48 V"},
 {id:"x6m",name:"BMW X6 M Competition",sub:"SUV coupé · F96 (2023)",body:"suvcoupe",L:4.96,W:2.02,H:1.70,power:"625 ch",accel:"3,9 s",vmax:"250 km/h",extra:"285 km/h pack M Driver",engine:"V8 4.4 biturbo 48 V"},
 {id:"xm",name:"BMW XM Label",sub:"SUV hybride · G09",body:"xm",L:5.11,W:2.01,H:1.76,power:"748 ch",accel:"3,8 s",vmax:"250 km/h",extra:"290 km/h pack M Driver",engine:"V8 4.4 hybride rechargeable"},
 {id:"i4",name:"BMW i4 M50",sub:"Gran Coupé électrique",body:"ev",L:4.78,W:1.85,H:1.45,power:"544 ch",accel:"3,9 s",vmax:"225 km/h",extra:"Autonomie max ≈ 520 km",engine:"100 % électrique"},
 {id:"ix",name:"BMW iX M60",sub:"SUV électrique",body:"evsuv",L:4.96,W:1.97,H:1.70,power:"619 ch",accel:"3,8 s",vmax:"250 km/h",extra:"Autonomie max ≈ 566 km",engine:"100 % électrique"}
];

/* Vrais modèles 3D détaillés (glTF/GLB, licence CC BY 4.0, attribution ci-dessous).
   Hébergés via CDN jsDelivr (repli raw.githubusercontent), versions épinglées par commit. */
const CARROS="https://cdn.jsdelivr.net/gh/pedrosoandre/carros@e51f72746a6adf84836aef63aebc2a3c4968bf05/assets/";
const CARROS_RAW="https://raw.githubusercontent.com/pedrosoandre/carros/e51f72746a6adf84836aef63aebc2a3c4968bf05/assets/";
const REAL={
 m2:{file:"bmw-m2.glb",label:"BMW M2 (exact)",credit:"Manuel Contento",src:"https://sketchfab.com/3d-models/none-394feedd0a0742c595917c7b0f6edcad",paint:/MAT_LIVERY/,glass:/MAT_GLASS/,rim:/MAT_RIM/},
 m3:{file:"bmw-m3.glb",label:"BMW M3 Competition Touring G81",credit:"Black Snow",src:"https://sketchfab.com/3d-models/e2a4d608b2034e639c7eb6a2ef8dbfa1",paint:/^m3g81law$/,glass:/Glass_(Dark|Saphir)/,rim:/Wheel1A_Rim/},
 m4:{file:"bmw-g82-m4.glb",label:"BMW M4 G82 (exact)",credit:"vecarz",src:"https://sketchfab.com/3d-models/none-bdea1df6c22e4efd9b01a52034789fd7",paint:/PaintTNR|Coloured_Material_008/,glass:/Window_Material1/,rim:/rim_B/},
 m4c:{urls:["https://cdn.jsdelivr.net/gh/lukaizj/car-mod-saas@2a4cbf3b06769d7dff84bfdd3d1f445ef672be1a/public/models/bmw-m4.web.glb","https://raw.githubusercontent.com/lukaizj/car-mod-saas/2a4cbf3b06769d7dff84bfdd3d1f445ef672be1a/public/models/bmw-m4.web.glb"],label:"BMW M4 Competition (exact)",credit:"SRT Performance",src:"https://sketchfab.com/3d-models/bmw-m4-competition-m-package-5c0a2dafb1ad408d9fc9eeef9aee531b",paint:/Meshesbody|Mesheszx1/,glass:/Mesheswindows/,rim:/m8rim/},
 m5:{urls:["https://cdn.jsdelivr.net/gh/5krm/m5cs@450c7c1915d5f1cdfc5bf300383c7fb8e6b9da13/public/models/bmw-m5-cs/scene.min.glb","https://raw.githubusercontent.com/5krm/m5cs/450c7c1915d5f1cdfc5bf300383c7fb8e6b9da13/public/models/bmw-m5-cs/scene.min.glb"],label:"BMW M5 CS F90",credit:"fvrenbld",paint:/Bodyshell|Bonnet|Boot|DoorColor/,glass:/Window/,rim:/Hub/},
 m8:{file:"bmw-m6.glb",label:"BMW M6 Gran Coupé (le plus proche)",credit:"Black Snow",src:"https://sketchfab.com/3d-models/none-f132152d91dd41bda8ae806ad6e4a5d2",paint:/f06d_(body|pink)/,glass:/quati_glass/,rim:/flanje_wheel/},
 x5m:{file:"bmw-x5.glb",label:"BMW X5 M Competition 2020 (exact)",credit:"David_Holiday",src:"https://sketchfab.com/3d-models/9b211d525797457e988c903f67d0b753",paint:/Color_M08|Marina_Bay_Blue|paint1Mtl/,glass:/^Windows$|HeadLights_Glass/,rim:/Rims1|CSB_Rim/},
 x6m:{file:"bmw-x6m-competition.glb",label:"BMW X6 M Competition (exact)",credit:"vecarz",src:"https://sketchfab.com/3d-models/none-3979a908081948e0971f5a5380b60a0f",paint:/^body$/,glass:/^glass$/,rim:/^rim[12]$/},
 xm:{file:"bmw-x7.glb",label:"BMW X7 M60i (grand SUV le plus proche)",credit:"Nazh Design",src:"https://sketchfab.com/3d-models/05fe5fcdec714aa7b23b226c0aec51ad",paint:null,glass:null,rim:null},
 i4:{file:"bmw-i8.glb",label:"BMW i8 (électrique BMW le plus proche)",credit:"vecarz",src:"https://sketchfab.com/3d-models/b7108d20560c43e2b0a2d1473b311cfb",paint:/Paint_Material1|Coloured_Material1/,glass:/Window_Material1/,rim:/Wheel1A_3D/},
 ix:{file:"bmw-x3.glb",label:"BMW X3 2020 (SUV BMW le plus proche)",credit:"tonielpro520",src:"https://sketchfab.com/3d-models/5142078aebec406688e19401985050ec",paint:/Carro_Pintura/,glass:/Carro_Vidros/,rim:/Carro_Roda/}
};
const COLORS=[["Bleu M","#1c69d4"],["Bleu nuit","#12275e"],["Noir carbone","#101216"],["Gris Brooklyn","#8d939c"],["Argent","#c9ccd1"],["Blanc alpin","#f2f3f5"],["Rouge Melbourne","#b01e28"],["Vert Île de Man","#0d5c46"],["Jaune São Paulo","#c8d92e"],["Violet Twilight","#4b2a63"],["Orange Sunset","#d96a1e"],["Gris Dravit","#4a4d52"]];

function normalizeReal(group,m){
  group.updateMatrixWorld(true);
  const hide=[];
  group.traverse(o=>{if(o.isMesh){
    o.geometry.computeBoundingBox();
    const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    const sz=b.getSize(new THREE.Vector3());
    /* plaque/sol parasite du modèle source (ex. plan « Piano » de la M2) */
    if(sz.y<0.02*Math.max(sz.x,sz.z)&&Math.max(sz.x,sz.z)>0)hide.push(o);
  }});
  hide.forEach(o=>o.visible=false);
  group.updateMatrixWorld(true);
  const box=new THREE.Box3();
  group.traverse(o=>{if(o.isMesh&&o.visible){
    o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
  }});
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  const lengthAxisX=size.x>=size.z;
  const scale=m.L/Math.max(size.x,size.z);
  const wrap=new THREE.Group();
  group.position.set(-center.x,-box.min.y,-center.z);
  wrap.add(group);
  wrap.scale.setScalar(scale);
  if(!lengthAxisX)wrap.rotation.y=Math.PI/2; /* avant +Z des modèles source -> +X */
  const outer=new THREE.Group();outer.add(wrap);outer.position.y=0.12;
  return outer;
}
const cache = new Map();
function fallbackCar(m) {
  // Version stylisée provisoire si le GLB ne charge pas (même principe que
  // l'ancien jeu : affichage immédiat, remplacé par le vrai modèle).
  const g = new THREE.Group(); g.name = 'fallback_' + m.id;
  const paint = new THREE.MeshStandardMaterial({ color: 0x1c69d4, roughness: .35, metalness: .55 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x16222e, roughness: .15, metalness: .4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: .8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(m.L, m.H*0.52, m.W), paint);
  body.position.y = m.H*0.42; g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(m.L*0.48, m.H*0.46, m.W*0.86), glass);
  cabin.position.set(-m.L*0.04, m.H*0.82, 0); g.add(cabin);
  const wheelGeo = new THREE.CylinderGeometry(0.36,0.36,0.28,20); wheelGeo.rotateX(Math.PI/2);
  for (const [x,z] of [[m.L*0.32,m.W/2],[m.L*0.32,-m.W/2],[-m.L*0.32,m.W/2],[-m.L*0.32,-m.W/2]]) {
    const w = new THREE.Mesh(wheelGeo, dark); w.position.set(x,0.36,z); w.name='wheel'; g.add(w);
  }
  return g;
}
export async function loadCar(model, onProgress) {
  if (cache.has(model.id)) return cache.get(model.id);
  const cfg = REAL[model.id];
  const localFile = { m4c:'bmw-m4-competition.glb', m5:'bmw-m5-cs.glb' }[model.id] || (cfg && cfg.file);
  const urls = cfg ? ['./models/' + localFile, ...(cfg.urls || [CARROS + cfg.file, CARROS_RAW + cfg.file])] : [];
  let lastErr = null;
  for (const url of urls) {
    try {
      const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(url, ev => {
        if (onProgress && ev.total) onProgress(ev.loaded / ev.total);
      });
      const outer = normalizeReal(gltf.scene, model);
      outer.name = 'car_' + model.id;
      const entry = { group: outer, real: true, model, credit: cfg.credit, label: cfg.label };
      cache.set(model.id, entry); return entry;
    } catch (err) { lastErr = err; }
  }
  const entry = { group: fallbackCar(model), real: false, model, error: lastErr ? String(lastErr.message || lastErr) : 'aucune URL' };
  cache.set(model.id, entry); return entry;
}
export { MODELS, REAL, COLORS };
