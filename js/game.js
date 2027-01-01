// Open World Driving — OpenStreetMap 3D, prototype Phase 3+4 (style DriveForever)
// Carte du monde -> clic / recherche -> spawn sur la route réelle la plus proche
// -> génération 3D par chunks autour de la voiture. Voitures + physique reprises
// de BMW Drive 3D / Port Marina Drive (projets de Léo-Paul), originaux intacts.
import * as THREE from 'three';
import { MODELS, loadCar } from './cars.js';
import { physicsStep, gearForSpeed } from './physics.js';
import { Geo, World, CHUNK } from './world.js?v=20270101-batiments';

const $ = id => document.getElementById(id);
const LAVAUR = { lat: 43.70046, lon: 1.81916, label: 'Lavaur (Tarn) — Allées Jean Jaurès' };
let selected = { ...LAVAUR };
let currentModel = MODELS.find(m => m.id === 'm4c');
let mode = 'map'; // map | loading | drive
let world = null, geo = null, carGroup = null, carEntry = null;
let spawnPoint = null, camMode = 0, freezeCam = false, testInput = null;

// ---------- Scène ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd3f2);
scene.fog = new THREE.Fog(0xa8d4f0, 700, 2600);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 6000);

scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x9ab87e, 1.9));
const sun = new THREE.DirectionalLight(0xfff3dd, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -80; sun.shadow.camera.right = 80;
sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
sun.shadow.camera.far = 700;
scene.add(sun, sun.target);

// ---------- État voiture (même format que BMW Drive / Port Marina) ----------
const state = { x: 0, z: 0, heading: 0, vx: 0, vz: 0, vf: 0, vr: 0,
  steer: 0, steerInput: 0, gasSmooth: 0, brakeSmooth: 0, drift: 0, wheelAngle: 0,
  boost: 1, yawRate: 0, axSmooth: 0, aySmooth: 0, brakeHold: 0, manualGear: 1,
  manualRpm: 0.11, clutchEngage: 1, lugTimer: 0, stalled: false, clutchTime: 0, biteTime: 0, bodyY: 0 };
function driveParams(model) {
  const suv = ['suv','suvcoupe','xm','evsuv'].includes(model.body);
  const ev = model.body === 'ev' || model.body === 'evsuv';
  return {
    accel: (31 / (parseFloat(String(model.accel).replace(',', '.')) || 3.8)) * (ev ? 1.03 : 1) * (suv ? 0.97 : 1),
    vmax: (parseInt(model.vmax) || 250) / 3.6,
    brakeDecel: suv ? 14.2 : 15.8, latAccel: suv ? 19 : 22, yawScale: suv ? 0.92 : 1,
    wheelbase: model.L * 0.6, wheelRadius: 0.36,
    carLength: model.L, carWidth: model.W, gearCount: 8,
    mapLimit: 1e7, mapLimitSouth: 1e7, // monde ouvert : pas de limite de map
    surfacePlan: { getGroundHeight: () => 0 }, // terrain plat (prototype)
    electric: ev,
  };
}
let params = driveParams(currentModel);

function placeCar() {
  if (!carGroup) return;
  carGroup.position.set(state.x, (state.bodyY || 0) + 0.02, state.z);
  carGroup.rotation.order = 'YXZ';
  carGroup.rotation.y = state.heading;
  carGroup.rotation.z = state.tirePitch || 0;
  carGroup.rotation.x = state.tireRoll || 0;
}
const camPos = new THREE.Vector3(-12, 5, 12), camLook = new THREE.Vector3();
function snapCamera() {
  const fx = Math.cos(state.heading), fz = -Math.sin(state.heading);
  camPos.set(state.x - fx * 10.5, 3.6, state.z - fz * 10.5);
  camLook.set(state.x + fx * 5, 1.1, state.z + fz * 5);
  camera.position.copy(camPos); camera.lookAt(camLook);
}
function resetToSpawn() {
  if (!spawnPoint) return;
  Object.assign(state, { x: spawnPoint.x, z: spawnPoint.z, heading: spawnPoint.heading,
    vx: 0, vz: 0, vf: 0, vr: 0, yawRate: 0, bodyY: 0 });
  placeCar(); snapCamera();
}

// ---------- Carte du monde (Leaflet) ----------
let map = null, marker = null;
function setSelected(lat, lon, label) {
  selected = { lat, lon, label: label || '' };
  if (map && window.L) {
    if (marker) marker.setLatLng([lat, lon]);
    else marker = L.marker([lat, lon]).addTo(map);
  }
  $('selInfo').textContent = `📍 ${label ? label + ' — ' : ''}${lat.toFixed(5)}, ${lon.toFixed(5)} · Clique « Conduire ici », la voiture apparaîtra sur la route réelle la plus proche.`;
}
function initMap() {
  if (!window.L) {
    $('map').innerHTML = '<div style="padding:30px;color:#cfe0f5">La carte n\'a pas pu se charger (réseau). Le bouton Lavaur et la recherche restent utilisables.</div>';
    setSelected(LAVAUR.lat, LAVAUR.lon, LAVAUR.label);
    return;
  }
  map = L.map('map', { worldCopyJump: true }).setView([LAVAUR.lat, LAVAUR.lon], 13);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© OpenStreetMap contributors',
  }).addTo(map);
  map.on('click', e => setSelected(e.latlng.lat, e.latlng.lng, ''));
  setSelected(LAVAUR.lat, LAVAUR.lon, LAVAUR.label);
}
async function searchCity(q) {
  if (!q.trim()) return;
  $('btnSearch').disabled = true; $('btnSearch').textContent = '…';
  try {
    const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q);
    const r = await fetch(url, { headers: { 'Accept': 'application/json' } });
    const data = await r.json();
    if (!data.length) { $('selInfo').textContent = '❌ Aucun lieu trouvé pour « ' + q + ' ». Essaie avec le pays, ex : « Lavaur, France ».'; return; }
    const lat = parseFloat(data[0].lat), lon = parseFloat(data[0].lon);
    if (map) map.setView([lat, lon], 14);
    setSelected(lat, lon, data[0].display_name.split(',').slice(0, 2).join(','));
  } catch {
    $('selInfo').textContent = '❌ Recherche impossible (réseau). Clique directement sur la carte.';
  } finally {
    $('btnSearch').disabled = false; $('btnSearch').textContent = 'Chercher';
  }
}
$('btnSearch').addEventListener('click', () => searchCity($('search').value));
$('search').addEventListener('keydown', e => { if (e.key === 'Enter') searchCity($('search').value); });
$('btnLavaur').addEventListener('click', () => {
  if (map) map.setView([LAVAUR.lat, LAVAUR.lon], 14);
  setSelected(LAVAUR.lat, LAVAUR.lon, LAVAUR.label);
});

