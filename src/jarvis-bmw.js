// Port Marina Drive — interfaces Jarvis, couleurs BMW, tout en français.
// La map, la minimap, le streaming et la conduite optimisée viennent de
// Palermo Drive (MIT, © Emanuele Bonura). Les interfaces d'origine sont
// masquées et remplacées par celles-ci ; rien n'est ajouté sur les carrosseries.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/addons/libs-meshopt.js';

const CARS = [
  { id: 'm4c', name: 'BMW M4 Competition', short: 'M4 Competition', file: 'models/bmw-m4-competition.glb', L: 4.80, credit: 'SRT Performance (CC BY 4.0)' },
  { id: 'm3', name: 'BMW M3', short: 'M3', file: 'models/bmw-m3.glb', L: 4.80, credit: 'Black Snow (CC BY 4.0)' },
  { id: 'x5m', name: 'BMW X5 M Competition', short: 'X5 M Competition', file: 'models/bmw-x5.glb', L: 4.94, credit: 'David_Holiday (CC BY 4.0)' },
];
let selected = localStorage.getItem('pmd-bmw') || 'm4c';
if (!CARS.some(c => c.id === selected)) selected = 'm4c';
const car = () => CARS.find(c => c.id === selected);
const cache = new Map();
let attachedRoot = null, attachedCar = null, bmwGroup = null;

// Réglages forcés : hors ligne, pas d'écran d'accueil d'origine, minimap bas.
try {
  localStorage.setItem('palermoDrive.onboard.v1', '1');
  const net = JSON.parse(localStorage.getItem('palermoDrive.net.v1') || '{}');
  localStorage.setItem('palermoDrive.net.v1', JSON.stringify({ ...net, offline: true }));
  const st = JSON.parse(localStorage.getItem('palermoDrive.settings.v1') || '{}');
  localStorage.setItem('palermoDrive.settings.v1', JSON.stringify({ ...st, lang: 'en', mapPos: 'bottom', radio: 'off' }));
} catch (e) { /* stockage indisponible */ }
document.documentElement.classList.add('pd-map-low');
document.documentElement.lang = 'fr';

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
  if (!lengthAxisX) wrap.rotation.y = Math.PI / 2;
  const outer = new THREE.Group(); outer.add(wrap);
  outer.rotation.y = -Math.PI / 2;
  outer.position.y = 0.02;
  outer.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return outer;
}
async function loadCar(c) {
  if (!cache.has(c.id)) {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(c.file);
    cache.set(c.id, normalize(gltf.scene, c.L));
  }
  return cache.get(c.id);
}
async function attach() {
  const rig = window.__PMD?.vehicle?.rig;
  if (!rig?.root) return;
  if (attachedRoot === rig.root && attachedCar === selected && bmwGroup?.parent === rig.root) return;
  try {
    const model = await loadCar(car());
    if (bmwGroup?.parent) bmwGroup.parent.remove(bmwGroup);
    for (const child of [...rig.root.children]) if (child !== model) child.visible = false;
    rig.root.add(model);
    bmwGroup = model; attachedRoot = rig.root; attachedCar = selected;
    setStatus(car().name + ' prête');
  } catch (e) { setStatus('BMW non chargée : ' + e.message); }
}
setInterval(attach, 700);

