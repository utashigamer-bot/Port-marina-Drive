import * as THREE from 'three';
import { createWorld } from './world/createWorld.js';
import { buildCityLayer } from './cityLayer.js';
import { MODELS, loadCar } from './cars.js';
import { physicsStep, gearForSpeed } from './physics.js';

const $ = id => document.getElementById(id);
const loadBar = $('loadBar'), loadText = $('loadText');
function progress(p, text) { loadBar.style.width = Math.round(p*100)+'%'; if (text) loadText.textContent = text; }

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth/innerHeight, 0.3, 6500);

progress(0.15, 'Construction de la map : relief, côte, routes, villes…');
const world = createWorld({ scene, terrainSegments: 224 });
scene.add(world.group);

progress(0.45, 'Densification des villes…');
const avoid = [
  ...world.landmarks.vehicleAnchorPoints,
  ...world.landmarks.visitableHouses.map(h => h.housePos),
  ...world.landmarks.buildingsCatalog,
  ...world.landmarks.signsCatalog,
];
const city = buildCityLayer({ getGroundHeight: world.getGroundHeight, avoid });
scene.add(city.group);
console.log('[Port Marina Drive] couche ville', city.counts);

// Colliders Gemini -> format physique ancien jeu (boîtes min/max, cercles, segments)
function convertColliders() {
  const out = [...city.colliders];
  const c = world.colliders;
  for (const b of (c.boxes || [])) {
    const ext = Math.max(b.width||8, b.depth||8) * 0.62;
    out.push({ minX:b.x-ext, maxX:b.x+ext, minZ:b.z-ext, maxZ:b.z+ext,
      y:(b.y||0)-((b.height||8)/2), h:b.height||8 });
  }
  for (const cy of (c.cylinders || []))
    out.push({ circle:true, x:cy.x, z:cy.z, r:cy.radius||cy.r||0.5, y:cy.y, h:cy.height||6 });
  for (const s of (c.segments || []))
    out.push({ seg:true, x1:s.ax, z1:s.az, x2:s.bx, z2:s.bz, r:(s.thickness||0.2)/2 });
  return out;
}
const colliders = convertColliders();
console.log('[Port Marina Drive] colliders', colliders.length,
  'sorties', world.landmarks.highwayExits.length,
  'maisons visitables', world.landmarks.visitableHouses.length);

// Spawn : avenue de Port Marina
const spawn = { x: -116, z: 590, yaw: 1.107 }; // sur le boulevard de Port Marina (route Gemini), cap nord
let currentModel = MODELS[3]; // M4 Competition, comme l'ancien jeu
let carEntry = null, carGroup = null;
let mode = 'loading'; // loading | select | drive
let selectAngle = 0;

const state = { x: spawn.x, z: spawn.z, heading: spawn.yaw, vx:0, vz:0, vf:0, vr:0,
  steer:0, steerInput:0, gasSmooth:0, brakeSmooth:0, drift:0, wheelAngle:0,
  boost:1, yawRate:0, axSmooth:0, aySmooth:0, brakeHold:0, manualGear:1,
  manualRpm:0.11, clutchEngage:1, lugTimer:0, stalled:false, clutchTime:0, biteTime:0 };
function driveParams(model) {
  const suv = ['suv','suvcoupe','xm','evsuv'].includes(model.body);
  const ev = model.body === 'ev' || model.body === 'evsuv';
  return {
    accel: (31/(parseFloat(String(model.accel).replace(',','.'))||3.8))*(ev?1.03:1)*(suv?0.97:1),
    vmax: (parseInt(model.vmax)||250)/3.6,
    brakeDecel: suv?14.2:15.8, latAccel: suv?19:22, yawScale: suv?0.92:1,
    wheelbase: model.L*0.6, wheelRadius: 0.36,
    carLength: model.L, carWidth: model.W, gearCount: 8,
    mapLimit: 1180, mapLimitSouth: 1180,
    surfacePlan: { getGroundHeight: world.getGroundHeight },
    electric: ev,
  };
}
let params = driveParams(currentModel);

async function selectCar(model) {
  currentModel = model; params = driveParams(model);
  document.querySelectorAll('#carList button').forEach(b =>
    b.classList.toggle('active', b.dataset.id === model.id));
  $('carName').textContent = model.name;
  $('carSub').textContent = `${model.sub} · ${model.power} · 0-100 ${model.accel} · ${model.engine} — chargement du modèle…`;
  const entry = await loadCar(model);
  if (currentModel !== model) return;
  if (carGroup) scene.remove(carGroup);
  carEntry = entry; carGroup = entry.group;
  scene.add(carGroup);
  placeCar(0);
  $('carSub').textContent = `${model.sub} · ${model.power} · 0-100 ${model.accel} · ${model.engine}` +
    (entry.real ? ` · modèle 3D : ${entry.label} (${entry.credit})` : ' · modèle stylisé provisoire (GLB injoignable)');
  console.log('[Port Marina Drive] voiture', model.id, entry.real ? 'GLB réel' : 'fallback', entry.error || '');
}
function placeCar() {
  if (!carGroup) return;
  const gy = world.getGroundHeight(state.x, state.z);
  const y = (state.bodyY !== undefined && Number.isFinite(state.bodyY)) ? state.bodyY : gy;
  carGroup.position.set(state.x, y + 0.02, state.z);
  carGroup.rotation.order = 'YXZ';
  carGroup.rotation.y = mode === 'select' ? selectAngle : state.heading;
  carGroup.rotation.z = state.tirePitch || 0;
  carGroup.rotation.x = state.tireRoll || 0;
}
function resetToSpawn() {
  state.x = spawn.x; state.z = spawn.z; state.heading = spawn.yaw; snapCamera();
  state.vx = state.vz = state.vf = state.vr = state.yawRate = 0;
  state.bodyY = world.getGroundHeight(state.x, state.z);
  placeCar();
}

