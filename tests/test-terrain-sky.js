import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildTerrainAndWater, getCoastlineX, WORLD_SIZE } from '../world/terrainAndWater.js';
import { buildSkyAndLighting } from '../world/skyAndLighting.js';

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

function focusCoastAt(z, camOffsetX, camOffsetY, camOffsetZ, targetOffsetY = 2) {
  const cx = getCoastlineX(z);
  const gy = getGroundHeight(cx + 15, z);
  controls.target.set(cx + 8, Math.max(0, gy) + targetOffsetY, z);
  camera.position.set(cx + camOffsetX, Math.max(4, gy) + camOffsetY, z + camOffsetZ);
  controls.update();
}

function setBeachView() {
  focusCoastAt(250, -55, 24, 55, 2);
}

function setSeawallView() {
  focusCoastAt(-40, -45, 16, 42, 1.5);
}

function setQuaysView() {
  focusCoastAt(480, -75, 24, 55, 1.5);
}

function setCliffView() {
  focusCoastAt(-520, -90, 48, 85, 8);
}

function setOverview() {
  controls.target.set(0, 12, 0);
  camera.position.set(0, 1150, 1450);
  controls.update();
}

setBeachView();

document.getElementById('btnBeach').addEventListener('click', setBeachView);
document.getElementById('btnSeawall').addEventListener('click', setSeawallView);
document.getElementById('btnQuays').addEventListener('click', setQuaysView);
document.getElementById('btnCliff').addEventListener('click', setCliffView);
document.getElementById('btnOverview').addEventListener('click', setOverview);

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