// ---------- styles : BMW noir / blanc / bleu, accents M ----------
const style = document.createElement('style');
style.textContent = `
:root{--bmw:#1c69d4;--bmw-dark:#0b3d91;--bmw-light:#8fc3f2;--m-red:#e22739;--ink:#05070a}
/* interfaces d'origine masquées : on garde moteur, map, minimap, conduite */
#pd-ui,#pd-uiframe{visibility:hidden !important;pointer-events:none !important}
#pd-ui *,#pd-uiframe *{opacity:0 !important;visibility:hidden !important}
#lsq{display:none !important}
.hz-top,.hz-status,.hz-social,.hz-gauges,#pd-info,#keyhint,.pd-bar{display:none !important}
/* chargement : photo de Léo-Paul plein écran */
#loading{padding:0 !important;justify-content:flex-end !important;gap:10px !important;
 background:linear-gradient(180deg,rgba(5,7,10,.18) 40%,rgba(5,7,10,.78) 100%),url('assets/ui/loading-photo.jpg') center/cover no-repeat #05070a !important;
 color:#fff !important;font:700 clamp(13px,2.4vh,18px)/1.2 'Barlow Condensed',system-ui,sans-serif !important;letter-spacing:.28em !important}
#loading::before{content:'PORT MARINA DRIVE' !important;font:700 clamp(34px,8vh,72px)/1 'Barlow Condensed',system-ui,sans-serif !important;
 letter-spacing:.14em !important;color:#fff !important;-webkit-text-stroke:0 !important;transform:none !important;
 text-shadow:0 3px 18px rgba(0,0,0,.75) !important;padding:0 16px;text-align:center}
#loading::after{width:min(62vw,420px) !important;height:5px !important;border-radius:3px !important;
 background:linear-gradient(90deg,var(--bmw-light),var(--bmw),var(--bmw-dark),var(--m-red)) !important;background-size:200% 100% !important;margin-bottom:6vh}
#litem,#lname,#lspin{display:none !important}
#loading #tip{height:auto !important;width:min(88vw,620px) !important;text-align:center !important;margin-bottom:2vh}
#tip .tip-k{color:var(--bmw-light) !important;text-align:center !important}
#tip .tip-1{color:#fff !important;text-align:center !important;text-shadow:0 2px 8px rgba(0,0,0,.8)}
/* minimap ronde bas gauche, style photo */
.hz-map{left:14px !important;right:auto !important;top:auto !important;bottom:14px !important;align-items:flex-start !important}
#where{align-items:flex-start !important}
#pd-card{display:block !important;background:transparent !important;box-shadow:none !important;width:auto !important;border-radius:50% !important;margin:0 !important}
#pd-mapw{width:clamp(118px,24vh,168px) !important;height:clamp(118px,24vh,168px) !important;border-radius:50%;
 border:3px solid rgba(255,255,255,.85);box-shadow:0 6px 24px rgba(0,0,0,.55);overflow:hidden;background:#0a0f16}
#mini{filter:saturate(.55) brightness(.82) contrast(1.08)}
body:not(.pmd-playing) .hz-map{visibility:hidden}
@media(max-width:700px){.hz-map{left:10px !important;bottom:10px !important}#pd-mapw{width:104px !important;height:104px !important}}
/* écrans Jarvis */
#pmd{position:fixed;inset:0;z-index:9999;font-family:'Barlow',system-ui,sans-serif;color:#fff;pointer-events:none}
#pmd .screen{position:absolute;inset:0;display:none;align-items:center;justify-content:center;pointer-events:auto;
 background:linear-gradient(180deg,rgba(5,7,10,.32),rgba(5,7,10,.72) 78%);padding:18px;box-sizing:border-box}
#pmd .screen.on{display:flex}
#pmd .panel{width:min(680px,94vw);max-height:92vh;overflow:auto;background:rgba(5,9,15,.88);border:1px solid rgba(143,195,242,.35);
 border-radius:20px;padding:22px 24px;box-shadow:0 24px 70px rgba(0,0,0,.6);backdrop-filter:blur(10px);box-sizing:border-box}
#pmd .mstripes{height:5px;border-radius:3px;background:linear-gradient(90deg,var(--bmw-light) 0 33%,var(--bmw-dark) 33% 66%,var(--m-red) 66% 100%);margin-bottom:16px}
#pmd h1{font:700 clamp(30px,6vh,52px)/1 'Barlow Condensed',system-ui,sans-serif;letter-spacing:.12em;margin:0;text-transform:uppercase}
#pmd .sub{opacity:.85;margin:6px 0 14px;font-size:15px}
#pmd canvas.preview{width:100%;height:min(34vh,260px);display:block;border-radius:14px;
 background:radial-gradient(ellipse at 50% 78%,#1d3a5f 0,#0a1420 58%,#05070a 100%)}
#pmd .cars{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
#pmd button{font:700 15px 'Barlow',system-ui,sans-serif;border-radius:999px;padding:11px 18px;cursor:pointer;
 border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:#fff}
#pmd button:hover{border-color:var(--bmw-light)}
#pmd button[aria-pressed="true"]{background:#fff;color:#0a1420;border-color:#fff}
#pmd .play{background:var(--bmw);border-color:var(--bmw);font-size:19px;padding:14px 34px;letter-spacing:.04em}
#pmd .play:hover{background:#2e7fe0}
#pmd .row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:14px}
#pmd .status{font-size:13px;opacity:.85;margin-top:10px}
#pmd .small{font-size:13px;line-height:1.55;opacity:.92}
#pmd table{border-collapse:collapse;font-size:14px}
#pmd td{padding:5px 14px 5px 0}
#pmd kbd{background:#fff;color:#0a1420;border-radius:5px;padding:1px 7px;font:700 12px system-ui}
/* HUD conduite, inspiré de la photo */
#pmd-hud{position:fixed;inset:0;z-index:9998;pointer-events:none;font-family:'Barlow',system-ui,sans-serif;color:#fff;display:none}
body.pmd-playing #pmd-hud{display:block}
#pmd-hud .carname{position:absolute;top:14px;left:14px;display:flex;align-items:center;gap:10px;
 background:linear-gradient(90deg,rgba(5,9,15,.78),rgba(5,9,15,.25));padding:9px 26px 9px 12px;border-radius:10px;
 font:700 clamp(17px,3vh,24px)/1 'Barlow Condensed',system-ui,sans-serif;letter-spacing:.06em}
#pmd-hud .roundel{width:30px;height:30px;border-radius:50%;flex:none;border:3px solid #fff;
 background:conic-gradient(#1c69d4 0 25%,#fff 25% 50%,#1c69d4 50% 75%,#fff 75% 100%)}
#pmd-hud .objectif{position:absolute;top:calc(14px + clamp(48px,8vh,64px));left:14px;max-width:min(320px,62vw);
 background:rgba(5,9,15,.72);border-left:4px solid var(--bmw);border-radius:10px;padding:10px 14px;font-size:14px;line-height:1.4}
#pmd-hud .objectif b{color:var(--bmw-light);display:block;font-size:13px;letter-spacing:.08em;text-transform:uppercase}
#pmd-hud .speedbox{position:absolute;top:14px;right:14px;text-align:right;
 background:linear-gradient(270deg,rgba(5,9,15,.82),rgba(5,9,15,.25));padding:8px 16px 10px 34px;border-radius:10px}
#pmd-hud .speednum{font:700 clamp(38px,8vh,64px)/1 'Barlow Condensed',system-ui,sans-serif;font-variant-numeric:tabular-nums}
#pmd-hud .speedunit{font-size:13px;letter-spacing:.22em;opacity:.9}
#pmd-hud .speedbar{height:6px;border-radius:3px;background:rgba(255,255,255,.18);margin-top:6px;overflow:hidden}
#pmd-hud .speedbar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--bmw-light),var(--bmw));border-radius:3px;transition:width .15s}
#pmd-hud .pausebtn{position:absolute;top:calc(14px + clamp(92px,16vh,124px));right:14px;pointer-events:auto;
 width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.4);background:rgba(5,9,15,.72);color:#fff;
 font-size:17px;cursor:pointer}
@media(max-width:700px){#pmd-hud .objectif{display:none}#pmd .panel{padding:16px}}
@media(max-height:500px){#pmd canvas.preview{height:26vh}#pmd h1{font-size:30px}#pmd .panel{padding:14px 18px}}
`;
document.head.append(style);

