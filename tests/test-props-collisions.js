import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildTerrainAndWater, getCoastlineX, WORLD_SIZE } from '../world/terrainAndWater.js';
import { buildSkyAndLighting } from '../world/skyAndLighting.js';
import { buildRoadsAndHighway } from '../world/roadsAndHighway.js';
import { buildSigns } from '../world/signs.js';
import { buildBuildingsAndHouses } from '../world/buildingsAndHouses.js';
import { buildPropsAndVegetation } from '../world/propsAndVegetation.js';
import { buildCollisions } from '../world/collisions.js';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.5,
  6000
);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxDistance = 2600;

const { group: skyGroup, sunLight } = buildSkyAndLighting(scene);
scene.add(skyGroup);

const { group: terrainGroup, getGroundHeight } = buildTerrainAndWater({
  size: WORLD_SIZE,
  segments: 320,
});
scene.add(terrainGroup);

const { group: roadsGroup, roadNetwork } = buildRoadsAndHighway({ getGroundHeight });
scene.add(roadsGroup);

const { group: signsGroup } = buildSigns({ getGroundHeight, roadNetwork });
scene.add(signsGroup);

const { group: buildingsGroup, buildingsCatalog } = buildBuildingsAndHouses({ getGroundHeight });
scene.add(buildingsGroup);

const { group: propsGroup, propColliders } = buildPropsAndVegetation({
  getGroundHeight,
  roadNetwork,
});
scene.add(propsGroup);

const collisions = buildCollisions({
  buildingsCatalog,
  buildingsGroup,
  propColliders,
  roadNetwork,
});

// Visualisation filaire optionnelle des volumes/cylindres de collision pour vérification
const debugGroup = new THREE.Group();
debugGroup.name = 'collision_debug_helpers';
const debugMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true });

collisions.cylinders.forEach((c) => {
  const gy = getGroundHeight(c.x, c.z);
  const geo = new THREE.CylinderGeometry(c.radius, c.radius, c.height, 8);
  const m = new THREE.Mesh(geo, debugMat);
  m.position.set(c.x, gy + c.height * 0.5, c.z);
  debugGroup.add(m);
});

collisions.boxes.forEach((b) => {
  const geo = new THREE.BoxGeometry(b.width, b.height, b.depth);
  const m = new THREE.Mesh(geo, debugMat);
  m.position.set(b.x, b.y, b.z);
  m.rotation.y = b.yaw || 0;
  debugGroup.add(m);
});
scene.add(debugGroup);

function focusAt(x, y, z, dx, dy, dz) {
  controls.target.set(x, y + 1.5, z);
  camera.position.set(x + dx, y + dy, z + dz);
  controls.update();
}

function goBoats() {
  const cx = getCoastlineX(480);
  focusAt(cx - 18, 0.5, 480, -25, 16, 28);
}

function goTownProps() {
  const gy = getGroundHeight(-122, 595);
  focusAt(-122, gy, 595, 10, 6, 12);
}

function goPines() {
  const gy = getGroundHeight(545, -595);
  focusAt(545, gy, -595, -18, 12, 22);
}

goBoats();

document.getElementById('btnBoats').addEventListener('click', goBoats);
document.getElementById('btnTownProps').addEventListener('click', goTownProps);
document.getElementById('btnPines').addEventListener('click', goPines);
document.getElementById('btnToggleDebug').addEventListener('click', () => {
  debugGroup.visible = !debugGroup.visible;
});

console.log(
  `[OK] Collisions prêtes : ${collisions.boxes.length} boîtes | ${collisions.cylinders.length} cylindres | ${collisions.segments.length} segments.`
);

const readout = document.getElementById('readout');

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();

  sunLight.target.position.set(controls.target.x, 0, controls.target.z);
  sunLight.position.set(controls.target.x + 320, 260, controls.target.z + 210);
  sunLight.target.updateMatrixWorld();

  const cx = camera.position.x;
  const cz = camera.position.z;
  const gh = getGroundHeight(cx, cz);
  readout.textContent = `Caméra (${cx.toFixed(0)}, ${camera.position.y.toFixed(0)}, ${cz.toFixed(0)}) · Sol ici : ${gh.toFixed(1)} m`;

  renderer.render(scene, camera);
}
animate();
