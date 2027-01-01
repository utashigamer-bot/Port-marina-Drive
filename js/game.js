// PORT MARINA DRIVE — exploration libre sur routes OpenStreetMap.
// La conduite reste déléguée à physics.js et les modèles à cars.js : ces fichiers
// sont volontairement conservés sans modification dans cette livraison.
import * as THREE from 'three';
import { MODELS, REAL, loadCar } from './cars.js';
import { physicsStep, gearForSpeed } from './physics.js';
import { Geo, World, CHUNK } from './world.js?v=20270101-v030';
import { createSkyLighting } from './sky.js?v=20270101-v030';

const $ = id => document.getElementById(id);
const LAVAUR = { lat: 43.70046, lon: 1.81916, label: 'Lavaur (Tarn) — Allées Jean Jaurès' };
let selected = { ...LAVAUR };
let currentModel = MODELS.find(model => model.id === 'm4c') || MODELS[0];
let mode = 'map'; // map | loading | drive | paused
let world = null, geo = null, carGroup = null, carEntry = null;
let spawnPoint = null, camMode = 0, freezeCam = false, testInput = null;
let lastChunkCheck = 0, lastHud = 0, elapsedSeconds = 0;
const touch = { left: false, right: false, gas: false, brake: false, hand: false, boost: false };
let currentHour = 14;

// ---------- Rendu et ciel ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = null;
scene.fog = new THREE.Fog(0x9bbdd5, 800, 3600);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 14000);
const sky = createSkyLighting(scene, renderer, { elevation: 38, azimuth: 125, clouds: 0.34, shadowSize: 1024, shadowSpan: 190, radius: 8000 });

function applyTimeOfDay(hour, updateEnvironment = true) {
  currentHour = Math.max(0, Math.min(23.5, Number(hour)));
  const phase = ((currentHour - 6) / 12) * Math.PI;
  const elevation = Math.sin(phase) * 62;
  const azimuth = 92 + (currentHour - 6) * 15;
  sky.setSun(elevation, azimuth, updateEnvironment);
  const night = THREE.MathUtils.smoothstep(-elevation, 0, 27);
  const sunset = Math.max(0, 1 - Math.abs(currentHour - 18.2) / 2.4);
  const fogDay = new THREE.Color(0x9bbdd5);
  const fogSunset = new THREE.Color(0xd09a76);
  const fogNight = new THREE.Color(0x111a2b);
  const fogColor = fogDay.clone().lerp(fogSunset, sunset * 0.72).lerp(fogNight, night * 0.9);
  scene.fog.color.copy(fogColor);
  if ($('timeLabel')) $('timeLabel').textContent = `${String(Math.floor(currentHour)).padStart(2, '0')}h${String(Math.round((currentHour % 1) * 60)).padStart(2, '0')}`;
  if ($('timeSelect')) $('timeSelect').value = String(Math.round(currentHour));
}
applyTimeOfDay(14, true);

// ---------- État véhicule : même structure que le projet d'origine ----------
const state = { x: 0, z: 0, heading: 0, vx: 0, vz: 0, vf: 0, vr: 0,
  steer: 0, steerInput: 0, gasSmooth: 0, brakeSmooth: 0, drift: 0, wheelAngle: 0,
  boost: 1, yawRate: 0, axSmooth: 0, aySmooth: 0, brakeHold: 0, manualGear: 1,
  manualRpm: 0.11, clutchEngage: 1, lugTimer: 0, stalled: false, clutchTime: 0,
  biteTime: 0, bodyY: 0 };

