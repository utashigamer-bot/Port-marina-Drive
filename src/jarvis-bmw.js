// Port Marina Drive — interfaces Jarvis, couleurs BMW, tout en français.
// La map, la minimap, le streaming et la conduite optimisée viennent de
// Palermo Drive (MIT, © Emanuele Bonura). Les interfaces d'origine sont
// masquées et remplacées par celles-ci ; rien n'est ajouté sur les carrosseries.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/addons/libs-meshopt.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { bmwSoundStart, bmwSoundUpdate, bmwHorn, pmdMusicStart, pmdMusicSet } from './bmw-sound.js';
import { initCockpit } from './pmd-cockpit.js';

// Données constructeur indicatives (versions de référence, vérifiées le 2027-01-01) :
// M4 Competition 510 ch/650 Nm/3,9 s, M3 480 ch/550 Nm/4,2 s, X5 M Competition 625 ch/750 Nm/3,9 s.
const CARS = [
  { id:'m2', name:'BMW M2', short:'M2', file:'models/bmw-m2.glb', L:4.58, W:1.89, wheelbase:2.75, gears:8, accel:10.8, vmax:69.4,
    phys:{mass:1725,powerKw:353,drive:'rwd',fw:0.52,cg:0.46,mu:1.12,muBrake:1.10,launch:8.6,cdA:0.62,lock:0.58,vch:28,tau:0.13,rollG:0.0038,pitchG:0.0032,rollO:7.6,wheel:[0.80,0.366,1.465,-1.302,0.348]}, credit:'Manuel Contento (CC BY 4.0)',
    cat:'Coupé · G87 (2024)', tag:'Compacte et rageuse', bg:'assets/ui/slide-m4-nuit.jpg',
    power:'480 ch', torque:'600 Nm', accelTxt:'4,0 s', top:'250 km/h', engine:'6 cylindres 3,0 L biturbo (S58)',
    gearbox:'Automatique M 8 rapports', drive:'Propulsion', weight:'≈ 1 725 kg', seats:'4 places',
    bars:{Vitesse:90,Accélération:92,'Tenue de route':95} },
  { id:'m3', name:'BMW M3', short:'M3', file:'models/bmw-m3.glb', L:4.80, W:1.90, wheelbase:2.86, gears:6, accel:10.2, vmax:69.4,
    phys:{mass:1705,powerKw:353,drive:'rwd',fw:0.51,cg:0.47,mu:1.10,muBrake:1.08,launch:7.9,cdA:0.64,lock:0.57,vch:27,tau:0.14,rollG:0.0040,pitchG:0.0034,rollO:7.4,wheel:[0.79,0.382,1.545,-1.317,0.360]}, credit:'Black Snow (CC BY 4.0)',
    cat:'Berline · G80', tag:'La berline M, équilibrée au quotidien', bg:'assets/ui/slide-m3-cote.jpg',
    power:'480 ch', torque:'550 Nm', accelTxt:'4,2 s', top:'250 km/h', engine:'6 cylindres 3,0 L biturbo (S58)',
    gearbox:'Manuelle 6 rapports', drive:'Propulsion', weight:'≈ 1 705 kg', seats:'5 places',
    bars:{Vitesse:88,Accélération:88,'Tenue de route':93} },
  { id:'m4', name:'BMW M4', short:'M4', file:'models/bmw-g82-m4.glb', L:4.80, W:1.92, wheelbase:2.86, gears:6, accel:10.2, vmax:69.4,
    phys:{mass:1705,powerKw:353,drive:'rwd',fw:0.51,cg:0.46,mu:1.11,muBrake:1.09,launch:7.9,cdA:0.62,lock:0.57,vch:27,tau:0.135,rollG:0.0039,pitchG:0.0033,rollO:7.5,wheel:[0.87,0.365,1.507,-1.302,0.345]}, credit:'vecarz (CC BY 4.0)',
    cat:'Coupé · G82', tag:'Le coupé M, précis et joueur', bg:'assets/ui/slide-m4-nuit.jpg',
    power:'480 ch', torque:'550 Nm', accelTxt:'4,2 s', top:'250 km/h', engine:'6 cylindres 3,0 L biturbo (S58)',
    gearbox:'Manuelle 6 rapports', drive:'Propulsion', weight:'≈ 1 705 kg', seats:'4 places',
    bars:{Vitesse:88,Accélération:88,'Tenue de route':94} },
  { id:'m4c', name:'BMW M4 Competition', short:'M4 Competition', file:'models/bmw-m4-competition.glb', L:4.80, W:1.92, wheelbase:2.86, gears:8, accel:11.4, vmax:72.2,
    phys:{mass:1775,powerKw:390,drive:'awd',fw:0.52,cg:0.46,mu:1.14,muBrake:1.12,launch:9.7,cdA:0.62,lock:0.56,vch:28,tau:0.13,rollG:0.0037,pitchG:0.0031,rollO:7.7,wheel:[0.80,0.397,1.538,-1.322,0.368]}, credit:'SRT Performance (CC BY 4.0)',
    cat:'Coupé M xDrive · G82 (2024)', tag:'Le coupé M, précis et joueur', bg:'assets/ui/slide-m4-nuit.jpg',
    power:'530 ch', torque:'650 Nm', accelTxt:'3,5 s', top:'250 km/h', engine:'6 cylindres 3,0 L biturbo (S58)',
    gearbox:'Automatique M 8 rapports', drive:'Transmission intégrale M xDrive', weight:'≈ 1 775 kg', seats:'4 places',
    bars:{Vitesse:93,Accélération:95,'Tenue de route':96} },
  { id:'m5', name:'BMW M5', short:'M5', file:'models/bmw-m5-cs.glb', L:5.10, W:1.97, wheelbase:3.00, gears:8, accel:11.8, vmax:72.2,
    phys:{mass:2435,powerKw:535,drive:'awd',fw:0.54,cg:0.50,mu:1.06,muBrake:1.04,launch:9.8,cdA:0.66,lock:0.54,vch:25,tau:0.17,rollG:0.0046,pitchG:0.0038,rollO:6.8,wheel:[0.84,0.378,1.630,-1.412,0.360]}, credit:'fvrenbld (CC BY 4.0), modèle M5 CS F90',
    cat:'Berline hybride · G90 (2024)', tag:'La berline M surpuissante', bg:'assets/ui/slide-m3-cote.jpg',
    power:'727 ch', torque:'1 000 Nm', accelTxt:'3,5 s', top:'250 km/h', engine:'V8 4,4 L biturbo hybride',
    gearbox:'Automatique M 8 rapports', drive:'Transmission intégrale M xDrive', weight:'≈ 2 435 kg', seats:'5 places',
    bars:{Vitesse:94,Accélération:96,'Tenue de route':88} },
  { id:'m8', name:'BMW M8 Competition', short:'M8 Competition', file:'models/bmw-m6.glb', L:4.87, W:1.91, wheelbase:2.83, gears:8, accel:11.6, vmax:72.2,
    phys:{mass:1885,powerKw:460,drive:'awd',fw:0.53,cg:0.47,mu:1.09,muBrake:1.07,launch:10.6,cdA:0.63,lock:0.55,vch:26,tau:0.15,rollG:0.0042,pitchG:0.0035,rollO:7.1,wheel:[0.75,0.352,1.547,-1.404,0.330]}, credit:'Black Snow (CC BY 4.0), modèle M6 Gran Coupé le plus proche',
    cat:'Coupé · F92', tag:'Le grand coupé M', bg:'assets/ui/slide-m4-nuit.jpg',
    power:'625 ch', torque:'750 Nm', accelTxt:'3,2 s', top:'250 km/h', engine:'V8 4,4 L biturbo',
    gearbox:'Automatique M 8 rapports', drive:'Transmission intégrale M xDrive', weight:'≈ 1 885 kg', seats:'4 places',
    bars:{Vitesse:95,Accélération:97,'Tenue de route':90} },
  { id:'x5m', name:'BMW X5 M Competition', short:'X5 M', file:'models/bmw-x5.glb', L:4.94, W:2.01, wheelbase:2.98, gears:8, accel:11.0, vmax:69.4,
    phys:{mass:2475,powerKw:460,drive:'awd',fw:0.54,cg:0.62,mu:1.02,muBrake:1.00,launch:9.1,cdA:0.85,lock:0.54,vch:22,tau:0.19,rollG:0.0062,pitchG:0.0048,rollO:5.9,wheel:[0.86,0.394,1.572,-1.394,0.375]}, credit:'David_Holiday (CC BY 4.0)',
    cat:'SUV · F95 (2023)', tag:'Le SUV M, le V8 qui pousse fort', bg:'assets/ui/slide-x5-port.jpg',
    power:'625 ch', torque:'750 Nm', accelTxt:'3,9 s', top:'250 km/h', engine:'V8 4,4 L biturbo',
    gearbox:'Automatique M 8 rapports', drive:'Transmission intégrale M xDrive', weight:'≈ 2 475 kg', seats:'5 places',
    bars:{Vitesse:90,Accélération:94,'Tenue de route':84} },
  { id:'x6m', name:'BMW X6 M Competition', short:'X6 M', file:'models/bmw-x6m-competition.glb', L:4.96, W:2.02, wheelbase:2.98, gears:8, accel:11.0, vmax:69.4,
    phys:{mass:2450,powerKw:460,drive:'awd',fw:0.54,cg:0.61,mu:1.03,muBrake:1.01,launch:9.1,cdA:0.84,lock:0.54,vch:22,tau:0.185,rollG:0.0060,pitchG:0.0047,rollO:6.0,wheel:[0.845,0.389,1.584,-1.384,0.350]}, credit:'vecarz (CC BY 4.0)',
    cat:'SUV coupé · F96 (2023)', tag:'Le SUV coupé M', bg:'assets/ui/slide-x5-port.jpg',
    power:'625 ch', torque:'750 Nm', accelTxt:'3,9 s', top:'250 km/h', engine:'V8 4,4 L biturbo',
    gearbox:'Automatique M 8 rapports', drive:'Transmission intégrale M xDrive', weight:'≈ 2 450 kg', seats:'5 places',
    bars:{Vitesse:90,Accélération:94,'Tenue de route':85} },
  { id:'xm', name:'BMW XM Label', short:'XM Label', file:'models/bmw-x7.glb', L:5.11, W:2.01, wheelbase:3.11, gears:8, accel:11.2, vmax:69.4,
    phys:{mass:2785,powerKw:550,drive:'awd',fw:0.55,cg:0.66,mu:0.99,muBrake:0.98,launch:9.2,cdA:0.88,lock:0.52,vch:20,tau:0.22,rollG:0.0070,pitchG:0.0054,rollO:5.5,wheel:[0.84,0.400,1.670,-1.400,0.390]}, credit:'Nazh Design (CC BY 4.0), modèle X7 le plus proche',
    cat:'SUV hybride · G09', tag:'Le SUV M hybride extrême', bg:'assets/ui/slide-x5-port.jpg',
    power:'748 ch', torque:'1 000 Nm', accelTxt:'3,8 s', top:'250 km/h', engine:'V8 4,4 L hybride rechargeable',
    gearbox:'Automatique M 8 rapports', drive:'Transmission intégrale M xDrive', weight:'≈ 2 785 kg', seats:'5 places',
    bars:{Vitesse:91,Accélération:95,'Tenue de route':82} },
  { id:'i4', name:'BMW i4 M50', short:'i4 M50', file:'models/bmw-i8.glb', L:4.78, W:1.85, wheelbase:2.86, gears:1, electric:true, accel:10.6, vmax:62.5,
    phys:{mass:2215,powerKw:400,drive:'ev',fw:0.50,cg:0.48,mu:1.05,muBrake:1.03,launch:8.4,cdA:0.58,lock:0.55,vch:25,tau:0.16,rollG:0.0044,pitchG:0.0036,rollO:6.9,regen:1.45,wheel:[0.84,0.384,1.411,-1.444,0.360]}, credit:'vecarz (CC BY 4.0), modèle i8 le plus proche',
    cat:'Gran Coupé électrique', tag:'Électrique, couple immédiat', bg:'assets/ui/slide-m3-cote.jpg',
    power:'544 ch', torque:'795 Nm', accelTxt:'3,9 s', top:'225 km/h', engine:'100 % électrique',
    gearbox:'1 rapport', drive:'Transmission intégrale électrique', weight:'≈ 2 215 kg', seats:'5 places',
    bars:{Vitesse:84,Accélération:94,'Tenue de route':87} },
  { id:'ix', name:'BMW iX M60', short:'iX M60', file:'models/bmw-x3.glb', L:4.96, W:1.97, wheelbase:3.00, gears:1, electric:true, accel:10.8, vmax:69.4,
    phys:{mass:2659,powerKw:455,drive:'ev',fw:0.51,cg:0.60,mu:1.00,muBrake:0.99,launch:8.8,cdA:0.78,lock:0.53,vch:21,tau:0.20,rollG:0.0064,pitchG:0.0050,rollO:6.0,regen:1.70,wheel:[0.83,0.421,1.570,-1.441,0.400]}, credit:'tonielpro520 (CC BY 4.0), modèle X3 le plus proche',
    cat:'SUV électrique', tag:'Le SUV électrique M', bg:'assets/ui/slide-x5-port.jpg',
    power:'619 ch', torque:'1 100 Nm', accelTxt:'3,8 s', top:'250 km/h', engine:'100 % électrique',
    gearbox:'1 rapport', drive:'Transmission intégrale électrique', weight:'≈ 2 659 kg', seats:'5 places',
    bars:{Vitesse:90,Accélération:95,'Tenue de route':83} },
];
let selected = localStorage.getItem('pmd-bmw') || 'm4c';
if (!CARS.some(c => c.id === selected)) selected = 'm4c';
const car = () => CARS.find(c => c.id === selected);
const cache = new Map();
let attachedRoot = null, attachedCar = null, bmwGroup = null;

// Réglages forcés : hors ligne, pas d'écran d'accueil d'origine, minimap bas.
try {
  localStorage.setItem('palermoDrive.onboard.v1', '1');
  const net = JSON.parse(localStorage.getItem('palermoDrive.net.v1') || '{}');
  localStorage.setItem('palermoDrive.net.v1', JSON.stringify({ ...net, offline: true }));
  const st = JSON.parse(localStorage.getItem('palermoDrive.settings.v1') || '{}');
  localStorage.setItem('palermoDrive.settings.v1', JSON.stringify({ ...st, lang: 'en', mapPos: 'bottom', radio: 'off', volume: 0 }));
} catch (e) { /* stockage indisponible */ }
document.documentElement.classList.add('pd-map-low');
document.documentElement.lang = 'fr';
// L'ancien écran de chargement (orange/damier) est retiré du DOM : il ne peut
// plus réapparaître en pleine conduite, même si une transition interne le demande.
document.getElementById('lsq')?.remove();
document.getElementById('loading')?.remove();

// ----- vrai écran de chargement : diaporama dès la première image (index.html), seul écran -----
// L'ancien chargement Palermo est masqué en CSS dans index.html, il ne s'affiche jamais.
// On prend le temps : minimum ~11 s de diaporama, zone élargie préchargée derrière
// (world.hurry maintenu), les 3 BMW + le personnage préchargés, pour rouler fluide ensuite.
{
  const ov = document.getElementById('pmd-load');
  if (ov) {
    const tips = ['Astuce : touche M ou appuie sur la minimap pour la grande carte.',
      'Astuce : touche F pour sortir de ta BMW et te promener dans Port Marina.',
      'Astuce : touche C ou le bouton Vue pour changer de caméra.',
      'Astuce : touche L pour tes phares, K pour le klaxon.',
      'Astuce : Shift pour le turbo, Espace pour le frein à main et la fumée.',
      'Port Marina entière, reconstruite depuis OpenStreetMap.',
      'On précharge la ville autour de toi, pour rouler sans saccades.'];
    const tipEl = ov.querySelector('.pl-tip span') || ov.querySelector('.pl-tip'), barEl = ov.querySelector('.pl-bar i'), pctEl = ov.querySelector('.pl-pct');
    let idx = 0;
    const slideTimer = setInterval(() => {
      const els = ov.querySelectorAll('.pl-slide');
      els[idx].classList.remove('on'); idx = (idx + 1) % els.length; els[idx].classList.add('on');
      tipEl.textContent = tips[idx % tips.length];
    }, 3000);
    const t0 = performance.now();
    let preloaded = false;
    const progTimer = setInterval(() => {
      const load = window.__PMD_LOAD;
      const ready = load && load.progress >= 1;
      const elapsed = performance.now() - t0;
      // préchargement large derrière le diaporama : streaming en mode rapide + modèles
      if (window.__PMD?.world) window.__PMD.world.hurry = 1;
      if (ready && !preloaded) {
        preloaded = true;
        loadCar(car()).catch(() => {}); // seulement la BMW choisie : précharger les 3 chargeait la mémoire iPhone (rechargements aléatoires)
        window.__PMD_loadSuit?.();
        try { window.__PMD?.renderer?.compile(window.__PMD.scene, window.__PMD.camera); } catch (e) {}
      }
      const zonePct = load ? load.progress * 70 : Math.min(25, elapsed / 400);
      const timePct = Math.min(30, elapsed / 11000 * 30);
      const pct = Math.min(99, Math.round(zonePct + timePct));
      barEl.style.width = Math.max(4, pct) + '%';
      pctEl.innerHTML = pct + ' %<small>' + (ready ? 'PRÉPARATION DE LA VILLE' : 'CHARGEMENT DE PALERME') + '</small>';
      if ((ready && elapsed > 11000) || elapsed > 60000) {
        clearInterval(slideTimer); clearInterval(progTimer);
        if (window.__PMD?.world) window.__PMD.world.hurry = false;
        barEl.style.width = '100%'; pctEl.innerHTML = '100 %<small>PRÊT</small>';
        ov.classList.add('out'); setTimeout(() => ov.remove(), 800);
      }
    }, 250);
  }
}