// Choix de la voiture (modèles locaux inclus ; les autres passeraient par CDN)
const LOCAL_CARS = ['m4c', 'm3', 'x5m'];
for (const id of LOCAL_CARS) {
  const m = MODELS.find(x => x.id === id);
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = m.name.replace('BMW ', ''); b.dataset.id = id;
  if (id === currentModel.id) b.classList.add('active');
  b.addEventListener('click', () => {
    currentModel = m; params = driveParams(m);
    document.querySelectorAll('#carPick button').forEach(x => x.classList.toggle('active', x.dataset.id === id));
  });
  $('carPick').appendChild(b);
}

// ---------- Lancement de la conduite ----------
function showLoading(text) { $('loading').style.display = 'flex'; if (text) $('loadText').textContent = text; }
function hideLoading() { $('loading').style.display = 'none'; }

async function startDrive(lat, lon, label) {
  mode = 'loading';
  showLoading('Chargement du monde réel autour de ' + (label || 'ton point') + '…\nRoutes et bâtiments OpenStreetMap en cours de génération.');
  try {
    if (world) { world.dispose(); world = null; }
    geo = new Geo(lat, lon);
    world = new World(scene, geo, msg => { $('chunkInfo').textContent = msg; });
    // Charge le chunk central d'abord (spawn), les voisins suivent en arrière-plan
    world.update(0, 0, 1);
    const t0 = Date.now();
    while (!world.chunks.has('0,0') && Date.now() - t0 < 45000)
      await new Promise(r => setTimeout(r, 200));
    if (!world.chunks.has('0,0'))
      throw new Error('La zone n\'a pas pu être chargée (Overpass injoignable ?). Réessaie, ou choisis un point plus proche d\'une ville.');
    const near = world.nearestRoad(0, 0, 600);
    if (!near)
      throw new Error('Aucune route carrossable trouvée près de ce point. Clique plus près d\'une route ou d\'une ville.');
    spawnPoint = { x: near.x, z: near.z, heading: near.heading, road: near.seg.name || near.seg.type };
    console.log('[OWD] spawn', spawnPoint, 'distance au clic', Math.round(near.d), 'm');
    showLoading('Chargement de la ' + currentModel.name + '…');
    const entry = await loadCar(currentModel);
    if (carGroup) scene.remove(carGroup);
    carEntry = entry; carGroup = entry.group; scene.add(carGroup);
    console.log('[OWD] voiture', currentModel.id, entry.real ? 'GLB réel' : 'fallback', entry.error || '');
    resetToSpawn();
    world.update(state.x, state.z, 1);
    $('mapScreen').style.display = 'none';
    $('hud').style.display = 'block';
    hideLoading();
    mode = 'drive';
    $('roadName').textContent = spawnPoint.road ? '🛣️ ' + spawnPoint.road : 'Route';
  } catch (err) {
    console.error('[OWD]', err);
    hideLoading();
    mode = 'map';
    $('mapScreen').style.display = 'flex';
    $('selInfo').textContent = '❌ ' + err.message;
  }
}
$('btnDrive').addEventListener('click', () => startDrive(selected.lat, selected.lon, selected.label));