function driveParams(model) {
  const suv = ['suv', 'suvcoupe', 'xm', 'evsuv'].includes(model.body);
  const ev = model.body === 'ev' || model.body === 'evsuv';
  return {
    accel: (31 / (parseFloat(String(model.accel).replace(',', '.')) || 3.8)) * (ev ? 1.03 : 1) * (suv ? 0.97 : 1),
    vmax: (parseInt(model.vmax) || 250) / 3.6,
    brakeDecel: suv ? 14.2 : 15.8, latAccel: suv ? 19 : 22, yawScale: suv ? 0.92 : 1,
    wheelbase: model.L * 0.6, wheelRadius: 0.36,
    carLength: model.L, carWidth: model.W, gearCount: 8,
    mapLimit: 1e7, mapLimitSouth: 1e7,
    // physics.js reste inchangé : il interroge simplement le relief fourni par World.
    surfacePlan: { getGroundHeight: (x, z) => world?.getGroundHeight(x, z) ?? 0 },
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
function cameraTarget() {
  const fx = Math.cos(state.heading), fz = -Math.sin(state.heading);
  const dist = camMode === 0 ? 11.5 : camMode === 1 ? 6.7 : 20;
  const height = camMode === 0 ? 4.5 : camMode === 1 ? 2.6 : 9;
  return {
    position: new THREE.Vector3(state.x - fx * dist, state.bodyY + height, state.z - fz * dist),
    look: new THREE.Vector3(state.x + fx * 5, state.bodyY + 1.25, state.z + fz * 5),
  };
}
function snapCamera() {
  const target = cameraTarget();
  camPos.copy(target.position); camLook.copy(target.look);
  camera.position.copy(camPos); camera.lookAt(camLook);
}
function resetToSpawn() {
  if (!spawnPoint) return;
  const y = world?.getGroundHeight(spawnPoint.x, spawnPoint.z) ?? 0;
  Object.assign(state, { x: spawnPoint.x, z: spawnPoint.z, heading: spawnPoint.heading,
    vx: 0, vz: 0, vf: 0, vr: 0, yawRate: 0, bodyY: y, bodyVY: 0, tirePitch: 0, tireRoll: 0 });
  placeCar(); snapCamera();
}

// ---------- Carte du monde ----------
let map = null, marker = null;
function setSelected(lat, lon, label) {
  selected = { lat, lon, label: label || '' };
  if (map && window.L) {
    if (marker) marker.setLatLng([lat, lon]);
    else marker = L.marker([lat, lon]).addTo(map);
  }
  $('selInfo').textContent = `${label || 'Position sélectionnée'} · ${lat.toFixed(5)}, ${lon.toFixed(5)} · Apparition sur la route carrossable la plus proche.`;
  $('locationName').textContent = label || 'Position personnalisée';
}
function initMap() {
  if (!window.L) {
    $('map').innerHTML = '<div class="map-error">La carte n’a pas pu se charger. Vérifie la connexion Internet puis recharge la page.</div>';
    setSelected(LAVAUR.lat, LAVAUR.lon, LAVAUR.label);
    return;
  }
  map = L.map('map', { worldCopyJump: true, zoomControl: false }).setView([LAVAUR.lat, LAVAUR.lon], 14);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© OpenStreetMap contributors',
  }).addTo(map);
  map.on('click', event => setSelected(event.latlng.lat, event.latlng.lng, 'Position personnalisée'));
  setSelected(LAVAUR.lat, LAVAUR.lon, LAVAUR.label);
}