// Fusion carrosserie (refonte fluidité 2027-01-02) : les modèles détaillés
// font 460 à 780 morceaux (M3, X5, i8) = autant de dessins par image, le
// frein principal sur PC modeste. On fusionne les morceaux statiques par
// matériau, transformées cuites : même rendu, quelques dizaines de dessins.
// Roues et optiques restent séparées (animation, phares). Rien sur la
// carrosserie n'est ajouté ni retiré visuellement.
function mergeStaticBody(group, unit = 1) {
  if (new URLSearchParams(location.search).has('nomerge')) return 0;
  // fusion seulement si le modèle est très morcelé (M3, X5 M, i8…) :
  // les autres chargent plus vite tels quels, dessins déjà raisonnables
  let meshCount = 0;
  group.traverse(o => { if (o.isMesh) meshCount++; });
  if (meshCount < 140) return 0;
  // unit : mètres par unité du modèle (les seuils ci-dessous sont en mètres)
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const byMat = new Map();
  group.traverse(o => {
    if (!o.isMesh || !o.visible || Array.isArray(o.material)) return;
    const name = ((o.name || '') + ' ' + (o.parent?.name || '') + ' ' + (o.material?.name || '')).toLowerCase();
    if (/wheel|tire|tyre|rim|hub|disc|caliper|light|lamp|lens|led|steer/.test(name)) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const sz = b.getSize(new THREE.Vector3()).multiplyScalar(unit);
    const c = b.getCenter(new THREE.Vector3()).multiplyScalar(unit);
    const along = Math.max(Math.abs(c.x), Math.abs(c.z)), across = Math.min(Math.abs(c.x), Math.abs(c.z));
    // roue non nommée : basse, sur le côté, loin du centre
    if (c.y < 0.62 && across > 0.42 && along > 0.75 && sz.y > 0.4 && Math.max(sz.x, sz.y, sz.z) < 1.15) return;
    // optique non nommée : petit morceau aux extrémités
    if (along > 1.55 && sz.y < 0.5 && c.y > 0.25 && c.y < 1.3) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    // déquantification Meshopt : positions/normales en entiers normalisés,
    // applyMatrix4 sur les valeurs brutes déformerait la carrosserie
    for (const attrName of Object.keys(g.attributes)) {
      const a = g.attributes[attrName];
      if (!a.normalized && a.array instanceof Float32Array) continue;
      const out = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++)
        for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
      g.setAttribute(attrName, new THREE.BufferAttribute(out, a.itemSize));
    }
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    for (const attr of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv', 'color'].includes(attr)) g.deleteAttribute(attr);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (o.material.vertexColors && !g.attributes.color) {
      const col = new Float32Array(g.attributes.position.count * 3).fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push({ o, g });
  });
  let merged = 0;
  for (const [mat, items] of byMat) {
    if (items.length < 2) continue;
    const g = mergeGeometries(items.map(i => i.g), false);
    if (!g) continue; // échec : les morceaux d'origine restent, rien ne disparaît
    for (const { o } of items) o.parent?.remove(o);
    // matériau cloné double face : certains modèles ont des transformées
    // miroir, la fusion inverserait le sens des faces (carrosserie invisible)
    const m2 = mat.clone(); m2.side = THREE.DoubleSide;
    g.computeBoundingBox(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, m2);
    mesh.frustumCulled = false;
    mesh.castShadow = true; mesh.receiveShadow = false;
    mesh.userData.pmdMergedBody = true;
    group.add(mesh); merged++;
  }
  return merged;
}