// UI sélection
const list = $('carList');
for (const m of MODELS) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = m.name.replace('BMW ',''); b.dataset.id = m.id;
  b.addEventListener('click', () => selectCar(m));
  list.appendChild(b);
}
$('btnPlay').addEventListener('click', () => {
  mode = 'drive'; resetToSpawn();
  $('select').style.display = 'none'; $('hud').style.display = 'block';
  $('hudCar').textContent = currentModel.name;
});
addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'Escape' && mode === 'drive') {
    mode = 'select'; $('hud').style.display = 'none'; $('select').style.display = 'flex'; resetToSpawn();
  }
  if (e.code === 'KeyH' && mode === 'drive') camMode = (camMode + 1) % 3;
  if (e.code === 'KeyT' && mode === 'drive') resetToSpawn();
  if (['Space','ArrowUp','ArrowDown'].includes(e.code)) e.preventDefault();
});
const keys = new Set();
addEventListener('keyup', e => keys.delete(e.code));
let camMode = 0; let freezeCam = false;
function snapCamera() {
  const fx = Math.cos(state.heading), fz = -Math.sin(state.heading);
  const gy = world.getGroundHeight(state.x, state.z);
  camPos.set(state.x - fx*10.5, gy + 3.6, state.z - fz*10.5);
  camLook.set(state.x + fx*5, gy + 1.1, state.z + fz*5);
}
const camPos = new THREE.Vector3(spawn.x-10, 6, spawn.z+10);
const camLook = new THREE.Vector3(spawn.x, 1, spawn.z);

function nearestPlace() {
  let best = 'Port Marina Drive', bd = 1e9;
  for (const [name, c] of Object.entries(world.landmarks.towns)) {
    const d = Math.hypot(state.x-c.x, state.z-c.z);
    if (d < bd) { bd = d; best = name; }
  }
  return bd < 420 ? best : 'Entre ' + best + ' et la côte';
}

progress(0.65, 'Chargement de la voiture…');
await selectCar(currentModel);
progress(1, 'Prêt !');
mode = 'select';
setTimeout(() => { $('loading').style.display = 'none'; $('select').style.display = 'flex'; }, 350);

// Hook de test déterministe (vérification headless, hors jeu normal)
window.__PMD__ = { world, city, state, renderer, scene, camera, get mode(){return mode;},
  play(){ $('btnPlay').click(); },
  select(id){ const m = MODELS.find(x=>x.id===id); if (m) return selectCar(m); },
  get carReal(){ return carEntry && carEntry.real; },
  setCam(x,y,z,lx,ly,lz){ freezeCam = true; camera.position.set(x,y,z); camera.lookAt(lx,ly,lz); camPos.set(x,y,z); camLook.set(lx,ly,lz); },
  teleport(x,z,heading){ state.x=x; state.z=z; if(heading!==undefined)state.heading=heading;
    state.vx=state.vz=state.vf=state.vr=0; state.bodyY=world.getGroundHeight(x,z); placeCar(); snapCamera(); } };

let last = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (mode === 'select') {
    selectAngle += dt * 0.55; // effet voiture qui tourne
    placeCar();
    const gy = world.getGroundHeight(state.x, state.z);
    camera.position.set(state.x - 7.5, gy + 2.6, state.z + 7.5);
    camera.lookAt(state.x, gy + 0.8, state.z);
  } else if (mode === 'drive' && freezeCam) {
    // caméra figée pour capture de vérification
  } else if (mode === 'drive') {
    const input = {
      gas: (keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0,   // Z sur AZERTY = KeyW
      brake: (keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0,
      steer: ((keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0)   // Q sur AZERTY = KeyA, gauche = +
           - ((keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0),
      hand: keys.has('Space'), boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      engineOn: true, manual: false,
    };
    const phys = physicsStep(state, input, dt, params, colliders);
    placeCar();
    const fx = Math.cos(state.heading), fz = -Math.sin(state.heading);
    const gy = world.getGroundHeight(state.x, state.z);
    const dist = camMode === 0 ? 10.5 : camMode === 1 ? 6.5 : 17;
    const height = camMode === 0 ? 3.6 : camMode === 1 ? 2.2 : 7;
    const target = new THREE.Vector3(state.x - fx*dist, gy + height, state.z - fz*dist);
    camPos.lerp(target, 1 - Math.exp(-dt * 4.5));
    camera.position.copy(camPos);
    camLook.lerp(new THREE.Vector3(state.x + fx*5, gy + 1.1, state.z + fz*5), 1 - Math.exp(-dt*7));
    camera.lookAt(camLook);
    $('speedVal').textContent = Math.round(Math.abs(phys.vf) * 3.6);
    $('gear').textContent = gearForSpeed(phys.vf, params.vmax, params.electric, null).gear;
    $('hudPlace').textContent = nearestPlace();
  }
  if (world.sunLight) {
    world.sunLight.target.position.set(state.x, 0, state.z);
    world.sunLight.position.set(state.x + 320, 300, state.z + 210);
    world.sunLight.target.updateMatrixWorld();
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
console.log('[Port Marina Drive] prêt v2026.12.30-local1');
