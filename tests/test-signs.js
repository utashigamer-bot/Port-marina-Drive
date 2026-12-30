import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildTerrainAndWater, WORLD_SIZE } from '../world/terrainAndWater.js';
import { buildSkyAndLighting } from '../world/skyAndLighting.js';
import { buildRoadsAndHighway } from '../world/roadsAndHighway.js';
import { buildSigns } from '../world/signs.js';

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

const { group: signsGroup, signsCatalog } = buildSigns({ getGroundHeight, roadNetwork });
scene.add(signsGroup);

function focusAt(x, z, targetYOffset, camDx, camDy, camDz) {
  const gy = getGroundHeight(x, z);
  controls.target.set(x, gy + targetYOffset, z);
  camera.position.set(x + camDx, gy + camDy, z + camDz);
  controls.update();
}

function goGantry() {
  const g = signsCatalog.find((s) => s.type === 'highway_gantry') || { x: 150, z: 180 };
  focusAt(g.x, g.z, 4.2, -10, 6.5, 16);
}

function goGateMarina() {
  focusAt(-135, 675, 2.2, 6, 4.0, 9);
}

function goJunction() {
  focusAt(-102, 552, 2.3, 8, 4.5, 10);
}

function goStopSpeed() {
  focusAt(-115, 545, 2.0, 6, 3.5, 8);
}

goGantry();

document.getElementById('btnGantry').addEventListener('click', goGantry);
document.getElementById('btnGateMarina').addEventListener('click', goGateMarina);
document.getElementById('btnJunction').addEventListener('click', goJunction);
document.getElementById('btnStopSpeed').addEventListener('click', goStopSpeed);

console.assert(signsCatalog.length >= 9, 'Le catalogue de panneaux doit contenir villes, carrefours et portiques.');
console.log(`[OK] Panneaux construits : ${signsCatalog.length} repères principaux.`);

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