function normalize(group, L) {
  group.updateMatrixWorld(true);
  const hide = [];
  group.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); const sz = b.getSize(new THREE.Vector3()); if (sz.y < 0.02 * Math.max(sz.x, sz.z)) hide.push(o); } });
  hide.forEach(o => o.visible = false);
  // M4 : aucun matériau pneu dans le modèle, la roue entière porte le
  // matériau jante gris clair (pneus blancs). On le passe en graphite
  // foncé ; la séparation pneu/jante se fait ensuite par rayon.
  group.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(mt => {
    if (/m8rim/i.test(mt.name || '')) { mt.color?.setHex(0x23262b); mt.roughness = 0.42; mt.metalness = 0.55; }
    if (/tire|tyre/i.test(mt.name || '') && !mt.map) { mt.color?.setHex(0x17191c); mt.roughness = 0.92; mt.metalness = 0; }
    // jantes lisibles de derrière/profil (retour « pas de roues ») : jamais noir pur
    if (/rim|wheel|hub/i.test(mt.name || '') && mt.color && !mt.map) {
      const c = mt.color, lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      if (lum < 0.10) c.setHex(0x3a3f46);
      mt.metalness = Math.max(mt.metalness || 0, 0.55); mt.roughness = Math.min(mt.roughness ?? 0.5, 0.42);
    }
  }); });
  group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  group.traverse(o => { if (o.isMesh && o.visible) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const lengthAxisX = size.x >= size.z;
  // fusion carrosserie dans l'espace du modèle, avant mise à l'échelle
  try { mergeStaticBody(group, L / Math.max(size.x, size.z)); } catch (e) { /* modèle d'origine gardé */ }
  group.updateMatrixWorld(true);
  const wrap = new THREE.Group();
  group.position.set(-center.x, -box.min.y, -center.z);
  wrap.add(group);
  wrap.scale.setScalar(L / Math.max(size.x, size.z));
  if (!lengthAxisX) wrap.rotation.y = Math.PI / 2;
  const outer = new THREE.Group(); outer.add(wrap);
  outer.rotation.y = -Math.PI / 2;
  outer.position.y = 0.02;
  outer.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return outer;
}
async function loadCar(c) {
  if (!cache.has(c.id)) {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(c.file);
    cache.set(c.id, normalize(gltf.scene, c.L));
  }
  return cache.get(c.id);
}
async function attach() {
  const rig = window.__PMD?.vehicle?.rig;
  if (!rig?.root) return;
  if (attachedRoot === rig.root && attachedCar === selected && bmwGroup?.parent === rig.root) return;
  const want = selected; // si la sélection change pendant le chargement, ne pas poser l'ancienne voiture
  try {
    const model = await loadCar(CARS.find(c => c.id === want));
    if (want !== selected) return attach();
    if (bmwGroup?.parent) bmwGroup.parent.remove(bmwGroup);
    // Ne masquer que le véhicule d'origine : les ajouts Jarvis (pivots de
    // roues, phares) portent userData.pmdKeep et doivent rester visibles,
    // sinon les roues disparaissent après un changement de voiture.
    for (const child of [...rig.root.children]) if (child !== model && !child.userData?.pmdKeep) child.visible = false;
    rig.root.add(model);
    bmwGroup = model; attachedRoot = rig.root; attachedCar = want;
    setStatus(car().name + ' prête');
  } catch (e) { setStatus('BMW non chargée : ' + e.message); }
}
setInterval(attach, 700);

// ---------- styles : BMW noir / blanc / bleu, accents M ----------
const style = document.createElement('style');
style.textContent = `
:root{--bmw:#1c69d4;--bmw-dark:#0b3d91;--bmw-light:#8fc3f2;--m-red:#e22739;--ink:#05070a}
/* interfaces d'origine masquées : on garde moteur, map, minimap, conduite */
#pd-ui,#pd-uiframe{visibility:hidden !important;pointer-events:none !important}
#pd-ui *,#pd-uiframe *{opacity:0 !important;visibility:hidden !important}
#lsq{display:none !important}
.hz-top,.hz-status,.hz-social,.hz-gauges,#pd-info,#keyhint,.pd-bar{display:none !important}
/* chargement : photo de Léo-Paul plein écran */
#loading{padding:0 !important;justify-content:flex-end !important;gap:10px !important;
 background:linear-gradient(180deg,rgba(5,7,10,.18) 40%,rgba(5,7,10,.78) 100%),url('assets/ui/loading-photo.jpg') center/cover no-repeat #05070a !important;
 color:#fff !important;font:700 clamp(13px,2.4vh,18px)/1.2 'Barlow Condensed',system-ui,sans-serif !important;letter-spacing:.28em !important}
#loading::before{content:'PORT MARINA DRIVE' !important;font:700 clamp(34px,8vh,72px)/1 'Barlow Condensed',system-ui,sans-serif !important;
 letter-spacing:.14em !important;color:#fff !important;-webkit-text-stroke:0 !important;transform:none !important;
 text-shadow:0 3px 18px rgba(0,0,0,.75) !important;padding:0 16px;text-align:center}
#loading::after{width:min(62vw,420px) !important;height:5px !important;border-radius:3px !important;
 background:linear-gradient(90deg,var(--bmw-light),var(--bmw),var(--bmw-dark),var(--m-red)) !important;background-size:200% 100% !important;margin-bottom:6vh}
#litem,#lname,#lspin{display:none !important}
#loading #tip{height:auto !important;width:min(88vw,620px) !important;text-align:center !important;margin-bottom:2vh}
#tip .tip-k{color:var(--bmw-light) !important;text-align:center !important}
#tip .tip-1{color:#fff !important;text-align:center !important;text-shadow:0 2px 8px rgba(0,0,0,.8)}
/* minimap ronde bas gauche, style photo */
.hz-map{left:14px !important;right:auto !important;top:auto !important;bottom:14px !important;align-items:flex-start !important}
#where{align-items:flex-start !important}
#pd-card{display:block !important;background:transparent !important;box-shadow:none !important;width:auto !important;border-radius:50% !important;margin:0 !important}
#pd-mapw{width:clamp(118px,24vh,168px) !important;height:clamp(118px,24vh,168px) !important;border-radius:50%;
 border:3px solid rgba(255,255,255,.85);box-shadow:0 6px 24px rgba(0,0,0,.55);overflow:hidden;background:#0a0f16}
#mini{filter:saturate(.55) brightness(.82) contrast(1.08)}
body:not(.pmd-playing) .hz-map{visibility:hidden}
@media(max-width:700px){.hz-map{left:10px !important;bottom:10px !important}#pd-mapw{width:104px !important;height:104px !important}}
/* téléphone uniquement : minimap en haut au centre (en bas, les boutons tactiles la couvrent) ; PC inchangé bas gauche */
html.pmd-phone .hz-map{left:50% !important;right:auto !important;top:8px !important;bottom:auto !important;transform:translateX(-50%) !important}
html.pmd-phone #pd-mapw{width:96px !important;height:96px !important}
html.pmd-phone #pmd-hud .objectif{display:none !important}
/* écrans Jarvis */
#pmd{position:fixed;inset:0;z-index:9999;font-family:'Barlow',system-ui,sans-serif;color:#fff;pointer-events:none}
#pmd .screen{position:absolute;inset:0;display:none;align-items:center;justify-content:center;pointer-events:auto;
 background:linear-gradient(180deg,rgba(5,7,10,.32),rgba(5,7,10,.72) 78%);padding:18px;box-sizing:border-box}
#pmd .screen.on{display:flex}
#pmd .panel{width:min(680px,94vw);max-height:92vh;overflow:auto;background:rgba(5,9,15,.88);border:1px solid rgba(143,195,242,.35);
 border-radius:20px;padding:22px 24px;box-shadow:0 24px 70px rgba(0,0,0,.6);box-sizing:border-box}
#pmd .mstripes{height:5px;border-radius:3px;background:linear-gradient(90deg,var(--bmw-light) 0 33%,var(--bmw-dark) 33% 66%,var(--m-red) 66% 100%);margin-bottom:16px}
#pmd h1{font:700 clamp(30px,6vh,52px)/1 'Barlow Condensed',system-ui,sans-serif;letter-spacing:.12em;margin:0;text-transform:uppercase}
#pmd .sub{opacity:.85;margin:6px 0 14px;font-size:15px}
#pmd canvas.preview{width:100%;height:min(34vh,260px);display:block;border-radius:14px;
 background:radial-gradient(ellipse at 50% 78%,#1d3a5f 0,#0a1420 58%,#05070a 100%)}
#pmd .cars{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
#pmd button{font:700 15px 'Barlow',system-ui,sans-serif;border-radius:999px;padding:11px 18px;cursor:pointer;
 border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:#fff}
#pmd button:hover{border-color:var(--bmw-light)}
#pmd button[aria-pressed="true"]{background:#fff;color:#0a1420;border-color:#fff}
#pmd .play{background:var(--bmw);border-color:var(--bmw);font-size:19px;padding:14px 34px;letter-spacing:.04em}
#pmd .play:hover{background:#2e7fe0}
#pmd .row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:14px}
#pmd .status{font-size:13px;opacity:.85;margin-top:10px}
#pmd .small{font-size:13px;line-height:1.55;opacity:.92}
#pmd table{border-collapse:collapse;font-size:14px}
#pmd td{padding:5px 14px 5px 0}
#pmd kbd{background:#fff;color:#0a1420;border-radius:5px;padding:1px 7px;font:700 12px system-ui}
/* HUD conduite, inspiré de la photo */
#pmd-hud{position:fixed;inset:0;z-index:9998;pointer-events:none;font-family:'Barlow',system-ui,sans-serif;color:#fff;display:none}
body.pmd-playing #pmd-hud{display:block}
#pmd-hud .carname{position:absolute;top:14px;left:14px;display:flex;align-items:center;gap:10px;
 background:linear-gradient(90deg,rgba(5,9,15,.78),rgba(5,9,15,.25));padding:9px 26px 9px 12px;border-radius:10px;
 font:700 clamp(17px,3vh,24px)/1 'Barlow Condensed',system-ui,sans-serif;letter-spacing:.06em}
#pmd-hud .roundel{width:30px;height:30px;border-radius:50%;flex:none;border:3px solid #fff;
 background:conic-gradient(#1c69d4 0 25%,#fff 25% 50%,#1c69d4 50% 75%,#fff 75% 100%)}
#pmd-hud .objectif{position:absolute;top:calc(14px + clamp(48px,8vh,64px));left:14px;max-width:min(320px,62vw);
 background:rgba(5,9,15,.72);border-left:4px solid var(--bmw);border-radius:10px;padding:10px 14px;font-size:14px;line-height:1.4}
#pmd-hud .objectif b{color:var(--bmw-light);display:block;font-size:13px;letter-spacing:.08em;text-transform:uppercase}
#pmd-hud .speedbox{position:absolute;top:14px;right:14px;text-align:right;
 background:linear-gradient(270deg,rgba(5,9,15,.82),rgba(5,9,15,.25));padding:8px 16px 10px 34px;border-radius:10px}
#pmd-hud .speednum{font:700 clamp(38px,8vh,64px)/1 'Barlow Condensed',system-ui,sans-serif;font-variant-numeric:tabular-nums}
#pmd-hud .speedunit{font-size:13px;letter-spacing:.22em;opacity:.9}
#pmd-hud .speedbar{height:6px;border-radius:3px;background:rgba(255,255,255,.18);margin-top:6px;overflow:hidden}
#pmd-hud .speedbar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--bmw-light),var(--bmw));border-radius:3px;transition:width .15s}
#pmd-cruise-hud{margin-top:7px;display:inline-block;padding:4px 10px;border-radius:999px;background:rgba(28,105,212,.88);
 border:1px solid var(--bmw-light);font:700 13px 'Barlow',system-ui,sans-serif;letter-spacing:.04em}
#pmd-cruise-hud[hidden]{display:none}
#pmd-hud .pausebtn{position:absolute;top:198px;right:14px;pointer-events:auto;
 width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.4);background:rgba(5,9,15,.72);color:#fff;
 font-size:17px;cursor:pointer}
@media(max-width:700px){#pmd-hud .objectif{display:none}#pmd .panel{padding:16px}}
@media(max-height:500px){#pmd canvas.preview{height:40vh}#pmd h1{font-size:28px}#pmd .panel{padding:12px 16px}#pmd .sub{margin:4px 0 8px}#pmd .cars{margin:10px 0}}
/* sélection plein écran (2027-01-01) : fond image de la voiture, aperçu qui tourne, fiche détaillée */
#pmd-home{padding:0;background:#05070a}
#pmd-home .sel-bg{position:absolute;inset:0;background:center/cover no-repeat;opacity:.5;transition:opacity .5s}
#pmd-home .sel-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,7,10,.88) 0%,rgba(5,7,10,.55) 46%,rgba(5,7,10,.25) 70%,rgba(5,7,10,.72) 100%),linear-gradient(0deg,rgba(5,7,10,.88),transparent 42%)}
#pmd-home .sel-wrap{position:relative;width:100%;height:100%;display:grid;grid-template-columns:minmax(300px,1.25fr) minmax(280px,.85fr);gap:18px;padding:20px 26px;box-sizing:border-box}
#pmd-home .sel-left{display:flex;flex-direction:column;min-width:0}
#pmd-home .sel-brand{font:700 clamp(15px,2.6vh,21px)/1 'Barlow Condensed',system-ui,sans-serif;letter-spacing:.34em;color:var(--bmw-light)}
#pmd-home h1{font-size:clamp(34px,7.5vh,64px);margin-top:4px;text-shadow:0 4px 24px rgba(0,0,0,.8)}
#pmd-home .sel-cat{display:inline-flex;align-self:flex-start;margin-top:8px;padding:5px 13px;border-radius:999px;background:rgba(28,105,212,.28);border:1px solid rgba(143,195,242,.65);font:700 13px 'Barlow',system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
#pmd-home .sel-tag{margin-top:8px;font-size:clamp(13px,2.2vh,17px);opacity:.94;text-shadow:0 2px 10px #000}
#pmd-home canvas.preview{flex:1 1 0;min-height:0;height:0;margin-top:10px;border-radius:18px;background:radial-gradient(ellipse at 50% 80%,rgba(29,58,95,.72) 0,rgba(10,20,32,.55) 58%,rgba(5,7,10,.25) 100%)}
#pmd-home .cars{margin:12px 0 0;display:flex;flex-wrap:nowrap;overflow-x:auto;gap:8px;padding:2px 2px 8px;scrollbar-width:thin}
#pmd-home .cars button{flex:0 0 auto;padding:12px 16px;font-size:clamp(13px,2.2vh,16px);white-space:nowrap}
#pmd-pause .cars{display:flex;flex-wrap:wrap;gap:8px;max-height:34vh;overflow:auto}
#pmd-home .sel-right{display:flex;flex-direction:column;justify-content:center;min-width:0}
#pmd-home .spec{background:rgba(5,9,15,.82);border:1px solid rgba(143,195,242,.38);border-radius:20px;padding:18px 20px;box-shadow:0 24px 70px rgba(0,0,0,.55)}
#pmd-home .spec h2{margin:0 0 12px;font:700 clamp(19px,3.4vh,27px)/1 'Barlow Condensed',system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase}
#pmd-home .spec-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 16px}
#pmd-home .spec-grid small{display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--bmw-light)}
#pmd-home .spec-grid b{font:700 clamp(17px,3.2vh,25px)/1.15 'Barlow Condensed',system-ui,sans-serif}
#pmd-home .spec-list{margin-top:12px;border-top:1px solid rgba(255,255,255,.16);padding-top:10px;display:grid;gap:6px;font-size:13.5px}
#pmd-home .spec-list div{display:flex;justify-content:space-between;gap:14px}
#pmd-home .spec-list span{opacity:.78}
#pmd-home .spec-list b{text-align:right}
#pmd-home .bars{margin-top:13px;display:grid;gap:8px}
#pmd-home .bar-row{display:grid;grid-template-columns:118px 1fr 34px;align-items:center;gap:10px;font-size:12.5px}
#pmd-home .bar-track{height:7px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden}
#pmd-home .bar-track i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,var(--bmw-light),var(--bmw) 62%,var(--m-red));transition:width .55s ease}
#pmd-home .spec-note{margin-top:11px;font-size:11.5px;opacity:.72}
#pmd-home .sel-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:14px}
#pmd-home .sel-actions .play{flex:1;font-size:clamp(18px,3.4vh,23px);padding:15px 26px}
#pmd-home .status{margin-top:9px;text-shadow:0 2px 8px #000}
@media(max-width:760px){#pmd-home .sel-wrap{grid-template-columns:1.15fr .85fr;gap:12px;padding:14px 16px}#pmd-home .spec{padding:13px 14px}#pmd-home .spec-list{display:none}#pmd-home .bar-row{grid-template-columns:92px 1fr 30px}}
@media(max-height:500px){#pmd-home .sel-wrap{padding:10px 18px;gap:14px}
#pmd-home .sel-brand{font-size:12px}#pmd-home h1{font-size:32px;margin-top:2px}
#pmd-home .sel-cat{margin-top:5px;padding:3px 10px;font-size:11px}#pmd-home .sel-tag{display:none}
#pmd-home canvas.preview{flex:1 1 0;min-height:0;margin-top:6px}
#pmd-home .cars{margin-top:8px}#pmd-home .cars button{padding:9px 6px;font-size:13px}
#pmd-home .spec{padding:11px 15px}#pmd-home .spec .mstripes{margin-bottom:8px}
#pmd-home .spec h2{font-size:18px;margin-bottom:7px}#pmd-home .spec-grid{gap:5px 12px}
#pmd-home .spec-grid b{font-size:19px}#pmd-home .spec-list{margin-top:8px;padding-top:7px;gap:3px;font-size:12px}
#pmd-home .bars{margin-top:8px;gap:5px}#pmd-home .bar-row{font-size:11.5px}
#pmd-home .spec-note{display:none}#pmd-home .sel-actions{margin-top:9px}
#pmd-home .sel-actions .play{padding:11px 20px;font-size:18px}#pmd-home .sel-actions button{padding:9px 14px}
#pmd-home .status{margin-top:5px;font-size:12px}}
`;
document.head.append(style);

const CREDITS = `<p class="small"><b>Port Marina Drive</b> — interfaces et BMW par Jarvis pour Léo-Paul.</p>
<p class="small">Map, minimap et streaming optimisé : <b>Palermo Drive</b> ; conduite, personnage et phares : <b>BMW Drive</b>, le jeu de Léo-Paul, code MIT © Emanuele Bonura.
Données de carte © OpenStreetMap contributors (ODbL). Relief et données de Palerme : Ministero Ambiente,
INGV TINITALY, Comune di Palermo, Regione Siciliana, AMAT, Copernicus/EEA (CC BY 4.0).
Personnage costume : Quaternius, Ultimate Modular Men (CC0). Three.js (MIT). Piétons d'origine retirés.
Photo de chargement : fournie par Léo-Paul.</p>
<p class="small">Modèles BMW d'artistes, pas officiels BMW : ${CARS.map(c => c.name + ' — ' + c.credit).join(' ; ')}.
Rien n'est ajouté sur les carrosseries, aucun dégât, aucune amende. Radio et multijoueur d'origine coupés.</p>`;
const HELP = `<table>
<tr><td><kbd>Z</kbd> <kbd>Q</kbd> <kbd>S</kbd> <kbd>D</kbd> ou flèches</td><td>Conduire</td></tr>
<tr><td><kbd>Espace</kbd></td><td>Frein à main</td></tr>
<tr><td><kbd>C</kbd></td><td>Changer de caméra</td></tr>
<tr><td><kbd>F</kbd></td><td>Sortir / rentrer dans ta BMW, avec ton personnage</td></tr>
<tr><td><kbd>M</kbd> ou clic minimap</td><td>Grande carte</td></tr>
<tr><td><kbd>Shift</kbd></td><td>Turbo</td></tr>
<tr><td><kbd>H</kbd></td><td>Klaxon</td></tr>
<tr><td><kbd>L</kbd></td><td>Phares</td></tr>
<tr><td><kbd>Y</kbd> puis <kbd>+</kbd> / <kbd>-</kbd></td><td>Régulateur de vitesse (frein pour couper)</td></tr>
<tr><td><kbd>N</kbd></td><td>Boîte manuelle / automatique</td></tr>
<tr><td><kbd>E</kbd> / <kbd>B</kbd> en manuel</td><td>Palettes : rapport supérieur / inférieur (boutons −/+ à l'écran aussi)</td></tr>
<tr><td><kbd>Échap</kbd> ou <kbd>P</kbd></td><td>Pause</td></tr>
<tr><td>Minimap</td><td>En bas à gauche, comme sur ta photo</td></tr>
<tr><td>Téléphone</td><td>Boutons tactiles à l'écran, paysage conseillé</td></tr></table>`;

const root = document.createElement('div'); root.id = 'pmd';
root.innerHTML = `
<section class="screen" id="pmd-home"><div class="sel-bg" id="pmd-sel-bg"></div><div class="sel-shade"></div>
<div class="sel-wrap"><div class="sel-left">
<div class="sel-brand">PORT MARINA DRIVE · PALERME</div>
<h1 id="pmd-sel-name"></h1><div class="sel-cat" id="pmd-sel-cat"></div>
<div class="sel-tag" id="pmd-sel-tag"></div>
<canvas class="preview" id="pmd-preview" width="1040" height="520"></canvas>
<div class="cars">${CARS.map(c => `<button data-car="${c.id}" aria-pressed="${c.id === selected}">${c.short}</button>`).join('')}</div>
</div><div class="sel-right"><div class="spec"><div class="mstripes"></div>
<h2>Fiche technique</h2>
<div class="spec-grid">
<div><small>Puissance</small><b id="sp-power"></b></div>
<div><small>Couple</small><b id="sp-torque"></b></div>
<div><small>0 à 100 km/h</small><b id="sp-accel"></b></div>
<div><small>Vitesse max</small><b id="sp-top"></b></div></div>
<div class="spec-list">
<div><span>Moteur</span><b id="sp-engine"></b></div>
<div><span>Boîte</span><b id="sp-gearbox"></b></div>
<div><span>Transmission</span><b id="sp-drive"></b></div>
<div><span>Poids</span><b id="sp-weight"></b></div>
<div><span>Places</span><b id="sp-seats"></b></div></div>
<div class="bars" id="pmd-sel-bars"></div>
<div class="spec-note">Données constructeur indicatives selon version. Astuce : M ou minimap pour la carte et ton point GPS.</div>
</div>
<div class="sel-actions"><button class="play" id="pmd-play">Jouer</button>
<button data-open="pmd-help">Aide</button><button data-open="pmd-credits">Crédits</button></div>
<div class="status" id="pmd-status">Chargement de la BMW…</div>
</div></div></section>
<section class="screen" id="pmd-pause"><div class="panel"><div class="mstripes"></div>
<h1>Pause</h1><div class="sub" id="pmd-pause-car"></div>
<div class="cars">${CARS.map(c => `<button data-car="${c.id}" aria-pressed="${c.id === selected}">${c.short}</button>`).join('')}</div>
<div class="row"><button class="play" id="pmd-resume">Reprendre</button>
<button data-open="pmd-help">Aide</button><button data-open="pmd-credits">Crédits</button>
<button id="pmd-quit">Menu principal</button></div></div></section>
<section class="screen" id="pmd-help"><div class="panel"><div class="mstripes"></div>
<h1>Aide</h1><div class="sub">Les touches pour conduire ta BMW.</div>${HELP}
<div class="row"><button class="play" data-back>Retour</button></div></div></section>
<section class="screen" id="pmd-credits"><div class="panel"><div class="mstripes"></div>
<h1>Crédits</h1>${CREDITS}
<div class="row"><button class="play" data-back>Retour</button></div></div></section>`;
document.body.append(root);

const hud = document.createElement('div'); hud.id = 'pmd-hud';
hud.innerHTML = `<div class="carname"><span class="roundel"></span><span id="pmd-hud-car"></span></div>
<div class="objectif"><b>Objectif</b>Conduis dans Port Marina et profite de la route !</div>
<div class="speedbox"><div class="speednum" id="pmd-speed">0</div><div class="speedunit">KM/H</div>
<div class="speedbar"><i id="pmd-speedbar"></i></div><div id="pmd-cruise-hud" hidden>◉ Régulateur <b id="pmd-cruise-val">50</b> km/h</div></div>
<button class="pausebtn" id="pmd-pausebtn" aria-label="Pause">❚❚</button>`;
document.body.append(hud);

const $ = s => root.querySelector(s);
const statusEl = $('#pmd-status');
function setStatus(t) { if (statusEl) statusEl.textContent = t; }
let stack = [];
function show(id) {
  root.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  if (id) stack.push(id);
  if (id === 'pmd-home') preview();
}
function hideAll() { root.querySelectorAll('.screen').forEach(s => s.classList.remove('on')); stack = []; }
root.querySelectorAll('[data-open]').forEach(b => b.onclick = () => show(b.dataset.open));
root.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { stack.pop(); show(stack.pop() || (playing ? 'pmd-pause' : 'pmd-home')); });
function refreshCars() {
  root.querySelectorAll('[data-car]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.car === selected)));
  document.getElementById('pmd-hud-car').textContent = car().name;
  $('#pmd-pause-car').textContent = 'Voiture actuelle : ' + car().name;
  const c = car(), set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('pmd-sel-name', c.name); set('pmd-sel-cat', c.cat); set('pmd-sel-tag', c.tag);
  set('sp-power', c.power); set('sp-torque', c.torque); set('sp-accel', c.accel); set('sp-top', c.top);
  set('sp-engine', c.engine); set('sp-accel', c.accelTxt || c.accel); set('sp-gearbox', c.gearbox); set('sp-drive', c.drive);
  set('sp-weight', c.weight); set('sp-seats', c.seats);
  const bg = document.getElementById('pmd-sel-bg');
  if (bg) bg.style.backgroundImage = `url('${c.bg}')`;
  const bars = document.getElementById('pmd-sel-bars');
  if (bars) bars.innerHTML = Object.entries(c.bars).map(([k, v]) =>
    `<div class="bar-row"><span>${k}</span><span class="bar-track"><i style="width:${v}%"></i></span><b>${v}</b></div>`).join('');
}
root.querySelectorAll('[data-car]').forEach(btn => btn.onclick = () => {
  selected = btn.dataset.car; localStorage.setItem('pmd-bmw', selected);
  refreshCars(); setStatus('Chargement de la ' + car().name + '…');
  attachedCar = null; attach(); preview();
});
refreshCars();

// aperçu BMW qui tourne. Son contexte WebGL est libéré quand on joue :
// sur iPhone, un deuxième contexte + ses textures pèsent dans la mémoire
// au moment d'ouvrir la grande carte (crash signalé le 2027-01-01).
const canvas = $('#pmd-preview');
let renderer = null;
// Studio comme l'ancien jeu (demandé le 2027-01-02) : voiture sur socle
// qui tourne, anneau lumineux, grille technique au sol, reflets studio,
// ombre portée. Effets légers, un seul rendu, pause dès qu'on joue.
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b12);
scene.fog = new THREE.Fog(0x070b12, 14, 30);
scene.add(new THREE.HemisphereLight(0xd8ecff, 0x33415c, 2.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.8); sun.position.set(4, 7, 3);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -4; sun.shadow.camera.right = 4;
sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -4; sun.shadow.bias = -0.0004;
scene.add(sun);
const fillLight = new THREE.DirectionalLight(0xffffff, 1.8); fillLight.position.set(-5, 3, 7); scene.add(fillLight);
const rimLight = new THREE.DirectionalLight(0x6fa8ff, 1.6); rimLight.position.set(-7, 4, -6); scene.add(rimLight);
const warmLight = new THREE.PointLight(0xffe0b8, 22, 30); warmLight.position.set(0, 4, 7); scene.add(warmLight);
const studio = new THREE.Group(); scene.add(studio);
{
  const socle = new THREE.Mesh(
    new THREE.CylinderGeometry(3.35, 3.55, 0.22, 72),
    new THREE.MeshStandardMaterial({ color: 0x11161f, roughness: 0.32, metalness: 0.65 }));
  socle.position.y = -0.11; socle.receiveShadow = true; studio.add(socle);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x1c69d4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.38, 0.022, 8, 128), ringMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.012; studio.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.012, 8, 128),
    new THREE.MeshBasicMaterial({ color: 0x8fc3f2, transparent: true, opacity: 0.55 }));
  ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.012; studio.add(ring2);
  const grid = new THREE.PolarGridHelper(3.3, 24, 6, 72, 0x2a4a75, 0x1a2c47);
  grid.position.y = 0.006; grid.material.transparent = true; grid.material.opacity = 0.5; studio.add(grid);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48),
    new THREE.MeshStandardMaterial({ color: 0x0a0f18, roughness: 0.55, metalness: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.225; floor.receiveShadow = true; studio.add(floor);
  // bandes lumineuses studio (reflets + fond technique)
  for (const [x, z, ry, c] of [[-7, -4, 0.7, 0xbfd8ff], [7, -4, -0.7, 0xffe2c4], [0, -9, 0, 0xffffff]]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.55),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    panel.position.set(x, 3.1, z); panel.rotation.y = ry; studio.add(panel);
  }
  studio.userData.ringMat = ringMat;
}
const turntable = new THREE.Group(); scene.add(turntable);
const camera = new THREE.PerspectiveCamera(38, 2, 0.1, 100); camera.position.set(5.6, 2.0, 5.6); camera.lookAt(0, 0.55, 0);
function previewRenderer() {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    // environnement studio : panneaux lumineux réfléchis par peinture/chrome
    try {
      const env = new THREE.Scene(); env.background = new THREE.Color(0x11151f);
      const panel = (w, h, c, i, x, y, z, rx, ry) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
        m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m);
      };
      panel(14, 4, 0xffffff, 7, 0, 7, 0, Math.PI / 2, 0);
      panel(10, 3, 0xbfd8ff, 4, -8, 3, 0, 0, Math.PI / 2);
      panel(10, 3, 0xffe2c4, 3, 8, 3, 0, 0, -Math.PI / 2);
      panel(12, 2.4, 0xffffff, 5, 0, 3.4, -9, 0, 0);
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(env, 0.06).texture;
      scene.environmentIntensity = 1.7;
    } catch (e) {}
    renderer.setPixelRatio(Math.min(devicePixelRatio, document.documentElement.classList.contains('pmd-phone') ? 1.5 : 2));
  }
  return renderer;
}
function freePreview() {
  if (!renderer) return;
  try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) {}
  renderer = null;
}
function fitPreview() { // le buffer suit la taille CSS réelle : proportions toujours justes, mobile et PC
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const r = previewRenderer();
  if (canvas.width !== Math.round(w * r.getPixelRatio()) || canvas.height !== Math.round(h * r.getPixelRatio()))
    r.setSize(w, h, false);
  const asp = w / h;
  if (Math.abs(camera.aspect - asp) > 0.001) { camera.aspect = asp; camera.updateProjectionMatrix(); }
  const d = asp < 1.6 ? 9.2 : asp < 2.4 ? 7.6 : 6.4; // recule si l'écran est étroit, la voiture entière reste visible
  camera.position.set(d * 0.72, d * 0.26, d * 0.72); camera.lookAt(0, 0.55, 0);
}
let previewModel = null;
async function preview() {
  const want = selected;
  try {
    const model = (await loadCar(CARS.find(c => c.id === want))).clone(true);
    // En jeu, les roues fusionnées (M4) sont séparées en pivots et l'original
    // est masqué : dans l'aperçu on le réaffiche, sinon pas de roues à l'écran.
    model.traverse(o => {
      if (o.userData?.pmdWheelOriginal) o.visible = true;
      // roues découpées en jeu : l'aperçu montre la géométrie d'origine
      if (o.userData?.pmdOrigGeo) { o.geometry = o.userData.pmdOrigGeo; o.visible = true; }
    });
    if (want !== selected) return preview();
    if (previewModel) turntable.remove(previewModel);
    previewModel = model; model.position.y = 0.02; turntable.add(model);
    setStatus(CARS.find(c => c.id === want).name + ' prête');
  } catch (e) { setStatus('Aperçu non chargé : ' + e.message); }
}
preview();
// plateau tournant fluide (dt réel, pas d'à-coups), pause au doigt/souris
// pour inspecter, reprise douce ensuite.
let studioDrag = null, studioVel = 0.42, studioHoldUntil = 0, lastStudioT = 0;
canvas.addEventListener('pointerdown', e => { studioDrag = e.clientX; canvas.setPointerCapture?.(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (studioDrag === null) return;
  turntable.rotation.y += (e.clientX - studioDrag) * 0.012;
  studioDrag = e.clientX; studioHoldUntil = performance.now() + 2500;
});
canvas.addEventListener('pointerup', () => { studioDrag = null; studioHoldUntil = performance.now() + 2500; });
(function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0, (t - lastStudioT) / 1000)); lastStudioT = t;
  if (previewModel && $('#pmd-home').classList.contains('on')) {
    fitPreview();
    if (studioDrag === null && performance.now() > studioHoldUntil)
      turntable.rotation.y += studioVel * dt;
    if (studio.userData.ringMat)
      studio.userData.ringMat.color.setHSL(0.59, 0.85, 0.42 + 0.10 * Math.sin(t * 0.0016));
    previewRenderer().render(scene, camera);
  }
})(0);