const CREDITS = `<p class="small"><b>Port Marina Drive</b> — interfaces et BMW par Jarvis pour Léo-Paul.</p>
<p class="small">Map, minimap, streaming et conduite optimisée : <b>Palermo Drive</b>, code MIT © Emanuele Bonura.
Données de carte © OpenStreetMap contributors (ODbL). Relief et données de Palerme : Ministero Ambiente,
INGV TINITALY, Comune di Palermo, Regione Siciliana, AMAT, Copernicus/EEA (CC BY 4.0).
Sprites piétons LPC : crédits dans assets/peds/lpc/CREDITS.md. Three.js (MIT).
Photo de chargement : fournie par Léo-Paul.</p>
<p class="small">Modèles BMW d'artistes, pas officiels BMW : ${CARS.map(c => c.name + ' — ' + c.credit).join(' ; ')}.
Rien n'est ajouté sur les carrosseries, aucun dégât, aucune amende. Radio et multijoueur d'origine coupés.</p>`;
const HELP = `<table>
<tr><td><kbd>Z</kbd> <kbd>Q</kbd> <kbd>S</kbd> <kbd>D</kbd> ou flèches</td><td>Conduire</td></tr>
<tr><td><kbd>Espace</kbd></td><td>Frein à main</td></tr>
<tr><td><kbd>C</kbd></td><td>Changer de caméra</td></tr>
<tr><td><kbd>F</kbd></td><td>Descendre / remonter en voiture</td></tr>
<tr><td><kbd>H</kbd></td><td>Klaxon</td></tr>
<tr><td><kbd>L</kbd></td><td>Phares</td></tr>
<tr><td><kbd>Échap</kbd> ou <kbd>P</kbd></td><td>Pause</td></tr>
<tr><td>Minimap</td><td>En bas à gauche, comme sur ta photo</td></tr>
<tr><td>Téléphone</td><td>Boutons tactiles à l'écran, paysage conseillé</td></tr></table>`;

