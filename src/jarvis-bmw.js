// Port Marina Drive — interface Jarvis + BMW de Léo-Paul.
// La map, la minimap, le streaming et la conduite optimisée viennent de
// Palermo Drive (MIT, © Emanuele Bonura). On remplace seulement le visuel
// du véhicule joueur par ses BMW ; rien n'est ajouté sur les carrosseries.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/addons/libs-meshopt.js';

const CARS = [
  { id: 'm4c', name: 'BMW M4 Competition', file: 'models/bmw-m4-competition.glb', L: 4.80, credit: 'SRT Performance (CC BY 4.0)' },
  { id: 'm3', name: 'BMW M3', file: 'models/bmw-m3.glb', L: 4.80, credit: 'Black Snow (CC BY 4.0)' },
  { id: 'x5m', name: 'BMW X5 M Competition', file: 'models/bmw-x5.glb', L: 4.94, credit: 'David_Holiday (CC BY 4.0)' },
];
let selected = localStorage.getItem('pmd-bmw') || 'm4c';
if (!CARS.some(c => c.id === selected)) selected = 'm4c';
const cache = new Map();
let attachedRoot = null, attachedCar = null, bmwGroup = null;

function normalize(group, L) {
  group.updateMatrixWorld(true);
  const hide = [];
  group.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); const sz = b.getSize(new THREE.Vector3()); if (sz.y < 0.02 * Math.max(sz.x, sz.z)) hide.push(o); } });
  hide.forEach(o => o.visible = false);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  group.traverse(o => { if (o.isMesh && o.visible) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const lengthAxisX = size.x >= size.z;
  const wrap = new THREE.Group();
  group.position.set(-center.x, -box.min.y, -center.z);
  wrap.add(group);
  wrap.scale.setScalar(L / Math.max(size.x, size.z));
  if (!lengthAxisX) wrap.rotation.y = Math.PI / 2; // avant source +Z -> +X
  const outer = new THREE.Group(); outer.add(wrap);
  outer.rotation.y = -Math.PI / 2; // +X -> +Z, avant du rig Palermo
  outer.position.y = 0.02;
  outer.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return outer;
}
async function loadCar(car) {
  if (!cache.has(car.id)) {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(car.file);
    cache.set(car.id, normalize(gltf.scene, car.L));
  }
  return cache.get(car.id);
}
async function attach() {
  const rig = window.__PMD?.vehicle?.rig;
  if (!rig?.root) return;
  if (attachedRoot === rig.root && attachedCar === selected && bmwGroup?.parent === rig.root) return;
  const car = CARS.find(c => c.id === selected);
  try {
    const model = await loadCar(car);
    if (bmwGroup?.parent) bmwGroup.parent.remove(bmwGroup);
    for (const child of [...rig.root.children]) if (child !== model) child.visible = false;
    rig.root.add(model);
    bmwGroup = model; attachedRoot = rig.root; attachedCar = selected;
    statusEl.textContent = car.name + ' prête';
  } catch (e) { statusEl.textContent = 'BMW non chargée : ' + e.message; }
}
setInterval(attach, 700);

// ---------- interface ----------
const style = document.createElement('style');
style.textContent = `#pmd{position:fixed;left:14px;bottom:14px;z-index:9999;font-family:system-ui,sans-serif;color:#fff}
#pmd .card{background:rgba(8,12,20,.82);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:12px 14px;backdrop-filter:blur(8px);max-width:300px}
#pmd h1{font-size:19px;margin:0;letter-spacing:.02em}#pmd .sub{font-size:12px;opacity:.8;margin:2px 0 8px}
#pmd canvas{width:260px;height:130px;display:block;border-radius:10px;background:linear-gradient(#9fc7e8,#e8f2f8)}
#pmd .row{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
#pmd button{background:#1c69d4;color:#fff;border:0;border-radius:999px;padding:7px 10px;font-weight:700;cursor:pointer;font-size:12px}
#pmd button[aria-pressed="true"]{background:#fff;color:#123}
#pmd .status{font-size:12px;margin-top:7px;opacity:.9}
#pmd details{font-size:11px;margin-top:7px;opacity:.9;max-height:130px;overflow:auto}
@media(max-width:640px){#pmd{left:8px;bottom:8px}#pmd canvas{display:none}#pmd .card{max-width:230px;padding:9px 11px}}`;
document.head.append(style);
const root = document.createElement('div'); root.id = 'pmd';
root.innerHTML = `<div class="card"><h1>Port Marina Drive</h1><div class="sub">Tes BMW dans Palerme · minimap en haut à droite</div><canvas id="pmd-preview" width="520" height="260"></canvas><div class="row">${CARS.map(c => `<button data-car="${c.id}" aria-pressed="${c.id === selected}">${c.name.replace('BMW ', '')}</button>`).join('')}</div><div class="status" id="pmd-status">Chargement de la BMW…</div><details><summary>Crédits et licences</summary><p>Map, minimap, streaming et conduite : Palermo Drive, code MIT © Emanuele Bonura. Données carte © OpenStreetMap contributors (ODbL). Relief et données Palerme : Ministero Ambiente, INGV TINITALY, Comune di Palermo, Regione Siciliana, AMAT, Copernicus/EEA (CC BY 4.0). Sprites piétons LPC : crédits dans assets/peds/lpc/CREDITS.md. Three.js MIT. Modèles BMW d'artistes, pas officiels BMW : ${CARS.map(c => c.name + ' — ' + c.credit).join(' ; ')}. Radio et multijoueur d'origine coupés. Aucune amende.</p></details></div>`;
document.body.append(root);
const statusEl = root.querySelector('#pmd-status');
root.querySelectorAll('[data-car]').forEach(btn => btn.onclick = () => {
  selected = btn.dataset.car; localStorage.setItem('pmd-bmw', selected);
  root.querySelectorAll('[data-car]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.car === selected)));
  attachedCar = null; attach(); preview();
});

// aperçu qui tourne, seulement panneau visible
const canvas = root.querySelector('#pmd-preview');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setSize(260, 130, false);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.4));
const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.position.set(4, 6, 3); scene.add(sun);
const camera = new THREE.PerspectiveCamera(38, 2, 0.1, 100); camera.position.set(5.4, 2.1, 5.4); camera.lookAt(0, 0.55, 0);
let previewModel = null;
async function preview() {
  try {
    const model = (await loadCar(CARS.find(c => c.id === selected))).clone(true);
    if (previewModel) scene.remove(previewModel);
    previewModel = model; scene.add(model);
  } catch {}
}
preview();
(function loop(t) {
  requestAnimationFrame(loop);
  if (previewModel && canvas.offsetParent !== null) { previewModel.rotation.y = t * 0.00045; renderer.render(scene, camera); }
})(0);
attach();