// ---------- parcours : accueil -> conduite -> pause ----------
let playing = false, starting = false;
const uiState = () => document.getElementById('pd-ui')?.dataset.st || '';
const screenOn = () => document.querySelector('#pd-ui .pd-screen.on')?.dataset.name || '';
const click = sel => { const el = document.querySelector(sel); if (el) { el.click(); return true; } return false; };


// ----- chargement au clic Jouer : les images pendant que ça charge -----
const LOAD_SLIDES = [
  ['assets/ui/slide-m4-nuit.jpg', 'Port Marina Drive'],
  ['assets/ui/slide-x5-port.jpg', 'Port Marina, le port et la mer'],
  ['assets/ui/slide-m3-cote.jpg', 'Ta BMW, tes règles'],
  ['assets/ui/slide-carte.jpg', 'Grande carte : touche M ou minimap'],
  ['assets/ui/slide-conduite.jpg', 'Boîte manuelle : touche N, palettes E et B'],
  ['assets/ui/slide-personnage.jpg', 'Sors de la voiture avec F'],
  ['assets/ui/loading-photo.jpg', 'Bonne route, Léo-Paul'],
];
let loadOverlay = null, loadSlideTimer = null;
function showLoadOverlay() {
  hideLoadOverlay();
  loadOverlay = document.createElement('div');
  loadOverlay.id = 'pmd-jouer-load';
  loadOverlay.innerHTML = `
    <div class="jl-slide on"></div><div class="jl-slide"></div>
    <div class="jl-shade"></div>
    <div class="jl-box">
      <div class="jl-brand">PORT MARINA DRIVE</div>
      <div class="jl-car">${car().name}</div>
      <div class="jl-caption"></div>
      <div class="jl-bar"><i></i></div>
      <div class="jl-pct">Préparation…</div>
    </div>`;
  const st = document.createElement('style');
  st.id = 'pmd-jouer-load-style';
  st.textContent = `
#pmd-jouer-load{position:fixed;inset:0;z-index:100000;background:#05070a;color:#fff;
 font-family:'Barlow',system-ui,sans-serif;overflow:hidden}
#pmd-jouer-load .jl-slide{position:absolute;inset:0;background:center/cover no-repeat;opacity:0;
 transition:opacity 1.1s ease;transform:scale(1.04)}
#pmd-jouer-load .jl-slide.on{opacity:1;animation:jlZoom 6s ease forwards}
@keyframes jlZoom{from{transform:scale(1.04)}to{transform:scale(1.12)}}
#pmd-jouer-load .jl-shade{position:absolute;inset:0;
 background:linear-gradient(180deg,rgba(5,7,10,.25) 35%,rgba(5,7,10,.85) 100%)}
#pmd-jouer-load .jl-box{position:absolute;left:50%;bottom:7vh;transform:translateX(-50%);
 width:min(620px,90vw);text-align:center}
#pmd-jouer-load .jl-brand{font:700 clamp(30px,7vh,58px)/1 'Barlow Condensed',system-ui,sans-serif;
 letter-spacing:.14em;text-shadow:0 3px 18px rgba(0,0,0,.8)}
#pmd-jouer-load .jl-car{margin-top:6px;font:700 clamp(16px,3vh,22px) 'Barlow Condensed',system-ui,sans-serif;
 letter-spacing:.2em;color:var(--bmw-light);text-transform:uppercase}
#pmd-jouer-load .jl-caption{margin-top:10px;font-size:clamp(14px,2.6vh,18px);text-shadow:0 2px 10px #000}
#pmd-jouer-load .jl-bar{height:6px;border-radius:3px;background:rgba(255,255,255,.22);
 margin:16px auto 8px;overflow:hidden}
#pmd-jouer-load .jl-bar i{display:block;height:100%;width:4%;border-radius:3px;
 background:linear-gradient(90deg,var(--bmw-light),var(--bmw) 62%,var(--m-red));transition:width .45s ease}
#pmd-jouer-load .jl-pct{font:700 14px 'Barlow',system-ui,sans-serif;letter-spacing:.14em;opacity:.92}`;
  document.head.append(st);
  document.body.append(loadOverlay);
  const slides = loadOverlay.querySelectorAll('.jl-slide');
  const cap = loadOverlay.querySelector('.jl-caption');
  let idx = 0;
  const apply = () => {
    const [img, txt] = LOAD_SLIDES[idx % LOAD_SLIDES.length];
    const cur = slides[idx % 2], prev = slides[(idx + 1) % 2];
    cur.style.backgroundImage = `url('${img}')`;
    cur.classList.add('on'); prev.classList.remove('on');
    cap.textContent = txt;
    idx++;
  };
  apply();
  loadSlideTimer = setInterval(apply, 3400);
  return loadOverlay;
}
function setLoadProgress(frac, txt) {
  if (!loadOverlay) return;
  const bar = loadOverlay.querySelector('.jl-bar i');
  const pct = loadOverlay.querySelector('.jl-pct');
  if (bar) bar.style.width = Math.round(Math.max(0.04, Math.min(1, frac)) * 100) + '%';
  if (pct && txt) pct.textContent = txt;
}
function hideLoadOverlay() {
  if (loadSlideTimer) { clearInterval(loadSlideTimer); loadSlideTimer = null; }
  loadOverlay?.remove(); loadOverlay = null;
  document.getElementById('pmd-jouer-load-style')?.remove();
}
window.__PMD_LOAD_OVERLAY = { show: showLoadOverlay, hide: hideLoadOverlay, set: setLoadProgress };

async function startGame() {
  if (starting) return; starting = true;
  bmwSoundStart(selected);
  setStatus('Préparation de la route…');
  // images de chargement dès le clic, jusqu'à l'arrivée réelle en jeu
  showLoadOverlay();
  const t0 = performance.now();
  let pendingMax = 1;
  for (let i = 0; i < 160; i++) {
    const scr = screenOn();
    if (uiState() !== 'play') {
      if (scr === 'title') click('#pd-ui .pd-s-title');
      else if (scr === 'menu') click('#pd-ui [data-do="drive"]');
      else if (scr === 'welcome') { click('#pd-ui [data-wnet="off"]'); click('#pd-ui [data-do="welGo"]'); }
      else if (scr === 'start') { if (window.__PMDgo) window.__PMDgo(-734, -1462); else click('#pd-ui [data-do="mapgo"]'); }
      else if (scr === 'garage') click('#pd-ui [data-do="back"]');
    }
    // progression réelle : tuiles visibles encore en construction
    let pending = null;
    try { pending = window.__PMD?.world?.visiblePending?.() ?? null; } catch (e) {}
    if (pending !== null) pendingMax = Math.max(pendingMax, pending);
    const elapsed = performance.now() - t0;
    const frac = pending === null ? Math.min(0.85, elapsed / 9000)
      : Math.min(0.97, 0.15 + 0.82 * (1 - pending / pendingMax));
    setLoadProgress(frac, uiState() === 'play'
      ? 'Préparation de la ville… ' + Math.round(frac * 100) + ' %'
      : 'Chargement de Port Marina… ' + Math.round(frac * 100) + ' %');
    // arrivée nickel : en jeu, BMW posée, ville autour construite
    // (ou délai max dépassé : on ne bloque jamais le joueur dehors)
    const carReady = attachedCar === selected && !!bmwGroup?.parent;
    if (uiState() === 'play' && elapsed > 1600 &&
        ((pending !== null && pending <= 1 && carReady) || elapsed > 35000)) break;
    await new Promise(r => setTimeout(r, 350));
  }
  starting = false;
  if (uiState() === 'play') {
    setLoadProgress(1, 'Prêt !');
    playing = true; document.body.classList.add('pmd-playing'); hideAll(); freePreview();
    await new Promise(r => setTimeout(r, 450));
    hideLoadOverlay();
  } else {
    hideLoadOverlay();
    setStatus('Le départ prend du temps, réessaie dans quelques secondes.');
  }
}
$('#pmd-play').onclick = startGame;

function openPause() {
  if (!playing) return;
  click('#pd-ui [data-do="hudMenu"]');
  show('pmd-pause');
}
function closePause() {
  click('#pd-ui [data-do="resume"]');
  hideAll();
}
document.getElementById('pmd-pausebtn').onclick = openPause;
$('#pmd-resume').onclick = closePause;
$('#pmd-quit').onclick = () => {
  click('#pd-ui [data-do="quit"]');
  playing = false; document.body.classList.remove('pmd-playing'); show('pmd-home');
};
addEventListener('keydown', e => {
  if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && playing && !document.body.classList.contains('pmd-origmap')) {
    if ($('#pmd-pause').classList.contains('on')) closePause(); else openPause();
  }
}, true);

// accueil dès que le titre d'origine est prêt, HUD vitesse en continu
setInterval(() => {
  const st = uiState();
  if (!playing && !starting && st === 'title' && !root.querySelector('.screen.on')) show('pmd-home');
  if (st === 'play' && !playing && !starting) { playing = true; document.body.classList.add('pmd-playing'); hideAll(); freePreview(); }
  const raw = document.getElementById('speed')?.textContent || '0';
  const kmh = parseInt(raw, 10) || 0;
  document.getElementById('pmd-speed').textContent = kmh;
  document.getElementById('pmd-speedbar').style.width = Math.min(100, kmh / 2.4) + '%';
}, 250);
attach();

// Musique douce d'accueil (synthétisée, libre de droits, src/bmw-sound.js) :
// démarre au premier geste (règle navigateur), volume bas, fondu à zéro en
// conduite pour laisser le moteur BMW, retour en pause / accueil.
addEventListener('pointerdown', () => pmdMusicStart(), { passive: true });
addEventListener('keydown', () => pmdMusicStart());
setInterval(() => {
  const home = document.getElementById('pmd-home')?.classList.contains('on');
  const pause = document.getElementById('pmd-pause')?.classList.contains('on');
  const loading = !!document.getElementById('pmd-load');
  pmdMusicSet(home || pause || loading);
}, 600);

// ---------- corrections du 2027-01-01 au soir (retours de Léo-Paul) ----------
// Sa conduite BMW Drive, sa taille, son personnage, ses phares, grande carte
// en français, piétons retirés, circulation et journaux gardés.
window.__PMD_BMW = true;
// INTERRUPTEUR UNIQUE collisions bâtiments ET arbres (2027-01-02, demandé
// par Léo-Paul, retirable) : passer à false suffit à revenir au comportement
// d'avant (bâtiments traversables, arbres qui tombent), sans toucher au
// reste. Retrait complet possible en un commit : restaurer les sauvegardes
// backup-avant-collisions-2027-01-02/ et backup-avant-vibrations-2027-01-02/.
window.__PMD_BUILDING_COLLISIONS = true;
const DIMS = Object.fromEntries(CARS.map(c => {
  const ph = c.phys, w = ph.wheel; // centres de roue MESURES sur le GLB
  return [c.id, { length: c.L, width: c.W, wheelbase: w[2] - w[3],
    gears: c.gears, accel: c.accel, vmax: c.vmax, electric: !!c.electric,
    mass: ph.mass, powerKw: ph.powerKw, drive: ph.drive,
    frontWeight: ph.fw, cgHeight: ph.cg, mu: ph.mu, muBrake: ph.muBrake,
    launchAccel: ph.launch, cdA: ph.cdA, steerLock: ph.lock,
    understeerV: ph.vch, yawTau: ph.tau, rollGain: ph.rollG,
    pitchGain: ph.pitchG, rollOmega: ph.rollO, pitchOmega: ph.rollO + 0.6,
    regen: ph.regen || 1.45, track: w[0] * 2, wheelRadius: w[4],
    wheelCenter: w,
    wheelOffsets: [[w[2], -w[0]], [w[2], w[0]], [w[3], -w[0]], [w[3], w[0]]] }];
}));
function applyDim() { window.__PMD_BMW_DIM = DIMS[selected] || DIMS.m4c; }
applyDim();
root.querySelectorAll('[data-car]').forEach(b => b.addEventListener('click', applyDim));