async function searchCity(query) {
  const q = query.trim();
  if (!q) return;
  $('btnSearch').disabled = true;
  $('btnSearch').textContent = 'Recherche…';
  try {
    const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q);
    const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('Recherche géographique indisponible.');
    const data = await response.json();
    if (!data.length) { $('selInfo').textContent = `Aucun lieu trouvé pour « ${q} ». Essaie avec le pays.`; return; }
    const lat = Number(data[0].lat), lon = Number(data[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('Coordonnées de recherche invalides.');
    if (map) map.setView([lat, lon], 15);
    setSelected(lat, lon, data[0].display_name.split(',').slice(0, 2).join(','));
  } catch (error) {
    $('selInfo').textContent = error.message || 'Recherche impossible (réseau). Clique directement sur la carte.';
  } finally {
    $('btnSearch').disabled = false;
    $('btnSearch').textContent = 'Rechercher';
  }
}
$('btnSearch').addEventListener('click', () => searchCity($('search').value));
$('search').addEventListener('keydown', event => { if (event.key === 'Enter') searchCity($('search').value); });
$('btnLavaur').addEventListener('click', () => {
  if (map) map.setView([LAVAUR.lat, LAVAUR.lon], 15);
  setSelected(LAVAUR.lat, LAVAUR.lon, LAVAUR.label);
});
$('btnLocate').addEventListener('click', () => {
  if (!navigator.geolocation) { $('selInfo').textContent = 'La géolocalisation n’est pas disponible dans ce navigateur.'; return; }
  $('btnLocate').disabled = true;
  navigator.geolocation.getCurrentPosition(position => {
    const { latitude, longitude } = position.coords;
    if (map) map.setView([latitude, longitude], 16);
    setSelected(latitude, longitude, 'Ma position');
    $('btnLocate').disabled = false;
  }, () => {
    $('selInfo').textContent = 'Position non accessible. Autorise la géolocalisation ou choisis un point sur la carte.';
    $('btnLocate').disabled = false;
  }, { enableHighAccuracy: false, timeout: 10000 });
});

// ---------- Garage : toutes les voitures du catalogue du projet ----------
function carAssetNote(model) {
  const info = REAL[model.id];
  if (!info) return 'Modèle de secours';
  const approximate = new Set(['m3','m8','xm','i4','ix']);
  return approximate.has(model.id) ? 'Modèle 3D approchant' : 'Modèle 3D référencé';
}
function renderCarPicker() {
  const root = $('carPick');
  root.innerHTML = '';
  for (const model of MODELS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'car-card' + (model.id === currentModel.id ? ' active' : '');
    button.dataset.id = model.id;
    const name = document.createElement('strong'); name.textContent = model.name.replace(/^BMW\s*/, '');
    const sub = document.createElement('span'); sub.textContent = model.sub;
    const power = document.createElement('small'); power.textContent = `${model.power} · ${model.accel}`;
    const note = document.createElement('em'); note.textContent = carAssetNote(model);
    button.append(name, sub, power, note);
    button.addEventListener('click', () => selectCar(model.id));
    root.appendChild(button);
  }
  updateCarInfo();
}
function selectCar(id) {
  const next = MODELS.find(model => model.id === id);
  if (!next) return;
  currentModel = next;
  params = driveParams(next);
  document.querySelectorAll('#carPick .car-card').forEach(button => button.classList.toggle('active', button.dataset.id === id));
  updateCarInfo();
}
function updateCarInfo() {
  $('carName').textContent = currentModel.name;
  $('carDescription').textContent = `${currentModel.sub} · ${currentModel.power} · 0–100 km/h : ${currentModel.accel}`;
  $('carAsset').textContent = carAssetNote(currentModel);
}
renderCarPicker();

// ---------- Chargement du monde et lancement ----------
function showLoading(text) { $('loading').style.display = 'flex'; if (text) $('loadText').textContent = text; }
function hideLoading() { $('loading').style.display = 'none'; }

async function startDrive(lat, lon, label) {
  if (mode === 'loading') return;
  mode = 'loading';
  showLoading(`Préparation de ${label || 'la zone choisie'}…\nRoutes, bâtiments et altitude du terrain en cours de chargement.`);
  $('btnDrive').disabled = true;
  try {
    if (world) { world.dispose(); world = null; }
    geo = new Geo(lat, lon);
    world = new World(scene, geo, message => { $('chunkInfo').textContent = message; });
    world.update(0, 0, 1);
    const started = Date.now();
    while (!world.chunks.has('0,0') && Date.now() - started < 55000)
      await new Promise(resolve => setTimeout(resolve, 200));
    if (!world.chunks.has('0,0'))
      throw new Error('La zone n’a pas pu être chargée. Réessaie ou choisis un point plus proche d’une route.');
    const near = world.nearestRoad(0, 0, 650);
    if (!near) throw new Error('Aucune route carrossable trouvée à proximité. Choisis un point plus près d’une ville ou d’une route.');
    spawnPoint = { x: near.x, z: near.z, heading: near.heading, road: near.seg.name || near.seg.type };
    showLoading(`Chargement de ${currentModel.name}…`);
    const entry = await loadCar(currentModel);
    if (carGroup) scene.remove(carGroup);
    carEntry = entry; carGroup = entry.group; scene.add(carGroup);
    resetToSpawn();
    world.update(state.x, state.z, 1);
    $('mapScreen').style.display = 'none';
    $('topbar').style.display = 'none';
    $('pauseScreen').style.display = 'none';
    $('hud').style.display = 'block';
    $('touchControls').classList.add('is-active');
    $('hudCar').textContent = currentModel.name;
    $('roadName').textContent = spawnPoint.road ? `ROUTE · ${spawnPoint.road}` : 'ROUTE';
    $('modelWarning').textContent = entry.real ? carAssetNote(currentModel) : 'Modele 3D de secours : le fichier GLB n’a pas pu être chargé.';
    $('modelWarning').classList.toggle('visible', !entry.real);
    hideLoading();
    mode = 'drive';
    snapCamera();
    console.info('[PMD] session démarrée', { car: currentModel.id, realModel: entry.real, spawnPoint });
  } catch (error) {
    console.error('[PMD]', error);
    hideLoading();
    mode = 'map';
    $('mapScreen').style.display = 'flex';
    $('selInfo').textContent = error.message || 'Le chargement du monde a échoué.';
  } finally {
    $('btnDrive').disabled = false;
  }
}
$('btnDrive').addEventListener('click', () => startDrive(selected.lat, selected.lon, selected.label));

function backToMap() {
  mode = 'map';
  $('pauseScreen').style.display = 'none';
  $('hud').style.display = 'none';
  $('touchControls').classList.remove('is-active');
  $('topbar').style.display = 'flex';
  $('mapScreen').style.display = 'flex';
  if (map) setTimeout(() => map.invalidateSize(), 90);
}
function pauseGame() {
  if (mode !== 'drive') return;
  mode = 'paused';
  $('pauseScreen').style.display = 'flex';
  $('touchControls').classList.remove('is-active');
}
function resumeGame() {
  if (mode !== 'paused') return;
  mode = 'drive';
  $('pauseScreen').style.display = 'none';
  $('touchControls').classList.add('is-active');
  snapCamera();
}
$('btnPause').addEventListener('click', pauseGame);
$('btnResume').addEventListener('click', resumeGame);
$('btnReturnMap').addEventListener('click', backToMap);
$('btnReset').addEventListener('click', () => { resetToSpawn(); resumeGame(); });
$('btnCamera').addEventListener('click', () => { camMode = (camMode + 1) % 3; snapCamera(); });
$('timeSelect').addEventListener('change', event => applyTimeOfDay(Number(event.target.value), true));
document.querySelectorAll('[data-time]').forEach(button => button.addEventListener('click', () => applyTimeOfDay(Number(button.dataset.time), true)));

// ---------- Clavier AZERTY/QWERTY et commandes tactiles ----------
const keys = new Set();
addEventListener('keydown', event => {
  if (mode === 'drive' || mode === 'paused') {
    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      if (mode === 'paused') resumeGame(); else pauseGame();
      return;
    }
    if (mode === 'drive' && (event.code === 'KeyM')) { backToMap(); return; }
    if (mode === 'drive' && event.code === 'KeyH') { camMode = (camMode + 1) % 3; }
    if (mode === 'drive' && event.code === 'KeyT') resetToSpawn();
    if (mode === 'drive' && ['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
  }
  if (mode === 'drive') keys.add(event.code);
});
addEventListener('keyup', event => keys.delete(event.code));
addEventListener('blur', () => { keys.clear(); for (const key of Object.keys(touch)) touch[key] = false; });

for (const button of document.querySelectorAll('[data-control]')) {
  const control = button.dataset.control;
  const set = value => { if (control in touch) touch[control] = value; };
  button.addEventListener('pointerdown', event => { event.preventDefault(); button.setPointerCapture?.(event.pointerId); set(true); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, event => { event.preventDefault?.(); set(false); });
  button.addEventListener('contextmenu', event => event.preventDefault());
}

function collectInput() {
  if (testInput) return testInput;
  const gas = touch.gas || ['KeyZ', 'KeyW', 'ArrowUp'].some(key => keys.has(key));
  const brake = touch.brake || ['KeyS', 'ArrowDown'].some(key => keys.has(key));
  const left = touch.left || ['KeyQ', 'KeyA', 'ArrowLeft'].some(key => keys.has(key));
  const right = touch.right || ['KeyD', 'ArrowRight'].some(key => keys.has(key));
  return {
    gas: gas ? 1 : 0,
    brake: brake ? 1 : 0,
    steer: (left ? 1 : 0) - (right ? 1 : 0),
    hand: touch.hand || keys.has('Space'),
    boost: touch.boost || keys.has('ShiftLeft') || keys.has('ShiftRight'),
    engineOn: true, manual: false,
  };
}

// ---------- Boucle de jeu ----------
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - (animate.last || now)) / 1000);
  animate.last = now;
  elapsedSeconds += dt;
  sky.update(elapsedSeconds);

  if (mode === 'drive' && world) {
    const input = collectInput();
    const phys = physicsStep(state, input, dt, params, world.colliders);
    placeCar();
    if (!freezeCam) {
      const target = cameraTarget();
      camPos.lerp(target.position, 1 - Math.exp(-dt * 4.5));
      camLook.lerp(target.look, 1 - Math.exp(-dt * 7));
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }
    sky.focus(camera.position.x, camera.position.y, camera.position.z);

    if (now - lastChunkCheck > 450) {
      lastChunkCheck = now;
      world.update(state.x, state.z, 1);
    }
    if (now - lastHud > 100) {
      lastHud = now;
      $('speedVal').textContent = Math.round(Math.abs(phys.vf) * 3.6);
      $('gear').textContent = gearForSpeed(phys.vf, params.vmax, params.electric, null).gear;
      const gps = geo.toGPS(state.x, state.z);
      $('gps').textContent = `${gps.lat.toFixed(5)} · ${gps.lon.toFixed(5)}`;
      $('hudCar').textContent = currentModel.name;
      const near = world.nearestRoad(state.x, state.z, 60);
      if (near && near.seg.name) $('roadName').textContent = `ROUTE · ${near.seg.name}`;
      const stats = world.stats;
      $('chunkInfo').textContent = `${stats.chunks} secteurs · ${stats.buildings} bâtiments · ${stats.roads} routes${world.loading.size ? ' · chargement' : ''}`;
      $('altitudeVal').textContent = `${Math.round((world.getGroundHeight(state.x, state.z) || 0) + (world.baseElevation || 0))} m`;
    }
  } else if (mode === 'map') {
    sky.focus(camera.position.x, camera.position.y, camera.position.z);
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
  if (map) map.invalidateSize();
});