function backToMap() {
  mode = 'map';
  $('hud').style.display = 'none';
  $('mapScreen').style.display = 'flex';
  if (map) setTimeout(() => map.invalidateSize(), 60);
}

// ---------- Contrôles ----------
const keys = new Set();
addEventListener('keydown', e => {
  if (mode !== 'drive') return;
  keys.add(e.code);
  if (e.code === 'Escape' || e.code === 'KeyM') backToMap();
  if (e.code === 'KeyH') camMode = (camMode + 1) % 3;
  if (e.code === 'KeyT') resetToSpawn();
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));

let lastChunkCheck = 0, lastHud = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - (animate.last || now)) / 1000); animate.last = now;
  if (mode === 'drive' && world) {
    const input = testInput || {
      gas: (keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0,      // Z sur AZERTY
      brake: (keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0,
      steer: ((keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0)  // Q sur AZERTY
           - ((keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0),
      hand: keys.has('Space'), boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      engineOn: true, manual: false,
    };
    const phys = physicsStep(state, input, dt, params, world.colliders);
    placeCar();
    if (!freezeCam) {
      const fx = Math.cos(state.heading), fz = -Math.sin(state.heading);
      const dist = camMode === 0 ? 10.5 : camMode === 1 ? 6.5 : 18;
      const height = camMode === 0 ? 3.6 : camMode === 1 ? 2.2 : 8;
      camPos.lerp(new THREE.Vector3(state.x - fx * dist, height, state.z - fz * dist), 1 - Math.exp(-dt * 4.5));
      camera.position.copy(camPos);
      camLook.lerp(new THREE.Vector3(state.x + fx * 5, 1.1, state.z + fz * 5), 1 - Math.exp(-dt * 7));
      camera.lookAt(camLook);
    }
    sun.position.set(state.x + 260, 320, state.z + 180);
    sun.target.position.set(state.x, 0, state.z);
    // Streaming des chunks (vérifié 2x/seconde)
    if (now - lastChunkCheck > 500) {
      lastChunkCheck = now;
      world.update(state.x, state.z, 1);
    }
    if (now - lastHud > 120) {
      lastHud = now;
      $('speedVal').textContent = Math.round(Math.abs(phys.vf) * 3.6);
      $('gear').textContent = gearForSpeed(phys.vf, params.vmax, params.electric, null).gear;
      const gps = geo.toGPS(state.x, state.z);
      $('gps').textContent = `GPS ${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)} · ${currentModel.name}`;
      const near = world.nearestRoad(state.x, state.z, 60);
      if (near && near.seg.name) $('roadName').textContent = '🛣️ ' + near.seg.name;
      const s = world.stats;
      $('chunkInfo').textContent = `Zones : ${s.chunks} · bâtiments ${s.buildings}` + (world.loading.size ? ` · génération…` : '');
    }
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

initMap();
console.log('[OWD] prêt — prototype Phase 3+4, données © OpenStreetMap contributors');

// Hook de vérification headless (hors jeu normal)
window.__OWD__ = {
  get mode() { return mode; }, state, renderer, scene, camera,
  get world() { return world; }, get geo() { return geo; },
  get carReal() { return !!(carEntry && carEntry.real); },
  drive: (lat, lon, label) => startDrive(lat, lon, label),
  setInput: v => { testInput = v; },
  // Simulation physique directe (vérification sans dépendre des FPS du rendu)
  driveSim(seconds, steer = 0) {
    const x0 = state.x, z0 = state.z;
    const input = { gas: 1, brake: 0, steer, hand: false, boost: false, engineOn: true, manual: false };
    for (let t = 0; t < seconds; t += 1 / 60) physicsStep(state, input, 1 / 60, params, world.colliders);
    placeCar(); snapCamera();
    return { dist: Math.round(Math.hypot(state.x - x0, state.z - z0)),
      speedKmh: Math.round(Math.abs(state.vf) * 3.6), pos: { x: Math.round(state.x), z: Math.round(state.z) } };
  },
  setCam(x, y, z, lx, ly, lz) { freezeCam = true; camera.position.set(x, y, z); camera.lookAt(lx, ly, lz); },
  unfreezeCam() { freezeCam = false; snapCamera(); },
  stats() {
    const info = renderer.info;
    return { mode, carReal: this.carReal, spawn: spawnPoint,
      chunks: world ? world.chunks.size : 0,
      buildings: world ? world.stats.buildings : 0,
      roads: world ? world.stats.roads : 0,
      fromCache: world ? world.stats.fromCache : 0,
      fromFallback: world ? world.stats.fromFallback : 0,
      drawCalls: info.render.calls, triangles: info.render.triangles,
      speedKmh: Math.round(Math.abs(state.vf) * 3.6),
      pos: { x: Math.round(state.x), z: Math.round(state.z) },
      gps: geo ? geo.toGPS(state.x, state.z) : null };
  },
};
