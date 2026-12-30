import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildTerrainAndWater, WORLD_SIZE } from '../world/terrainAndWater.js';
import { buildSkyAndLighting } from '../world/skyAndLighting.js';
import { buildRoadsAndHighway } from '../world/roadsAndHighway.js';
import { buildSigns } from '../world/signs.js';
import { buildBuildingsAndHouses } from '../world/buildingsAndHouses.js';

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

function focusAt(x, y, z, dx, dy, dz) {
  controls.target.set(x, y + 2.0, z);
  camera.position.set(x + dx, y + dy, z + dz);
  controls.update();
}

function goMarina() {
  const gy = getGroundHeight(-150, 560);
  focusAt(-150, gy, 560, -28, 22, 34);
}

function goVisitableMarina() {
  const h = buildingsCatalog.find((b) => b.visitables);
  if (!h) return;
  focusAt(h.x, h.y, h.z, 0, 8.5, 11);
}

function goBellevue() {
  const gy = getGroundHeight(-145, -370);
  focusAt(-145, gy, -370, -26, 20, 32);
}

function goVal() {
  const gy = getGroundHeight(615, -460);
  focusAt(615, gy, -460, -30, 22, 34);
}

goVisitableMarina();

document.getElementById('btnMarina').addEventListener('click', goMarina);
document.getElementById('btnHouseMarina').addEventListener('click', goVisitableMarina);
document.getElementById('btnBellevue').addEventListener('click', goBellevue);
document.getElementById('btnVal').addEventListener('click', goVal);

const visitableCount = buildingsCatalog.filter((b) => b.visitables).length;
console.assert(visitableCount >= 3, 'Il doit y avoir au moins 3 maisons visitables.');
console.log(
  `[OK] Bâtiments construits : ${buildingsCatalog.length} (dont ${visitableCount} maisons visitables).`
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