initMap();
console.log('[PMD] Port Marina Drive prêt — altitude Copernicus GLO-90 via Open-Meteo, données © OpenStreetMap contributors');

// Pont de test utilisé pour les contrôles automatisés et l’inspection.
window.__OWD__ = {
  get mode() { return mode; }, state, renderer, scene, camera,
  get world() { return world; }, get geo() { return geo; },
  get carReal() { return !!(carEntry && carEntry.real); },
  get currentCar() { return currentModel.id; },
  drive: (lat, lon, label) => startDrive(lat, lon, label),
  setInput: value => { testInput = value; },
  driveSim(seconds, steer = 0) {
    if (!world) throw new Error('Le monde doit être chargé avant driveSim().');
    const x0 = state.x, z0 = state.z;
    const input = { gas: 1, brake: 0, steer, hand: false, boost: false, engineOn: true, manual: false };
    for (let t = 0; t < seconds; t += 1 / 60) physicsStep(state, input, 1 / 60, params, world.colliders);
    placeCar(); snapCamera();
    return { dist: Math.round(Math.hypot(state.x - x0, state.z - z0)), speedKmh: Math.round(Math.abs(state.vf) * 3.6), pos: { x: Math.round(state.x), z: Math.round(state.z) } };
  },
  setCam(x, y, z, lx, ly, lz) { freezeCam = true; camera.position.set(x, y, z); camera.lookAt(lx, ly, lz); },
  unfreezeCam() { freezeCam = false; snapCamera(); },
  stats() {
    const info = renderer.info;
    return { mode, car: currentModel.id, carReal: this.carReal, spawn: spawnPoint,
      chunks: world ? world.chunks.size : 0, buildings: world ? world.stats.buildings : 0,
      roads: world ? world.stats.roads : 0, terrainTiles: world ? world.stats.terrainTiles : 0,
      terrainSource: 'Open-Meteo / Copernicus DEM GLO-90',
      drawCalls: info.render.calls, triangles: info.render.triangles,
      speedKmh: Math.round(Math.abs(state.vf) * 3.6), pos: { x: Math.round(state.x), z: Math.round(state.z) },
      gps: geo ? geo.toGPS(state.x, state.z) : null };
  },
};