// ----- grande carte DU JEU D'ORIGINE (startmap Palermo), pas une carte inventée -----
// Elle s'ouvre déjà au clic sur la minimap / touche G dans ui.js, mais nos
// interfaces masquaient #pd-ui. On réaffiche uniquement son écran carte,
// libellés traduits en français, habillage BMW, carte elle-même inchangée.
const mapStyle = document.createElement('style');
mapStyle.textContent = `
body.pmd-origmap #pd-ui,body.pmd-origmap #pd-uiframe{visibility:visible !important;pointer-events:auto !important}
body.pmd-origmap #pd-ui *,body.pmd-origmap #pd-uiframe *{opacity:1 !important;visibility:visible !important}
body.pmd-origmap .pd-hubtabs,body.pmd-origmap .pd-hubcash,body.pmd-origmap .pd-bar,
body.pmd-origmap .pd-fsbtn{display:none !important}
/* aucune autre page de l'ancien jeu ne peut s'afficher par-dessus la carte */
body.pmd-origmap #pd-ui .pd-screen:not(.pd-s-start){display:none !important;visibility:hidden !important;pointer-events:none !important}
body.pmd-origmap .pd-scrim,body.pmd-origmap .pd-dim{display:none !important;opacity:0 !important}
/* le voile sombre sur la carte : .pd-mcard se cache par opacity/visibility,
   que notre règle « tout visible » ci-dessus forçait à 1/visible */
body.pmd-origmap .pd-mcard:not(.on){display:none !important;opacity:0 !important;visibility:hidden !important}
/* carte presque plein écran (retour Léo-Paul 2027-01-02 : bouton trop affiché,
   doublon « FERMER », carte mal lisible) : plus de barre noire en haut, la
   carte prend tout l'écran, seuls Légende/Liste et le zoom restent, discrets.
   Un seul bouton fermer visible : le nôtre, petit, en haut à gauche. */
body.pmd-origmap #pd-ui .pd-screen.pd-s-start{top:0 !important}
body.pmd-origmap .pd-hubbar{background:transparent !important;border-bottom:0 !important;
 height:46px !important;pointer-events:none !important}
body.pmd-origmap .pd-hubgo,body.pmd-origmap .pd-hubback{display:none !important}
body.pmd-origmap .pd-hubview{pointer-events:auto !important;gap:6px;align-items:center}
body.pmd-origmap .pd-hubview button{background:rgba(5,9,15,.72) !important;color:#fff !important;
 border:1px solid rgba(143,195,242,.45) !important;border-radius:999px !important;
 padding:5px 12px !important;font-size:13px !important;opacity:1 !important}
body.pmd-origmap .pd-hubview svg{width:15px !important;height:15px !important}
body.pmd-origmap .pd-mp{--map-tools-h:44px}
body.pmd-origmap .pd-mp-bar{top:54px !important;right:10px !important;
 background:rgba(5,9,15,.72) !important;border:1px solid rgba(143,195,242,.45)}
body.pmd-origmap #pmd-hud{display:none !important}
.hz-map{pointer-events:auto !important;cursor:pointer}
#pd-mapw{pointer-events:auto !important}`;
document.head.append(mapStyle);
const MAP_FR = { 'Map': 'Carte', 'List': 'Liste', 'Resume': 'Fermer', 'Back': 'Retour',
  'Legend': 'Légende', 'Events': 'Événements', 'Start here': 'Partir d’ici',
  'You are here': 'Tu es ici', 'Take me there': 'M’y conduire', 'Remove pin': 'Retirer le point', 'Your pin': 'Ton point', 'Start place': 'Point de départ', 'Zoom in': 'Zoomer', 'Zoom out': 'Dézoomer', 'Mission': 'Mission', 'Race': 'Course', 'Food': 'Nourriture', 'Landfill': 'Décharge', 'Leaves': 'Feuilles', 'Pens': 'Stylos', 'Tape': 'Cassette',
  'Tape collected': 'Cassette récupérée', 'Another player': 'Autre joueur' };
function translateMap() {
  // Uniquement l'écran carte visible + sa barre, jamais tout #pd-ui :
  // l'ancien balayage complet toutes les 300 ms chargeait le téléphone
  // pendant l'ouverture de la carte.
  const roots = [document.querySelector('#pd-ui .pd-screen.on'), document.querySelector('#pd-ui .pd-hubbar')].filter(Boolean);
  for (const ui of roots) {
    const walker = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const t = n.nodeValue.trim();
      if (MAP_FR[t]) n.nodeValue = n.nodeValue.replace(t, MAP_FR[t]);
    }
  }
}
let origMapOpen = false, lastTranslate = 0, mapOpenedAt = 0, mapGuardHits = 0;
function setOrigMap(open) {
  if (open && !origMapOpen) mapOpenedAt = performance.now();
  origMapOpen = open;
  document.body.classList.toggle('pmd-origmap', open);
  if (open) { translateMap(); lastTranslate = performance.now(); }
}
// Le tap qui ouvre la carte ne doit pas retomber sur un bouton de l'ancien
// jeu apparu sous le doigt (barre du haut : Liste, Fermer…) : on avale tout
// clic sur #pd-ui pendant 800 ms après l'ouverture. Notre bouton Fermer est
// hors #pd-ui, il reste utilisable.
addEventListener('click', e => {
  if (origMapOpen && performance.now() - mapOpenedAt < 800 && e.target.closest?.('#pd-ui')) {
    window.__PMD_SHIELD = (window.__PMD_SHIELD || 0) + 1;
    e.preventDefault(); e.stopImmediatePropagation();
  }
  // les onglets de l'ancien menu ne s'ouvrent jamais pendant le jeu
  if (playing && e.target.closest?.('button[data-hub]')) { // pas [data-hub] seul : #pd-ui porte aussi cet attribut
    e.preventDefault(); e.stopImmediatePropagation();
  }
}, true);
setInterval(() => {
  const scr = screenOn();
  const open = playing && scr === 'start';
  if (open !== origMapOpen) setOrigMap(open);
  else if (open && performance.now() - lastTranslate > 1500) {
    translateMap(); lastTranslate = performance.now();
  }
  // garde-fou : si une page de l'ancien jeu s'ouvre quand même pendant le
  // jeu (menu, garage, options…), on referme et on revient à la conduite
  // au lieu de laisser tout redémarrer.
  if (playing && scr && scr !== 'start' && uiState() === 'pause' && !root.querySelector('.screen.on')) {
    mapGuardHits++; window.__PMD_MAP_GUARD = mapGuardHits;
    click('#pd-ui [data-do="resume"]');
    setOrigMap(false);
  }
}, 300);
addEventListener('keydown', e => {
  if (!playing || e.repeat) return;
  if (e.code === 'KeyM') {
    e.preventDefault(); e.stopImmediatePropagation();
    if (origMapOpen) { click('#pd-ui [data-do="resume"]'); setOrigMap(false); }
    else dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG', key: 'g' }));
  } else if (e.code === 'Escape' && origMapOpen) {
    e.preventDefault(); e.stopImmediatePropagation();
    click('#pd-ui [data-do="resume"]'); setOrigMap(false);
  }
}, true);

// ----- ses vrais phares BMW Drive (touche L) -----
// Comme dans son jeu : les optiques EXISTANTES du modèle s'allument
// (identifiées par nom + position + couleur, matériau cloné pour ne jamais
// teinter la carrosserie, rien ajouté sur la voiture), deux faisceaux
// SpotLight portée 45 m sans cône ni halo visible, feux arrière rouges
// doux et stop rouge franc dès qu'on freine, clignotants orange.
// Avant = +Z dans le rig Palerme (avant = +X dans BMW Drive).
let lightsOn = true, headSpots = [], headGlow = [], tailGlow = [];
let lensMats = { head: [], tail: [] }; // {mt, side:-1|1}
let lensModel = null, lensTries = 0, brakeGlow = 0;
let indicator = 0, hazardsOn = false, blinkT = 0, blinkOn = false;
function splitMergedLights(group, rig, dim) {
  // optiques avant+arrière fusionnées en un mesh qui traverse la voiture :
  // on sépare ses triangles existants arrière/milieu/avant, sans rien ajouter
  rig.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
  const todo = [];
  group.traverse(o => {
    if (!o.isMesh || !o.visible || Array.isArray(o.material) || !o.material) return;
    const name = ((o.name || '') + ' ' + (o.material.name || '')).toLowerCase();
    const mc = o.material.color, paleMat = mc && Math.min(mc.r, mc.g, mc.b) > 0.42;
    if (!/light|lamp|lens|led/.test(name) && !paleMat) return;
    o.geometry.computeBoundingBox();
    const box = o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    if (size.z > dim.length * 0.75 && size.y < 0.95 && size.x < dim.width * 1.25) todo.push({ o, bySide: false });
    else if (size.x > 0.9 && size.y < 0.5 && Math.abs(center.z) > dim.length * 0.3) todo.push({ o, bySide: true });
  });
  for (const { o, bySide } of todo) {
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const pos = geo.attributes.position;
    const mat4 = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const v = new THREE.Vector3(), buckets = [[], [], []], widths = [0, 0, 0];
    for (let t = 0; t < pos.count; t += 3) {
      v.set(0, 0, 0);
      for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(pos, t + k));
      v.multiplyScalar(1 / 3).applyMatrix4(mat4);
      const b = bySide ? (v.x < 0 ? 0 : 2) : v.z < -dim.length * 0.34 ? 0 : v.z > dim.length * 0.34 ? 2 : 1;
      buckets[b].push(t); widths[b] = Math.max(widths[b], bySide ? Math.abs(v.z) * 2 : Math.abs(v.x) * 2);
    }
    if (buckets[0].length < 20 || buckets[2].length < 20 || (!bySide && (widths[0] < 0.45 || widths[2] < 0.45))) continue;
    const suffix = [' rearlight-split', ' midlight-split', ' headlight-split'];
    buckets.forEach((tris, b) => {
      if (!tris.length) return;
      const g2 = new THREE.BufferGeometry();
      for (const attrName in geo.attributes) {
        const attr = geo.attributes[attrName], arr = new attr.array.constructor(tris.length * 3 * attr.itemSize);
        tris.forEach((tri, ti) => {
          for (let j = 0; j < 3; j++) for (let c = 0; c < attr.itemSize; c++)
            arr[(ti * 3 + j) * attr.itemSize + c] = attr.array[(tri + j) * attr.itemSize + c];
        });
        g2.setAttribute(attrName, new THREE.BufferAttribute(arr, attr.itemSize, attr.normalized));
      }
      const mesh = new THREE.Mesh(g2, o.material);
      mesh.name = (o.name || 'lights') + suffix[b];
      mesh.position.copy(o.position); mesh.quaternion.copy(o.quaternion); mesh.scale.copy(o.scale);
      mesh.castShadow = o.castShadow;
      o.parent.add(mesh);
    });
    o.visible = false;
  }
}
function identifyLenses() {
  const rig = window.__PMD?.vehicle?.rig;
  if (!rig?.root || !bmwGroup || lensModel === bmwGroup) return;
  lensModel = bmwGroup;
  lensMats = { head: [], tail: [] };
  const dim = DIMS[selected] || DIMS.m4c;
  splitMergedLights(bmwGroup, rig, dim);
  rig.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
  const clones = new Map(); const dbg = []; window.__PMD_LENS_DEBUG = dbg;
  const exclude = /tire|tyre|wheel|rim|hub|disc|caliper|arch|fender|bumper|diffuser|exhaust|grille|kidney|mirror|windshield|body|paint|door|hood|bonnet|boot|trunk|tailgate|roof|seat|interior|steering|plate|spoiler|skirt|trim|chrome|badge|logo|emblem|sensor|camera|radar/;
  bmwGroup.traverse(o => {
    if (!o.isMesh || !o.visible || !o.geometry) return;
    o.geometry.computeBoundingBox();
    if (!o.geometry.boundingBox) return;
    const box = o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    if (size.z > 1.25 || size.y > 0.65 || size.x > dim.width * 1.18) return;
    if (center.y < 0.26 || center.y > 1.45) return;
    const isArray = Array.isArray(o.material), list = isArray ? o.material : [o.material];
    let changed = false;
    const next = list.map(mt => {
      if (!mt || !mt.isMeshStandardMaterial) return mt;
      const name = ((o.name || '') + ' ' + (mt.name || '')).toLowerCase();
      const explicitTail = /taillight|tail.?light|rear.?light|brake.?light|stop.?light|back.?light|running_rear|red.?light|rearlight|feu.?arri/.test(name);
      const explicitHead = /headlight|head.?light|drl|front.?light|phare|projector/.test(name);
      const generic = /(light|lamp|lens|signal|indicator)s?([^a-z]|$)|(^|[^a-z])led([^a-z]|$)/.test(name);
      const c = mt.color || new THREE.Color(0xffffff), e = mt.emissive || new THREE.Color(0x000000);
      const redScore = Math.max(c.r - Math.max(c.g, c.b), e.r - Math.max(e.g, e.b));
      if (exclude.test(name) && !explicitTail && !explicitHead) return mt;
      if (/glass|window/.test(name) && !explicitTail && !explicitHead && !generic && redScore < 0.25) return mt;
      const pale = Math.min(c.r, c.g, c.b) > 0.42 && c.b >= c.r * 0.72;
      const atRear = center.z < -dim.length * 0.34 || (explicitTail && center.z < -dim.length * 0.20);
      const atFront = center.z > dim.length * 0.34;
      const small = size.y < 0.48 && size.z < 0.85;
      let kind = null;
      if (atRear && (explicitTail || generic || (small && (redScore > 0.16 || pale)))) kind = 'tail';
      else if (atFront && (explicitHead || generic || (small && pale))) kind = 'head';
      dbg.push({ name, center: [center.x, center.y, center.z].map(v => +v.toFixed(2)), size: [size.x, size.y, size.z].map(v => +v.toFixed(2)), kind });
      if (!kind) return mt;
      const side = center.x >= 0 ? 1 : -1;
      const key = kind + side;
      if (!clones.has(mt)) clones.set(mt, {});
      const per = clones.get(mt);
      if (!per[key]) {
        const clone = mt.clone();
        clone.roughness = Math.min(clone.roughness || 0.4, 0.35);
        clone.envMapIntensity = 0.35;
        if (clone.emissive) clone.emissive.setHex(kind === 'tail' ? 0xd80f22 : 0xdcecff);
        clone.emissiveIntensity = kind === 'tail' ? 0.30 : 0.35;
        per[key] = clone;
        lensMats[kind].push({ mt: clone, side });
      }
      changed = true;
      return per[key];
    });
    if (changed) o.material = isArray ? next : next[0];
  });
  window.__PMD_LENS = { head: lensMats.head.length, tail: lensMats.tail.length };
  if ((!lensMats.head.length || !lensMats.tail.length) && ++lensTries < 8) lensModel = null; // réessaie : le modèle n'était peut-être pas encore posé
  if (lensMats.head.length) { for (const g of headGlow) g.parent?.remove(g); headGlow = []; }
  if (lensMats.tail.length) { for (const g of tailGlow) g.parent?.remove(g); tailGlow = []; }
  applyLights();
}
setInterval(() => { try { identifyLenses(); } catch (e) { window.__PMD_LENS_ERR = String(e.stack || e); lensModel = null; } }, 900);
function buildHeadlights(rig) {
  for (const s of headSpots) { s.parent?.remove(s); s.target.parent?.remove(s.target); }
  for (const g of [...headGlow, ...tailGlow]) g.parent?.remove(g);
  headSpots = []; headGlow = []; tailGlow = [];
  const dim = DIMS[selected] || DIMS.m4c, front = dim.length / 2 - 0.05;
  for (const side of [-1, 1]) {
    const spot = new THREE.SpotLight(0xd8ecff, 0, 45, 0.46, 0.65, 1.0);
    spot.position.set(side * (dim.width / 2 - 0.38), 0.75, front);
    spot.target.position.set(side * (dim.width / 2 - 0.38) * 1.15, -0.4, front + 24);
    spot.userData.pmdKeep = true; spot.target.userData.pmdKeep = true;
    rig.root.add(spot, spot.target); headSpots.push(spot);
  }
  // halo seulement en secours si aucune optique du modèle n'est identifiable
  if (!lensMats.head.length) for (const side of [-1, 1]) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.38,
      blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(side * 0.62, 0.68, front + 0.06); glow.scale.setScalar(0.38);
    glow.userData.pmdKeep = true;
    rig.root.add(glow); headGlow.push(glow);
  }
  if (!lensMats.tail.length) for (const side of [-1, 1]) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff2038, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(side * 0.62, 0.72, -front - 0.06); glow.scale.setScalar(0.34);
    glow.userData.pmdKeep = true;
    rig.root.add(glow); tailGlow.push(glow);
  }
  applyLights();
}
function applyLights() {
  for (const s of headSpots) s.intensity = lightsOn ? 650 : 0;
  for (const g of headGlow) g.visible = lightsOn;
  for (const { mt } of lensMats.head) if (mt.emissive) { mt.emissive.setHex(0xdcecff); mt.emissiveIntensity = lightsOn ? 1.65 : 0.28; }
  applyBrakeLights(brakeGlow > 0.5, 1);
}
function applyBrakeLights(braking, dt) {
  brakeGlow += ((braking ? 1 : 0) - brakeGlow) * (1 - Math.exp(-dt * 18));
  for (const { mt } of lensMats.tail) if (mt.emissive) {
    mt.emissive.setHex(0xff0018);
    mt.emissiveIntensity = (lightsOn ? 0.75 : 0.30) + brakeGlow * 2.4;
  }
  for (const g of tailGlow) { g.visible = lightsOn || brakeGlow > 0.05; g.material.opacity = 0.25 + brakeGlow * 0.65; }
}
function setIndicator(dir) {
  indicator = indicator === dir ? 0 : dir;
  if (indicator !== 0) hazardsOn = false;
  blinkT = 0; blinkOn = indicator !== 0;
  applyLights(); syncCmdPanel();
}
function toggleHazards() {
  hazardsOn = !hazardsOn;
  if (hazardsOn) indicator = 0;
  blinkT = 0; blinkOn = hazardsOn;
  applyLights(); syncCmdPanel();
}
function updateIndicators(dt) {
  const active = indicator !== 0 || hazardsOn;
  if (!active) return;
  blinkT += dt;
  const phase = blinkT % 0.85 < 0.45;
  if (phase !== blinkOn) { blinkOn = phase; applyLights(); syncCmdPanel(); }
  if (!blinkOn) return;
  for (const kind of ['head', 'tail']) for (const { mt, side } of lensMats[kind]) {
    if (hazardsOn || side === indicator) {
      if (mt.emissive) { mt.emissive.setHex(0xff8a1e); mt.emissiveIntensity = 2.4; }
    }
  }
}
addEventListener('keydown', e => {
  if (e.code === 'KeyL' && !e.repeat && playing) {
    e.preventDefault(); e.stopImmediatePropagation();
    lightsOn = !lightsOn; applyLights(); syncCmdPanel();
    setStatus(lightsOn ? 'Phares allumés' : 'Phares éteints');
  }
}, true);

