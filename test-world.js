import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorld } from './world/createWorld.js';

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

const world = createWorld({ scene, terrainSegments: 320 });
scene.add(world.group);

function focusTown(townName, dx, dy, dz) {
  const center = world.landmarks.towns[townName];
  if (!center) return;
  const gy = world.getGroundHeight(center.x, center.z);
  controls.target.set(center.x, gy + 2.5, center.z);
  camera.position.set(center.x + dx, gy + dy, center.z + dz);
  controls.update();
}

function focusVisitableHouse() {
  const house = world.landmarks.visitableHouses[0];
  if (!house) return;
  const { x, y, z } = house.entryDoorPos;
  controls.target.set(x, y + 1.5, z - 2);
  camera.position.set(x + 4, y + 5.5, z + 7);
  controls.update();
}

function focusOverview() {
  controls.target.set(0, 12, 0);
  camera.position.set(0, 1150, 1450);
  controls.update();
}

focusTown('Port Marina', -35, 24, 42);

document.getElementById('btnMarina').addEventListener('click', () => focusTown('Port Marina', -35, 24, 42));
document.getElementById('btnBellevue').addEventListener('click', () => focusTown('Bellevue-sur-Mer', -35, 24, 42));
document.getElementById('btnVal').addEventListener('click', () => focusTown('Val-des-Pins', -35, 24, 42));
document.getElementById('btnHouse').addEventListener('click', focusVisitableHouse);
document.getElementById('btnOverview').addEventListener('click', focusOverview);

console.log(
  `[OK] Monde complet prêt | Sorties: ${world.landmarks.highwayExits.length} | Maisons visitables: ${world.landmarks.visitableHouses.length} | Points véhicules Jarvis: ${world.landmarks.vehicleAnchorPoints.length}`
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

  if (world.sunLight) {
    world.sunLight.target.position.set(controls.target.x, 0, controls.target.z);
    world.sunLight.position.set(controls.target.x + 320, 260, controls.target.z + 210);
    world.sunLight.target.updateMatrixWorld();
  }

  const cx = camera.position.x;
  const cz = camera.position.z;
  const gh = world.getGroundHeight(cx, cz);
  readout.textContent = `Caméra (${cx.toFixed(0)}, ${camera.position.y.toFixed(0)}, ${cz.toFixed(0)}) · Sol ici : ${gh.toFixed(1)} m`;

  renderer.render(scene, camera);
}
animate();