const root = document.createElement('div'); root.id = 'pmd';
root.innerHTML = `
<section class="screen" id="pmd-home"><div class="panel"><div class="mstripes"></div>
<h1>Port Marina Drive</h1><div class="sub">Tes BMW dans les rues de Palerme. Choisis ta voiture et roule.</div>
<canvas class="preview" id="pmd-preview" width="1040" height="520"></canvas>
<div class="cars">${CARS.map(c => `<button data-car="${c.id}" aria-pressed="${c.id === selected}">${c.short}</button>`).join('')}</div>
<div class="row"><button class="play" id="pmd-play">Jouer</button>
<button data-open="pmd-help">Aide</button><button data-open="pmd-credits">Crédits</button></div>
<div class="status" id="pmd-status">Chargement de la BMW…</div></div></section>
<section class="screen" id="pmd-pause"><div class="panel"><div class="mstripes"></div>
<h1>Pause</h1><div class="sub" id="pmd-pause-car"></div>
<div class="cars">${CARS.map(c => `<button data-car="${c.id}" aria-pressed="${c.id === selected}">${c.short}</button>`).join('')}</div>
<div class="row"><button class="play" id="pmd-resume">Reprendre</button>
<button data-open="pmd-help">Aide</button><button data-open="pmd-credits">Crédits</button>
<button id="pmd-quit">Menu principal</button></div></div></section>
<section class="screen" id="pmd-help"><div class="panel"><div class="mstripes"></div>
<h1>Aide</h1><div class="sub">Les touches pour conduire ta BMW.</div>${HELP}
<div class="row"><button class="play" data-back>Retour</button></div></div></section>
<section class="screen" id="pmd-credits"><div class="panel"><div class="mstripes"></div>
<h1>Crédits</h1>${CREDITS}
<div class="row"><button class="play" data-back>Retour</button></div></div></section>`;
document.body.append(root);

const hud = document.createElement('div'); hud.id = 'pmd-hud';
hud.innerHTML = `<div class="carname"><span class="roundel"></span><span id="pmd-hud-car"></span></div>
<div class="objectif"><b>Objectif</b>Conduis dans Palerme et profite de la route !</div>
<div class="speedbox"><div class="speednum" id="pmd-speed">0</div><div class="speedunit">KM/H</div>
<div class="speedbar"><i id="pmd-speedbar"></i></div></div>
<button class="pausebtn" id="pmd-pausebtn" aria-label="Pause">❚❚</button>`;
document.body.append(hud);