// ----- son personnage BMW Drive : costume, cravate, lunettes de soleil -----
let suit = null, suitMixer = null, suitActions = {}, suitPrev = null, suitSpeed = 0;
async function loadSuit() {
  try {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync('models/suit.glb');
    const model = gltf.scene;
    model.rotation.y = Math.PI / 2; model.scale.setScalar(0.96); model.position.y = -0.010;
    let headBone = null;
    model.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.frustumCulled = false;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(mt => {
          if (/^Suit$/i.test(mt.name)) mt.color.setHex(0x2a3d5c);
          if (/^Tie$/i.test(mt.name)) mt.color.setHex(0x8a1626);
          if (/^White$/i.test(mt.name)) mt.color.setHex(0xf4f6f8);
          if (/^Skin$/i.test(mt.name)) mt.color.setHex(0xe0aa7e);
          if (/^Hair$/i.test(mt.name)) mt.color.setHex(0x2b1d13);
          if (/^Black$/i.test(mt.name)) mt.color.setHex(0x14161a);
        });
      }
      if (o.isBone && /^head$/i.test(o.name)) headBone = o;
    });
    if (headBone) { // lunettes de soleil, échelle d'os centimètres comme dans son jeu
      const glassM = new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.15, metalness: 0.6 });
      const glasses = new THREE.Group(); glasses.scale.setScalar(0.01);
      for (const sd of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.042, 0.014), glassM);
        lens.position.set(sd * 0.044, 0, 0); lens.rotation.y = -sd * 0.16; glasses.add(lens);
        const temple = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.009, 0.165), glassM);
        temple.position.set(sd * 0.081, 0.014, -0.078); glasses.add(temple);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.009, 0.012), glassM);
      bridge.position.set(0, 0.008, 0); glasses.add(bridge);
      glasses.position.set(0, 0.00105, 0.00128);
      glasses.traverse(o => { o.frustumCulled = false; });
      headBone.add(glasses);
    }
    suit = new THREE.Group(); suit.add(model); suit.visible = false;
    window.__PMD?.scene?.add(suit);
    suitMixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      const key = /Idle_Neutral$/i.test(clip.name) ? 'idle' : /\|Walk$/i.test(clip.name) ? 'walk' : /\|Run$/i.test(clip.name) ? 'run' : null;
      if (key && !suitActions[key]) { const a = suitMixer.clipAction(clip); a.play(); suitActions[key] = a; }
    }
  } catch (e) { setStatus('Personnage non chargé : ' + e.message); }
}
let suitLoading = null;
function loadSuitOnce() { if (!suitLoading) suitLoading = loadSuit(); return suitLoading; }
window.__PMD_loadSuit = loadSuitOnce;
loadSuitOnce();
let lastSuitT = performance.now();
(function suitLoop(now) {
  requestAnimationFrame(suitLoop);
  const dt = Math.min(0.05, (now - lastSuitT) / 1000); lastSuitT = now;
  const P = window.__PMD; if (!P) return;
  // personnage d'origine masqué, le sien à la place
  if (P.pedestrian) { P.pedestrian.sprite.visible = false; P.pedestrian.sil.visible = false; }
  if (P.avatar?.root) P.avatar.root.visible = false;
  if (P.vehicle?.rig?.driver) P.vehicle.rig.driver.visible = false;
  if (!suit) return;
  const onFoot = !!P.onFoot, car = P.car;
  suit.visible = onFoot && playing;
  if (!suit.visible) { suitPrev = null; return; }
  const y = P.groundY(car.x, car.z) + (car.deck || 0);
  suit.position.set(car.x, y, car.z);
  suit.rotation.y = car.th - Math.PI / 2;
  if (suitPrev) {
    const v = Math.hypot(car.x - suitPrev.x, car.z - suitPrev.z) / Math.max(dt, 0.001);
    suitSpeed += (Math.min(v, 9) - suitSpeed) * Math.min(1, dt * 8);
  }
  suitPrev = { x: car.x, z: car.z };
  const w = { idle: suitSpeed < 0.25 ? 1 : 0, walk: suitSpeed >= 0.25 && suitSpeed < 3.4 ? 1 : 0, run: suitSpeed >= 3.4 ? 1 : 0 };
  for (const k in suitActions) suitActions[k].setEffectiveWeight(w[k] || 0);
  if (suitMixer) suitMixer.update(dt);
})(performance.now());

// phares reconstruits quand la BMW change ou le rig est refait
let headRig = null;
setInterval(() => {
  const rig = window.__PMD?.vehicle?.rig;
  if (rig?.root && (rig !== headRig || !headSpots.length || headSpots[0].parent !== rig.root)) {
    headRig = rig; buildHeadlights(rig);
  }
}, 700);

// ----- ses roues : rotation et braquage de sa physique (Ackermann inclus) -----
let wheelPivots = [], wheelModel = null;
function splitMergedWheels(mesh, rig) {
  // M4 : les 4 roues sont un seul mesh. On sépare les triangles par coin,
  // sans toucher à la carrosserie, pour pouvoir les animer une par une.
  const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const pos = geo.attributes.position, groups = [[], [], [], []], tireGroups = [[], [], [], []];
  mesh.updateWorldMatrix(true, false);
  const inv = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
  const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
  const v = new THREE.Vector3();
  const dimW = DIMS[selected] || DIMS.m4c;
  for (let i = 0; i < pos.count; i += 3) {
    v.set(0, 0, 0);
    for (let j = 0; j < 3; j++) v.add(new THREE.Vector3().fromBufferAttribute(pos, i + j));
    v.multiplyScalar(1 / 3).applyMatrix4(m);
    const idx = (v.z > 0 ? 0 : 2) + (v.x > 0 ? 0 : 1); // FL FR RL RR, avant +Z, gauche +X
    // pneu = couronne extérieure autour du centre MESURÉ, jante = intérieur
    const wc = dimW.wheelCenter, cz = idx < 2 ? wc[2] : wc[3];
    const r = Math.hypot(v.y - wc[1], v.z - cz);
    (r > wc[4] * 0.72 ? tireGroups : groups)[idx].push(i);
  }
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.94, metalness: 0 });
  const out = [];
  for (let g = 0; g < 4; g++) {
   for (const [tris, mat] of [[groups[g], mesh.material], [tireGroups[g], tireMat]]) {
    if (!tris.length) continue;
    groups[g] = tris;
    const ng = new THREE.BufferGeometry();
    for (const name in geo.attributes) {
      const a = geo.attributes[name], arr = new a.array.constructor(groups[g].length * 3 * a.itemSize);
      groups[g].forEach((tri, t) => {
        for (let j = 0; j < 3; j++) for (let c = 0; c < a.itemSize; c++)
          arr[(t * 3 + j) * a.itemSize + c] = a.array[(tri + j) * a.itemSize + c];
      });
      ng.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    const nm = new THREE.Mesh(ng, mat);
    nm.castShadow = true; nm.userData.pmdWheelPart = true;
    mesh.parent.add(nm); nm.position.copy(mesh.position); nm.quaternion.copy(mesh.quaternion); nm.scale.copy(mesh.scale);
    out.push({ mesh: nm, corner: g });
   }
  }
  mesh.visible = false;
  mesh.userData.pmdWheelOriginal = true; // réaffiché dans l'aperçu sélection
  return out;
}
function setupWheels() {
  const rig = window.__PMD?.vehicle?.rig;
  if (!rig?.root || !bmwGroup) return;
  if (wheelModel === bmwGroup) { // déjà fait : garantir pivots visibles et attachés
    for (const w of wheelPivots) { if (w.pivot.parent !== rig.root) rig.root.add(w.pivot); w.pivot.visible = true; }
    return;
  }
  for (const w of wheelPivots) w.pivot.parent?.remove(w.pivot); // pivots de l'ancienne voiture
  wheelModel = bmwGroup; wheelPivots = [];
  rig.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
  const dim = DIMS[selected] || DIMS.m4c;
  const wc = dim.wheelCenter; // [|x|, y, zAvant, zArrière, rayon] mesurés
  // Coins FL FR RL RR (physique) ; repère rig : avant +Z, GAUCHE +X.
  // Avant ce correctif gauche/droite étaient échangés (Ackermann inversé)
  // et le pivot était au centre théorique, jusqu'à 21 cm du centre réel :
  // la roue orbitait autour du pivot en roulant (« pneus bizarres »).
  const cornerOf = c => (c.z > 0 ? 0 : 2) + (c.x > 0 ? 0 : 1);
  const centerOf = corner => ({
    x: (corner % 2 === 0 ? 1 : -1) * wc[0], y: wc[1],
    z: corner < 2 ? wc[2] : wc[3], r: wc[4], corner,
  });
  const candidates = [], spanning = [];
  bmwGroup.traverse(o => {
    if (!o.isMesh || (!o.visible && !o.userData?.pmdWheelOriginal)) return;
    if (o.userData?.pmdWheelPart) return;
    // géométrie déjà découpée lors d'une sélection précédente :
    // détecter sur l'originale, sinon le mesh roues fusionné devient
    // invisible pour la détection au retour sur cette voiture
    const detGeo = o.userData?.pmdOrigGeo || o.geometry;
    detGeo.computeBoundingBox();
    const b = detGeo.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const label = ((o.name || '') + ' ' + (o.parent?.name || '') + ' ' + (o.material?.name || '')).toLowerCase();
    const named = /wheel|tire|tyre|rim|roda|pneu|freio/.test(label);
    // mesh roues fusionné (4 pneus, 2 jantes…) : découpé par cylindre
    // centré sur le centre mesuré, jamais cloné entier dans un coin.
    if (/tire|tyre|rim|roda|pneu|freio|rotor/.test(label)
        && !/steer|caliper/.test(label)
        && sz.y < 0.92 && c.y < 0.82 && Math.max(sz.x, sz.z) > 1.2) {
      spanning.push(o); return;
    }
    const disc = sz.z > 0.32 && sz.z < 1.1 && sz.y > 0.32 && sz.y < 1.1
      && Math.abs(sz.z - sz.y) < 0.28 * Math.max(sz.z, sz.y)
      && sz.x < 0.55 && c.y < 0.8 && c.y > 0.1 && Math.abs(c.x) > 0.42 && Math.abs(c.z) > 0.75;
    // passage de roue / étrier : fixes, ils ne doivent pas tourner
    // avec la roue (M3 : tub_FL_outer orbitait autour du pivot)
    if (/tub|arch|liner|caliper/.test(label)) return;
    if (((named && sz.y < 1.0 && c.y < 0.65 && Math.abs(c.x) > 0.3) || disc)
        && Math.max(sz.x, sz.z) <= 1.2)
      candidates.push({ mesh: o, c, sz, named });
  });

  const parts = [];
  const sliceTris = (geo, tris) => {
    const ng = new THREE.BufferGeometry();
    for (const name in geo.attributes) {
      const a = geo.attributes[name];
      const arr = new a.array.constructor(tris.length * 3 * a.itemSize);
      tris.forEach((tri, t) => {
        for (let j = 0; j < 3; j++) for (let c = 0; c < a.itemSize; c++)
          arr[(t * 3 + j) * a.itemSize + c] = a.array[(tri + j) * a.itemSize + c];
      });
      ng.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
    }
    return ng;
  };
  // Découpe les triangles EXISTANTS dans le cylindre de la roue (centre
  // mesuré, rayon mesuré) : rien n'est ajouté, l'original garde le reste.
  // La géométrie d'origine est restaurée avant re-découpe, sinon après
  // un changement de voiture puis retour les roues découpées avaient
  // disparu du modèle en cache (plus de roues du tout).
  const extract = (sources, cornersWanted, minTris, maxFrac = 0.45) => {
    const centers = cornersWanted.map(centerOf);
    for (const o of sources) {
      if (o.userData?.pmdOrigGeo) o.geometry = o.userData.pmdOrigGeo;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      if (!o.userData.pmdOrigGeo) o.userData.pmdOrigGeo = geo;
      const pos = geo.attributes.position;
      if (!pos || pos.count < 90) continue;
      const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      const v = new THREE.Vector3(), tmp = new THREE.Vector3();
      const buckets = new Map(), keep = [];
      for (let i = 0; i < pos.count; i += 3) {
        v.set(0, 0, 0);
        for (let j = 0; j < 3; j++) v.add(tmp.fromBufferAttribute(pos, i + j));
        v.multiplyScalar(1 / 3).applyMatrix4(m);
        let hit = null;
        for (const c of centers) {
          const dy = v.y - c.y, dz = v.z - c.z, rr = c.r + 0.015;
          if (dy * dy + dz * dz < rr * rr && v.y < c.y + c.r + 0.03 &&
              Math.abs(v.x - c.x) < 0.22) { hit = c.corner; break; }
        }
        if (hit === null) keep.push(i);
        else { if (!buckets.has(hit)) buckets.set(hit, []); buckets.get(hit).push(i); }
      }
      let extracted = 0;
      for (const tris of buckets.values()) if (tris.length >= minTris) extracted += tris.length;
      if (!extracted || extracted > (pos.count / 3) * maxFrac) continue;
      const keptTris = [...keep];
      for (const [corner, tris] of buckets) {
        if (tris.length < minTris) { keptTris.push(...tris); continue; }
        const nm = new THREE.Mesh(sliceTris(geo, tris), o.material);
        nm.castShadow = true; nm.userData.pmdWheelPart = true;
        o.parent.add(nm);
        nm.position.copy(o.position); nm.quaternion.copy(o.quaternion); nm.scale.copy(o.scale);
        rig.root.updateMatrixWorld(true);
        const inv2 = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
        nm.updateWorldMatrix(true, false);
        new THREE.Matrix4().multiplyMatrices(inv2, nm.matrixWorld)
          .decompose(nm.position, nm.quaternion, nm.scale);
        rig.root.add(nm);
        parts.push({ mesh: nm, corner, extracted: true,
          tire: tris.length >= 400 && /tire|tyre|pneu/.test((o.material?.name || '').toLowerCase()) });
      }
      o.geometry = sliceTris(geo, keptTris);
    }
  };

  // 1) roues fusionnées : extraction pneus/jantes sur les 4 coins
  if (spanning.length) extract(spanning, [0, 1, 2, 3], 40, 1.01);
  const extractedCorners = new Set(parts.filter(p => p.tire).map(p => p.corner));

  // 2) pièces séparées clonées dans les pivots, originales masquées
  //    (modèle en cache complet pour l'aperçu et un retour ultérieur).
  //    Un pneu déjà extrait ne doit pas être doublé par son clone.
  for (const k of candidates) {
    const corner = cornerOf(k.c);
    const tireSized = k.sz.y > 0.6 && /tire|tyre|pneu/.test(
      ((k.mesh.name || '') + ' ' + (k.mesh.material?.name || '')).toLowerCase());
    if (tireSized && extractedCorners.has(corner)) {
      k.mesh.visible = false; k.mesh.userData.pmdWheelOriginal = true; continue;
    }
    const cl = k.mesh.clone();
    cl.visible = true; cl.userData.pmdWheelPart = true; delete cl.userData.pmdWheelOriginal;
    new THREE.Matrix4().multiplyMatrices(inv, k.mesh.matrixWorld)
      .decompose(cl.position, cl.quaternion, cl.scale);
    rig.root.add(cl);
    k.mesh.visible = false; k.mesh.userData.pmdWheelOriginal = true;
    parts.push({ mesh: cl, corner, c: k.c });
  }

  // 3) coins encore sans roue (roues fusionnées à la carrosserie, XM…) :
  //    découpe dans tous les meshes visibles, cylindre mesuré.
  {
    const have = new Set(parts.map(p => p.corner));
    const missing = [0, 1, 2, 3].filter(c => !have.has(c));
    if (missing.length) {
      const sources = [];
      bmwGroup.traverse(o => {
        if (o.isMesh && o.visible && !o.userData?.pmdWheelPart
            && !Array.isArray(o.material) && !spanning.includes(o)) sources.push(o);
      });
      extract(sources, missing, 60);
    }
  }

  rig.root.updateMatrixWorld(true);
  const byCorner = [[], [], [], []];
  for (const p of parts) byCorner[p.corner].push(p.mesh);
  for (let corner = 0; corner < 4; corner++) {
    if (!byCorner[corner].length) continue;
    const front = corner < 2, c = centerOf(corner);
    const pivot = new THREE.Group();
    pivot.position.set(c.x, c.y, c.z); // centre MESURÉ : rotation sans orbite
    pivot.rotation.order = 'YXZ'; // braquage Y puis roulement X (axe braqué)
    pivot.userData.pmdKeep = true; // attach() ne doit jamais le masquer
    rig.root.add(pivot);
    for (const mesh of byCorner[corner]) pivot.attach(mesh);
    wheelPivots.push({ pivot, corner, front, baseY: c.y, curY: c.y });
  }
  window.__PMD_WHEELS = wheelPivots.length;
  window.__PMD_WHEEL_CORNERS = wheelPivots.map(w => w.corner);
  if (wheelPivots.length) setStatus(car().name + ' prête, roues animées');
}
setInterval(setupWheels, 900);

