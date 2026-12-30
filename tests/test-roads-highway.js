import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildTerrainAndWater, WORLD_SIZE } from '../world/terrainAndWater.js';
import { buildSkyAndLighting } from '../world/skyAndLighting.js';
import { buildRoadsAndHighway } from '../world/roadsAndHighway.js';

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

function focusPoint(x, y, z, dx, dy, dz) {
  controls.target.set(x, y + 1.5, z);
  camera.position.set(x + dx, y + dy, z + dz);
  controls.update();
}

function goExit(index) {
  const ex = roadNetwork.exits[index];
  if (!ex) return;
  focusPoint(ex.x, ex.y, ex.z, -55, 28, 55);
}

function goHighway() {
  const mid = roadNetwork.highwaySpine[Math.floor(roadNetwork.highwaySpine.length * 0.5)];
  focusPoint(mid.x, mid.y, mid.z, -48, 22, 52);
}

function goOverview() {
  controls.target.set(60, 12, -80);
  camera.position.set(60, 1100, 1380);
  controls.update();
}

goExit(0);

document.getElementById('btnExit1').addEventListener('click', () => goExit(0));
document.getElementById('btnExit2').addEventListener('click', () => goExit(1));
document.getElementById('btnExit3').addEventListener('click', () => goExit(2));
document.getElementById('btnHighway').addEventListener('click', goHighway);
document.getElementById('btnOverview').addEventListener('click', goOverview);

console.assert(roadNetwork.exits.length === 3, 'Il doit y avoir exactement 3 sorties d’autoroute.');
console.log(
  `[OK] Routes & Autoroute construites | Sorties: ${roadNetwork.exits.length} | Passages piétons: ${roadNetwork.crosswalks.length}`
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