const $ = s => root.querySelector(s);
const statusEl = $('#pmd-status');
function setStatus(t) { if (statusEl) statusEl.textContent = t; }
let stack = [];
function show(id) {
  root.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  if (id) stack.push(id);
}
function hideAll() { root.querySelectorAll('.screen').forEach(s => s.classList.remove('on')); stack = []; }
root.querySelectorAll('[data-open]').forEach(b => b.onclick = () => show(b.dataset.open));
root.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { stack.pop(); show(stack.pop() || (playing ? 'pmd-pause' : 'pmd-home')); });
function refreshCars() {
  root.querySelectorAll('[data-car]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.car === selected)));
  document.getElementById('pmd-hud-car').textContent = car().name;
  $('#pmd-pause-car').textContent = 'Voiture actuelle : ' + car().name;
}
root.querySelectorAll('[data-car]').forEach(btn => btn.onclick = () => {
  selected = btn.dataset.car; localStorage.setItem('pmd-bmw', selected);
  refreshCars(); attachedCar = null; attach(); preview();
});
refreshCars();

// aperçu BMW qui tourne
const canvas = $('#pmd-preview');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setSize(520, 260, false);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x22344d, 2.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(4, 6, 3); scene.add(sun);
const camera = new THREE.PerspectiveCamera(38, 2, 0.1, 100); camera.position.set(5.6, 2.0, 5.6); camera.lookAt(0, 0.55, 0);
let previewModel = null;
async function preview() {
  try {
    const model = (await loadCar(car())).clone(true);
    if (previewModel) scene.remove(previewModel);
    previewModel = model; scene.add(model);
  } catch (e) { setStatus('Aperçu non chargé : ' + e.message); }
}
preview();
(function loop(t) {
  requestAnimationFrame(loop);
  if (previewModel && $('#pmd-home').classList.contains('on')) { previewModel.rotation.y = t * 0.00045; renderer.render(scene, camera); }
})(0);

// ---------- parcours : accueil -> conduite -> pause ----------
let playing = false, starting = false;
const uiState = () => document.getElementById('pd-ui')?.dataset.st || '';
const screenOn = () => document.querySelector('#pd-ui .pd-screen.on')?.dataset.name || '';
const click = sel => { const el = document.querySelector(sel); if (el) { el.click(); return true; } return false; };

async function startGame() {
  if (starting) return; starting = true;
  setStatus('Préparation de la route…');
  for (let i = 0; i < 90; i++) {
    if (uiState() === 'play') break;
    const scr = screenOn();
    if (scr === 'title') click('#pd-ui .pd-s-title');
    else if (scr === 'menu') click('#pd-ui [data-do="drive"]');
    else if (scr === 'welcome') { click('#pd-ui [data-wnet="off"]'); click('#pd-ui [data-do="welGo"]'); }
    else if (scr === 'start') { if (window.__PMDgo) window.__PMDgo(-734, -1462); else click('#pd-ui [data-do="mapgo"]'); }
    else if (scr === 'garage') click('#pd-ui [data-do="back"]');
    await new Promise(r => setTimeout(r, 700));
  }
  starting = false;
  if (uiState() === 'play') { playing = true; document.body.classList.add('pmd-playing'); hideAll(); }
  else setStatus('Le départ prend du temps, réessaie dans quelques secondes.');
}
$('#pmd-play').onclick = startGame;

function openPause() {
  if (!playing) return;
  click('#pd-ui [data-do="hudMenu"]');
  show('pmd-pause');
}
function closePause() {
  click('#pd-ui [data-do="resume"]');
  hideAll();
}
document.getElementById('pmd-pausebtn').onclick = openPause;
$('#pmd-resume').onclick = closePause;
$('#pmd-quit').onclick = () => {
  click('#pd-ui [data-do="quit"]');
  playing = false; document.body.classList.remove('pmd-playing'); show('pmd-home');
};
addEventListener('keydown', e => {
  if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && playing) {
    if ($('#pmd-pause').classList.contains('on')) closePause(); else openPause();
  }
}, true);

// accueil dès que le titre d'origine est prêt, HUD vitesse en continu
setInterval(() => {
  const st = uiState();
  if (!playing && !starting && st === 'title' && !root.querySelector('.screen.on')) show('pmd-home');
  if (st === 'play' && !playing && !starting) { playing = true; document.body.classList.add('pmd-playing'); hideAll(); }
  const raw = document.getElementById('speed')?.textContent || '0';
  const kmh = parseInt(raw, 10) || 0;
  document.getElementById('pmd-speed').textContent = kmh;
  document.getElementById('pmd-speedbar').style.width = Math.min(100, kmh / 2.4) + '%';
}, 250);
attach();