// ----- sa fumée pneus légère (drift, frein à main, patinage) -----
const smokePool = [];
{
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(235,238,242,.85)'); gr.addColorStop(1, 'rgba(235,238,242,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
    sp.visible = false; sp.userData = { life: 0, vx: 0, vy: 0, vz: 0 };
    smokePool.push(sp);
  }
}
let smokeAcc = 0, lastSmokeT = performance.now();
(function smokeLoop(now) {
  requestAnimationFrame(smokeLoop);
  const dt = Math.min(0.05, (now - lastSmokeT) / 1000); lastSmokeT = now;
  const P = window.__PMD; if (!P?.scene || !P.car) return;
  for (const sp of smokePool) if (!sp.parent) P.scene.add(sp);
  const car = P.car, st = car._bmw;
  bmwSoundUpdate(selected, car, playing);
  // stop dès la pédale (clavier, tactile ou frein à main), même à l'arrêt
  applyBrakeLights(playing && !P.onFoot && ((st?.brakeSmooth || 0) > 0.05 || car.hb), dt);
  updateIndicators(dt);
  // roues : angles et braquages calculés par sa physique.
  // Signe braquage : physique + = gauche, rig avant +Z/gauche +X,
  // rotation.y + tourne le nez de roue vers +X = gauche. Le signe
  // était inversé : les roues braquaient à droite en tournant à gauche.
  if (st?.wheelAngles) for (const w of wheelPivots) {
    w.pivot.rotation.y = w.front ? (st.wheelSteers?.[w.corner] || 0) : 0;
    w.pivot.rotation.x = st.wheelAngles[w.corner] || 0;
    // suspension par roue : chaque pivot suit SON sol (trottoir pris
    // par une seule roue visible), borné et lissé
    const tw = st.tire?.wheels?.[w.corner];
    const targetY = w.baseY + (tw && st.tire
      ? Math.max(-0.20, Math.min(0.20, tw.h - st.tire.avgH)) : 0);
    w.curY += (targetY - w.curY) * (1 - Math.exp(-dt * 14));
    w.pivot.position.y = w.curY;
  }
  // caisse sur ses ressorts : roulis/tangage physique + pente du sol,
  // les roues (pivots séparés) restent plantées. Avant, la BMW était
  // sous rig.root sans aucun roulis/tangage visible.
  if (bmwGroup) {
    const qBase = smokeLoop._qBase || (smokeLoop._qBase =
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0)));
    if (playing && st && !P.onFoot) {
      const roll = Math.max(-0.14, Math.min(0.14, (st.bodyRoll || 0) + (st.tireRoll || 0)));
      const pitch = Math.max(-0.12, Math.min(0.12, (st.bodyPitch || 0) - (st.tirePitch || 0)));
      const qBody = smokeLoop._qBody || (smokeLoop._qBody = new THREE.Quaternion());
      const eBody = smokeLoop._eBody || (smokeLoop._eBody = new THREE.Euler(0, 0, 0, 'YXZ'));
      eBody.set(pitch, 0, roll);
      bmwGroup.quaternion.copy(qBody.setFromEuler(eBody)).multiply(qBase);
    } else bmwGroup.quaternion.copy(qBase);
  }
  const drifting = playing && !P.onFoot && st && Math.abs(car.vf) > 6 &&
    ((st.drift || 0) > 0.3 || Math.abs(car.slip || 0) > 0.22 || car.hb);
  if (drifting) {
    smokeAcc += dt * 7;
    while (smokeAcc >= 1) {
      smokeAcc -= 1;
      const sp = smokePool.find(s => s.userData.life <= 0); if (!sp) break;
      const sn = Math.sin(car.th), cs = Math.cos(car.th), side = Math.random() < 0.5 ? -1 : 1;
      sp.position.set(car.x - sn * 1.45 + cs * 0.8 * side,
        P.groundY(car.x, car.z) + (car.deck || 0) + 0.22,
        car.z - cs * 1.45 - sn * 0.8 * side);
      sp.userData = { life: 0.9, vx: car.vx * 0.22, vy: 0.7, vz: car.vz * 0.22 };
      sp.visible = true;
    }
  }
  for (const sp of smokePool) {
    if (sp.userData.life <= 0) { sp.visible = false; continue; }
    sp.userData.life -= dt;
    sp.position.x += sp.userData.vx * dt; sp.position.y += sp.userData.vy * dt; sp.position.z += sp.userData.vz * dt;
    const t = 1 - Math.max(0, sp.userData.life) / 0.9;
    sp.scale.setScalar(0.7 + t * 1.6);
    sp.material.opacity = 0.16 * (1 - t);
  }
})(performance.now());

// touches de son jeu : K klaxon, T respawn, X warnings (déjà), C caméra (déjà)
addEventListener('keydown', e => {
  if (!playing || e.repeat) return;
  if (e.code === 'KeyK') { bmwSoundStart(selected); bmwHorn(); }
  if (e.code === 'KeyT' && window.__PMD?.car) {
    const c = window.__PMD.car;
    window.__PMD.vehicle.placeAt(c.x, c.z);
    if (c._bmw) c._bmw = null;
    setStatus('Respawn sur la route');
  }
});
addEventListener('keyup', e => {
  if (e.code === 'KeyK') dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyH', key: 'h' }));
});

// ----- vues caméra : touche C (PC) et bouton Vue tactile clair (mobile et PC) -----
const VIEW_NAMES = { 0: 'Vue proche', 1: 'Vue cockpit', 2: 'Vue capot', 3: 'Vue loin', 4: 'Vue tableau', 5: 'Vue rétroviseurs', 6: 'Vue du dessus' };
const camBtn = document.createElement('button');
camBtn.id = 'pmd-cambtn'; camBtn.type = 'button'; camBtn.textContent = 'Vue';
camBtn.setAttribute('aria-label', 'Changer de vue caméra');
const camStyle = document.createElement('style');
camStyle.textContent = `#pmd-cambtn{position:absolute;top:252px;right:14px;pointer-events:auto;
 min-width:52px;height:44px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.45);
 background:rgba(5,9,15,.78);color:#fff;font:700 15px 'Barlow',system-ui,sans-serif;cursor:pointer;z-index:5}
html.pmd-phone #pmd-cambtn{top:64px;right:auto;left:70px}
html.pmd-phone .pausebtn{top:64px !important;right:auto !important;left:14px !important}
#pmd-viewname{position:absolute;top:18%;left:50%;transform:translateX(-50%);background:rgba(5,9,15,.78);
 border:1px solid rgba(143,195,242,.5);border-radius:999px;padding:8px 20px;font:700 16px 'Barlow',system-ui,sans-serif;
 opacity:0;transition:opacity .3s;pointer-events:none;white-space:nowrap}
#pmd-viewname.on{opacity:1}
.hz-map{z-index:6 !important}`;
document.head.append(camStyle);
const viewName = document.createElement('div'); viewName.id = 'pmd-viewname';
hud.append(camBtn, viewName);
let viewNameTimer = 0;
const VIEW_CYCLE = [3, 0, 1, 2, 6]; // loin, proche, cockpit BMW, capot, dessus
function cycleView() {
  const v = window.__PMD?.vehicle; if (!v || !playing) return;
  const cur = VIEW_CYCLE.indexOf(v.camState?.mode);
  v.camState.mode = VIEW_CYCLE[(cur + 1) % VIEW_CYCLE.length];
  dispatchEvent(new CustomEvent('pd-camera', { detail: v.camState.mode }));
  const mode = v.camState?.mode;
  viewName.textContent = VIEW_NAMES[mode] || 'Vue caméra';
  viewName.classList.add('on');
  clearTimeout(viewNameTimer);
  viewNameTimer = setTimeout(() => viewName.classList.remove('on'), 1400);
  window.__PMD_VIEW = mode;
}
camBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); cycleView(); });
camBtn.addEventListener('touchend', e => { e.preventDefault(); e.stopPropagation(); cycleView(); }, { passive: false });
addEventListener('keydown', e => {
  if (e.code === 'KeyC' && !e.repeat && playing && !origMapOpen) {
    e.preventDefault(); e.stopImmediatePropagation(); cycleView();
  }
}, true);

// ----- grande carte au tactile : appui sur la minimap (en haut sur téléphone) -----
// Un seul envoi par appui : avant, touchend + click + les deux zones
// emboîtées envoyaient « G » jusqu'à 4 fois pour un seul tap.
let lastMapTap = 0;
function openBigMap() {
  const now = performance.now();
  if (!playing || origMapOpen || now - lastMapTap < 900) return;
  lastMapTap = now;
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG', key: 'g' }));
}
{
  const el = document.querySelector('.hz-map');
  if (el) {
    el.style.pointerEvents = 'auto';
    el.addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); openBigMap(); });
  }
}

// bouton Fermer la carte, tactile garanti (mobile et PC)
const mapCloseBtn = document.createElement('button');
mapCloseBtn.id = 'pmd-mapclose'; mapCloseBtn.type = 'button'; mapCloseBtn.textContent = '✕ Fermer';
mapCloseBtn.setAttribute('aria-label', 'Fermer la carte');
const mcStyle = document.createElement('style');
mcStyle.textContent = `#pmd-mapclose{display:none;position:fixed;top:10px;left:10px;z-index:100001;pointer-events:auto;
 min-height:40px;min-width:44px;padding:0 14px;border-radius:999px;border:1px solid rgba(143,195,242,.55);
 background:rgba(5,9,15,.72);color:#fff;font:700 14px 'Barlow',system-ui,sans-serif;cursor:pointer;
 box-shadow:0 4px 14px rgba(0,0,0,.4)}
body.pmd-origmap #pmd-mapclose{display:block}`;
document.head.append(mcStyle); document.body.append(mapCloseBtn);
let lastMapClose = 0;
function closeBigMap() {
  const now = performance.now();
  if (now - lastMapClose < 900) return;
  lastMapClose = now;
  click('#pd-ui [data-do="resume"]');
  setOrigMap(false); // retour jeu immédiat, sans attendre l'intervalle de surveillance
}
mapCloseBtn.addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); closeBigMap(); });


// ----- combiné BMW (demandé le 2027-01-02) -----
// Compteur style BMW : vitesse en gros, plus haut et plus lisible que
// l'ancien affichage, compte-tours, rapport engagé, mode auto/manuel,
// régulateur. Palettes : boutons −/+ à l'écran, touches E (rapport +)
// et B (rapport −) en manuel, N bascule auto/manuel.
const gearbox = window.__PMD_GEARBOX = { manual: false, shift: 0 };
// Vrai combiné esprit BMW M Live Cockpit : deux arcs « haricots » ouverts
// vers le centre (vitesse à gauche, compte-tours à droite, zone rouge M),
// aiguilles, chiffres, rapport au centre. En HAUT à droite : rien sur la
// voiture ni sur la route. Aucun flou d'arrière-plan (coût GPU en ville).
function clTicks(cx, cy, r, n, labels) {
  let out = '';
  for (let i = 0; i <= n; i++) {
    const f = i / n, a = (150 + f * 240) * Math.PI / 180; // bas-gauche -> haut -> bas-droite, ouvert en bas
    const x1 = cx + Math.cos(a) * (r - 7), y1 = cy + Math.sin(a) * (r - 7);
    const x2 = cx + Math.cos(a) * r, y2 = cy + Math.sin(a) * r;
    out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(255,255,255,.75)" stroke-width="2"/>`;
    if (labels && labels[i] !== undefined) {
      const tx = cx + Math.cos(a) * (r - 17), ty = cy + Math.sin(a) * (r - 17) + 4;
      out += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle">${labels[i]}</text>`;
    }
  }
  return out;
}
const cluster = document.createElement('div');
cluster.id = 'pmd-cluster';
cluster.innerHTML = `
<svg viewBox="0 0 360 150" aria-hidden="true">
  <path d="M34 107 A62 62 0 1 1 142 107" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="7" stroke-linecap="round"/>
  <path id="pmd-spd-arc" d="M34 107 A62 62 0 1 1 142 107" fill="none" stroke="#8fc3f2" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 400"/>
  <path d="M218 107 A62 62 0 1 1 326 107" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="7" stroke-linecap="round"/>
  <path d="M332 62 A62 62 0 0 1 326 107" fill="none" stroke="#e22739" stroke-width="7" stroke-linecap="round" opacity=".85"/>
  <path id="pmd-rpm-arc" d="M218 107 A62 62 0 1 1 326 107" fill="none" stroke="#ffb02e" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 400"/>
  <g font-family="Barlow Condensed,system-ui" fill="rgba(255,255,255,.85)" font-size="13" font-weight="700">
    ${clTicks(88, 76, 52, 6, ['0','50','100','150','200','250','300'])}
    ${clTicks(272, 76, 52, 8, ['0','1','2','3','4','5','6','7','8'])}
  </g>
  <g id="pmd-spd-needle"><line x1="88" y1="76" x2="43" y2="102" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>
  <g id="pmd-rpm-needle"><line x1="272" y1="76" x2="227" y2="102" stroke="#ffb02e" stroke-width="3" stroke-linecap="round"/></g>
  <circle cx="88" cy="76" r="5" fill="#dfe7ef"/><circle cx="272" cy="76" r="5" fill="#dfe7ef"/>
  <text x="88" y="140" text-anchor="middle" font-family="Barlow,system-ui" font-size="10" letter-spacing="2" fill="rgba(255,255,255,.7)">km/h</text>
  <text x="272" y="140" text-anchor="middle" font-family="Barlow,system-ui" font-size="10" letter-spacing="1" fill="rgba(255,255,255,.7)">tr/min ×1000</text>
</svg>
<div class="cl-center">
  <div id="pmd-cl-gear">D1</div>
  <div id="pmd-cl-speed">0</div>
  <div id="pmd-cl-mode">AUTO</div>
  <div id="pmd-cl-cruise" hidden>◉ <b>50</b></div>
</div>
<div class="cl-paddles">
  <button type="button" id="pmd-shift-down" aria-label="Rapport inférieur">−</button>
  <button type="button" id="pmd-mode-btn">Manuel</button>
  <button type="button" id="pmd-shift-up" aria-label="Rapport supérieur">+</button>
</div>`;
const clusterStyle = document.createElement('style');
clusterStyle.textContent = `
#pmd-cluster{position:absolute;top:14px;right:14px;width:min(330px,34vw);z-index:4;pointer-events:none;
 padding:2px 8px 4px;border-radius:22px;background:linear-gradient(180deg,rgba(4,8,14,.92),rgba(4,8,14,.78));
 border:1px solid rgba(143,195,242,.45);box-shadow:0 14px 38px rgba(0,0,0,.5);color:#fff}
#pmd-cluster svg{width:100%;height:auto;display:block}
#pmd-cluster .cl-center{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);text-align:center}
#pmd-cl-gear{font:800 26px 'Barlow Condensed',system-ui,sans-serif;color:var(--bmw-light);line-height:1}
#pmd-cl-speed{font:800 40px 'Barlow Condensed',system-ui,sans-serif;line-height:.95}
#pmd-cl-mode{font:700 10px 'Barlow',system-ui,sans-serif;letter-spacing:.22em;color:rgba(255,255,255,.8)}
#pmd-cl-cruise{margin-top:2px;font:800 13px 'Barlow',system-ui;color:#7ee2a8}
#pmd-cluster.manual #pmd-cl-gear,#pmd-cluster.manual #pmd-cl-mode{color:#ffb02e}
#pmd-cluster .cl-paddles{display:flex;gap:5px;justify-content:center;pointer-events:auto;margin-top:-4px}
#pmd-cluster .cl-paddles button{min-width:44px;min-height:32px;padding:0 10px;border-radius:999px;cursor:pointer;
 border:1px solid rgba(255,255,255,.45);background:rgba(255,255,255,.1);color:#fff;font:800 13px 'Barlow',system-ui,sans-serif}
#pmd-cluster .cl-paddles button:active{background:var(--bmw)}
#pmd-spd-needle,#pmd-rpm-needle{will-change:transform}
#pmd-hud .pmd-speed,#pmd-hud .speedbox{display:none}
html.pmd-phone #pmd-cluster{top:8px;right:8px;width:min(238px,42vw);border-radius:16px;padding:0 5px 3px}
html.pmd-phone #pmd-cl-speed{font-size:29px}
html.pmd-phone #pmd-cl-gear{font-size:19px}
html.pmd-phone #pmd-cluster .cl-paddles button{min-width:40px;min-height:34px;font-size:12px}
`;
document.head.append(clusterStyle);
hud.append(cluster);
const clSpeed = cluster.querySelector('#pmd-cl-speed');
const clGear = cluster.querySelector('#pmd-cl-gear');
const clMode = cluster.querySelector('#pmd-cl-mode');
const clCruise = cluster.querySelector('#pmd-cl-cruise');
const rpmArc = cluster.querySelector('#pmd-rpm-arc');
const spdArc = cluster.querySelector('#pmd-spd-arc');
const spdNeedle = cluster.querySelector('#pmd-spd-needle');
const rpmNeedle = cluster.querySelector('#pmd-rpm-needle');
let dispKmh = 0, dispRpm = 0, lastClusterText = '', lastCruiseTxt = '';
function updateCluster() {
  const car = window.__PMD?.car;
  if (!car) return;
  const kmh = Math.abs(car.vf || 0) * 3.6;
  const rpmRaw = car._bmwRpm || 0;
  const rpm = rpmRaw <= 1.2 ? rpmRaw * 8000 : rpmRaw;
  dispKmh += (kmh - dispKmh) * 0.35; dispRpm += (rpm - dispRpm) * 0.35; // aiguilles fluides
  const sf = Math.max(0, Math.min(1, dispKmh / 300));
  const rf = Math.max(0, Math.min(1, (dispRpm - 700) / 7300));
  spdNeedle.style.transform = `rotate(${(sf * 240).toFixed(1)}deg)`;
  spdNeedle.style.transformOrigin = '88px 76px';
  rpmNeedle.style.transform = `rotate(${(rf * 240).toFixed(1)}deg)`;
  rpmNeedle.style.transformOrigin = '272px 76px';
  spdArc.style.strokeDasharray = (sf * 260).toFixed(1) + ' 400';
  rpmArc.style.strokeDasharray = (rf * 260).toFixed(1) + ' 400';
  const label = car._bmwGearLabel || 'N';
  const shown = label === 'N' ? '1' : label;
  const gearTxt = gearbox.manual ? ('M' + shown) : (shown === 'R' ? 'R' : 'D' + shown);
  const key = Math.round(kmh) + '|' + gearTxt + '|' + gearbox.manual;
  if (key !== lastClusterText) {
    lastClusterText = key;
    clSpeed.textContent = String(Math.round(kmh));
    clGear.textContent = gearTxt;
    clMode.textContent = gearbox.manual ? 'MANUEL' : 'AUTO';
    cluster.classList.toggle('manual', gearbox.manual);
    cluster.querySelector('#pmd-mode-btn').textContent = gearbox.manual ? 'Auto' : 'Manuel';
  }
  const cr = window.__PMD_CRUISE;
  const crTxt = cr?.on ? String(cr.targetKmh) : '';
  if (crTxt !== lastCruiseTxt) {
    lastCruiseTxt = crTxt;
    clCruise.hidden = !crTxt;
    if (crTxt) clCruise.querySelector('b').textContent = crTxt;
  }
}
setInterval(() => { if (playing) updateCluster(); }, 50);
function setManual(on) {
  gearbox.manual = !!on;
  if (gearbox.manual) gearbox.shift = 0;
  lastClusterText = ''; updateCluster();
}
function shiftGear(d) {
  if (!playing || window.__PMD?.onFoot) return;
  if (!gearbox.manual) setManual(true);
  gearbox.shift += d;
  updateCluster();
}
cluster.querySelector('#pmd-shift-up').addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); shiftGear(1); });
cluster.querySelector('#pmd-shift-down').addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); shiftGear(-1); });
cluster.querySelector('#pmd-mode-btn').addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); setManual(!gearbox.manual); });
addEventListener('keydown', e => {
  if (!playing || e.repeat || origMapOpen || window.__PMD?.onFoot) return;
  if (e.code === 'KeyN') { e.preventDefault(); e.stopImmediatePropagation(); setManual(!gearbox.manual); }
  else if (gearbox.manual && e.code === 'KeyE') { e.preventDefault(); e.stopImmediatePropagation(); shiftGear(1); }
  else if (gearbox.manual && e.code === 'KeyB') { e.preventDefault(); e.stopImmediatePropagation(); shiftGear(-1); }
}, true);
window.__PMD_CLUSTER = { update: updateCluster, setManual, shiftGear, gearbox };

// ----- vue cockpit BMW (idée 3 choisie le 2027-01-02, refaite en vrai 3D
// le soir même : l'overlay 2D cachait la route) -----
// Habitacle 3D générique BMW (src/pmd-cockpit.js), hauteur d'œil adaptée
// par modèle : SUV plus haut que coupés/berlines. Rien sur les carrosseries.
const SUV_IDS = new Set(['x5m', 'x6m', 'xm', 'ix']);
setInterval(() => {
  const rig = window.__PMD?.vehicle?.rig;
  if (rig?.A) {
    rig.A.cockpitEye = { x: 0.36, y: SUV_IDS.has(selected) ? 1.34 : 1.20, z: -0.10 };
    rig.A.cabin = false;
  }
}, 700);
window.__PMD_COCKPIT = initCockpit({
  isActive: () => playing && !origMapOpen && !window.__PMD?.onFoot &&
    window.__PMD?.vehicle?.camState?.mode === 1,
  carName: () => car().name,
  carId: () => selected,
  gearLabel: () => {
    const label = window.__PMD?.car?._bmwGearLabel || 'N';
    const shown = label === 'N' ? '1' : label;
    return gearbox.manual ? ('M' + shown) : (shown === 'R' ? 'R' : 'D' + shown);
  },
});

// ----- panneau de commande (demandé le 2027-01-02) -----
// Bouton « Commandes » en jeu : un appui ouvre, rappuyer ferme.
// Clignotants, warnings, phares, klaxon, caméra, carte, respawn, sortir.
const cmdBtn = document.createElement('button');
cmdBtn.id = 'pmd-cmdbtn'; cmdBtn.type = 'button'; cmdBtn.textContent = 'Commandes';
cmdBtn.setAttribute('aria-label', 'Ouvrir le panneau de commande');
cmdBtn.setAttribute('aria-expanded', 'false');
const cmdPanel = document.createElement('div');
cmdPanel.id = 'pmd-cmdpanel';
cmdPanel.innerHTML = `
<div class="cmd-title">Commandes</div>
<div class="cmd-grid">
<button type="button" data-cmd="indL" aria-pressed="false">◀ Cligno gauche</button>
<button type="button" data-cmd="indR" aria-pressed="false">Cligno droit ▶</button>
<button type="button" data-cmd="haz" aria-pressed="false">⚠ Warnings</button>
<button type="button" data-cmd="lights" aria-pressed="true">Phares</button>
<button type="button" data-cmd="horn">Klaxon</button>
<button type="button" data-cmd="cam">Vue caméra</button>
<button type="button" data-cmd="map">Grande carte</button>
<button type="button" data-cmd="respawn">Respawn</button>
<button type="button" data-cmd="foot">Sortir / Rentrer</button>
<button type="button" data-cmd="cruise" aria-pressed="false">◉ Régulateur</button>
<button type="button" data-cmd="cruiseMinus" aria-label="Baisser la consigne du régulateur">− 5 km/h</button>
<button type="button" data-cmd="cruisePlus" aria-label="Augmenter la consigne du régulateur">+ 5 km/h</button>
<button type="button" data-cmd="manual" aria-pressed="false">Boîte manuelle (N)</button>
<button type="button" data-cmd="shiftDown">Rapport − (B)</button>
<button type="button" data-cmd="shiftUp">Rapport + (E)</button>
</div>`;
const cmdStyle = document.createElement('style');
cmdStyle.textContent = `#pmd-cmdbtn{position:absolute;top:306px;right:14px;pointer-events:auto;
 min-width:52px;height:44px;padding:0 16px;border-radius:999px;border:1px solid rgba(255,255,255,.45);
 background:rgba(5,9,15,.78);color:#fff;font:700 15px 'Barlow',system-ui,sans-serif;cursor:pointer;z-index:5}
#pmd-cmdbtn[aria-expanded="true"]{background:var(--bmw);border-color:var(--bmw)}
#pmd-cmdpanel{display:none;position:absolute;top:calc(14px + clamp(92px,16vh,124px) + 160px);right:14px;z-index:6;
 width:min(300px,86vw);pointer-events:auto;background:rgba(5,9,15,.92);border:1px solid rgba(143,195,242,.45);
 border-radius:18px;padding:14px;box-shadow:0 18px 50px rgba(0,0,0,.6);}
#pmd-cmdpanel.on{display:block}
#pmd-cmdpanel .cmd-title{font:700 17px 'Barlow Condensed',system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;
 color:var(--bmw-light);margin-bottom:10px}
#pmd-cmdpanel .cmd-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#pmd-cmdpanel button{min-height:48px;padding:8px 6px;border-radius:12px;border:1px solid rgba(255,255,255,.35);
 background:rgba(255,255,255,.08);color:#fff;font:700 14px 'Barlow',system-ui,sans-serif;cursor:pointer}
#pmd-cmdpanel button[aria-pressed="true"]{background:var(--bmw);border-color:var(--bmw-light)}
#pmd-cmdpanel button[data-cmd="haz"][aria-pressed="true"]{background:#b45309;border-color:#f59e0b}
html.pmd-phone #pmd-cmdbtn{top:64px;right:auto;left:132px}
html.pmd-phone #pmd-cmdpanel{top:116px;right:auto;left:14px;width:min(440px,60vw);padding:10px 12px}
html.pmd-phone #pmd-cmdpanel .cmd-grid{grid-template-columns:1fr 1fr 1fr;gap:7px}
html.pmd-phone #pmd-cmdpanel button{min-height:46px;font-size:13px;padding:6px 4px}`;
document.head.append(cmdStyle);
hud.append(cmdBtn, cmdPanel);
let cmdOpen = false;
// ----- régulateur de vitesse : panneau Commandes + touche Y, + / - consigne -----
// L'état vit dans window.__PMD_CRUISE, lu par src/player/vehicle.js qui dose
// gaz/frein dans sa physique et coupe dès que le conducteur freine.
const cruise = window.__PMD_CRUISE = { on: false, targetKmh: 50 };
function cruiseHud() {
  const el = document.getElementById('pmd-cruise-hud');
  if (el) { el.hidden = !cruise.on; document.getElementById('pmd-cruise-val').textContent = cruise.targetKmh; }
}
function setCruise(on) {
  const car = window.__PMD?.car;
  if (on && (!playing || window.__PMD?.onFoot)) return;
  if (on) { // consigne = vitesse actuelle, arrondie à 5, mini 30 km/h
    const kmh = Math.abs(car?.vf || 0) * 3.6;
    cruise.targetKmh = Math.max(30, Math.min(200, Math.round(kmh / 5) * 5));
  }
  cruise.on = !!on; cruiseHud(); syncCmdPanel();
}
function bumpCruise(d) {
  cruise.targetKmh = Math.max(20, Math.min(220, cruise.targetKmh + d));
  if (!cruise.on && playing && !window.__PMD?.onFoot) cruise.on = true; // + / - active aussi, consigne choisie gardée
  cruiseHud(); syncCmdPanel();
}
addEventListener('keydown', e => {
  if (!playing || e.repeat || origMapOpen) return;
  if (e.code === 'KeyY') { e.preventDefault(); setCruise(!cruise.on); }
  else if (cruise.on && (e.code === 'Equal' || e.code === 'NumpadAdd')) { e.preventDefault(); bumpCruise(5); }
  else if (cruise.on && (e.code === 'Minus' || e.code === 'NumpadSubtract')) { e.preventDefault(); bumpCruise(-5); }
}, true);
setInterval(() => { // frein coupé côté physique, sortie voiture, menu : HUD et panneau suivent
  if (cruise.on && (!playing || window.__PMD?.onFoot)) cruise.on = false;
  cruiseHud();
  const b = cmdPanel.querySelector('[data-cmd="cruise"]');
  if (b) { b.setAttribute('aria-pressed', String(cruise.on));
    b.textContent = cruise.on ? `◉ Régulateur ${cruise.targetKmh}` : '◉ Régulateur'; }
}, 300);
function syncCmdPanel() {
  const set = (name, on) => cmdPanel.querySelector(`[data-cmd="${name}"]`)?.setAttribute('aria-pressed', String(!!on));
  set('indL', indicator === -1); set('indR', indicator === 1);
  set('haz', hazardsOn); set('lights', lightsOn); set('cruise', cruise.on); set('manual', gearbox.manual);
}
function toggleCmdPanel(force) {
  cmdOpen = force !== undefined ? force : !cmdOpen;
  cmdPanel.classList.toggle('on', cmdOpen);
  cmdBtn.setAttribute('aria-expanded', String(cmdOpen));
  if (cmdOpen) syncCmdPanel();
}
cmdBtn.addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); toggleCmdPanel(); });
cmdPanel.addEventListener('pointerup', e => {
  const b = e.target.closest?.('[data-cmd]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const cmd = b.dataset.cmd;
  if (cmd === 'indL') setIndicator(-1);
  else if (cmd === 'indR') setIndicator(1);
  else if (cmd === 'haz') toggleHazards();
  else if (cmd === 'lights') { lightsOn = !lightsOn; applyLights(); }
  else if (cmd === 'horn') { bmwSoundStart(selected); bmwHorn(); }
  else if (cmd === 'cam') cycleView();
  else if (cmd === 'map') { toggleCmdPanel(false); openBigMap(); }
  else if (cmd === 'respawn' && window.__PMD?.car) {
    const c = window.__PMD.car;
    window.__PMD.vehicle.placeAt(c.x, c.z);
    if (c._bmw) c._bmw = null;
  }
  else if (cmd === 'foot') dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', key: 'f' }));
  else if (cmd === 'cruise') setCruise(!cruise.on);
  else if (cmd === 'cruisePlus') bumpCruise(5);
  else if (cmd === 'cruiseMinus') bumpCruise(-5);
  else if (cmd === 'manual') setManual(!gearbox.manual);
  else if (cmd === 'shiftUp') shiftGear(1);
  else if (cmd === 'shiftDown') shiftGear(-1);
  syncCmdPanel();
});
syncCmdPanel();
window.__PMD_CMD = { toggle: toggleCmdPanel, get open() { return cmdOpen; } };
window.__PMD_CRUISE_API = { set: setCruise, bump: bumpCruise, state: cruise };

// Crochet de vérification (mesures refonte) : liste, chargement et
// comptage des morceaux de chaque BMW, sans effet sur le jeu.
window.__PMD_CARS_DEBUG = {
  list: () => CARS.map(c => c.id),
  async measure(id) {
    const c = CARS.find(x => x.id === id);
    const t0 = performance.now();
    const model = await loadCar(c);
    let meshes = 0, tris = 0, merged = 0;
    model.traverse(o => {
      if (!o.isMesh) return;
      meshes++;
      if (o.userData.pmdMergedBody) merged++;
      const g = o.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
    const parts = [];
    model.traverse(o => { if (o.isMesh) parts.push([o.name || '', o.material?.name || '', o.visible,
      Math.round((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3),
      o.userData.pmdMergedBody ? 'merged' : '',
      (() => { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox;
        return [b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].map(v=>+v.toFixed(2)); })(),
      [...o.geometry.attributes.position.array.slice(0,9)].map(v=>+v.toFixed(3))]); });
    return { id, ms: Math.round(performance.now() - t0), meshes, merged, tris: Math.round(tris), parts };
  },
};
