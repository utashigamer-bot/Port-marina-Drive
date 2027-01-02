// Port Marina Drive — vue cockpit BMW en VRAI 3D (refaite le 2027-01-02
// après le retour de Léo-Paul : l'ancien overlay 2D cachait la route).
//
// Réflexion proportions (mètres réels, origine = œil du conducteur,
// -Z devant, +X côté passager, +Y haut, FOV vertical 60°) :
// - volant Ø 37 cm (vrai volant M), centre à 58 cm de l'œil et 36 cm sous
//   l'œil : son haut arrive vers 74 % de la hauteur d'écran, il occupe le
//   bas de l'image, jamais le centre ;
// - dessus de planche de bord à ~95 cm, 30 cm sous l'œil : ligne d'horizon
//   du tableau de bord vers 77 % de l'écran, la route reste dégagée ;
// - combiné 46 × 17 cm à 86 cm, lu par-dessus / à travers le volant ;
// - écran central 52 × 20 cm décalé côté passager, comme un vrai BMW.
// L'habitacle est un groupe 3D dans la scène, recalé chaque image sur la
// pose de la caméra (donc sur la voiture : roulis, tangage, trottoirs),
// géométrie fusionnée par matériau (~15 draw calls), aucun éclairage
// ajouté à la scène, rétroviseurs vivants du moteur inchangés (8 img/s).
// Rien n'est ajouté sur les carrosseries extérieures. Habitacle générique
// BMW propre : pas présenté comme l'intérieur exact d'un modèle.

import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

const CSS = `
body.pmd-cockpit #pmd-cluster,body.pmd-cockpit #pmd-hud .objectif{display:none !important}
body.pmd-cockpit .hz-map{z-index:9998 !important}
body.pmd-cockpit #pmd-hud .pausebtn{top:14px !important}
body.pmd-cockpit #pmd-cambtn{top:68px !important}
body.pmd-cockpit #pmd-cmdbtn{top:122px !important}
html.pmd-phone body.pmd-cockpit #pmd-hud .pausebtn{top:64px !important}
html.pmd-phone body.pmd-cockpit #pmd-cambtn{top:64px !important}
html.pmd-phone body.pmd-cockpit #pmd-cmdbtn{top:64px !important}
html.pmd-phone body.pmd-cockpit .hz-map{left:14px !important;right:auto !important;top:116px !important;transform:none !important}
`;

// ---------- textures procédurales (cuir, carbone, cocarde) ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  t.anisotropy = 4;
  return t;
}
const leatherTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#39414d'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const v = 48 + Math.random() * 30;
    g.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}, 6);
const carbonTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#0c0e12'; g.fillRect(0, 0, w, h);
  const s = 16;
  for (let y = 0; y < h / s; y++) for (let x = 0; x < w / s; x++) {
    const grad = g.createLinearGradient(x * s, y * s, (x + 1) * s, (y + 1) * s);
    const a = (x + y) % 2 ? '#232833' : '#141922', b = (x + y) % 2 ? '#10141b' : '#262d3a';
    grad.addColorStop(0, a); grad.addColorStop(1, b);
    g.fillStyle = grad; g.fillRect(x * s, y * s, s - 1, s - 1);
  }
}, 8);
const roundelTex = () => canvasTex(256, 256, (g) => {
  g.clearRect(0, 0, 256, 256);
  g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fillStyle = '#05070a'; g.fill();
  g.lineWidth = 7; g.strokeStyle = '#dfe7ef'; g.stroke();
  const quad = (a0, color) => {
    g.beginPath(); g.moveTo(128, 128);
    g.arc(128, 128, 88, a0, a0 + Math.PI / 2); g.closePath();
    g.fillStyle = color; g.fill();
  };
  quad(-Math.PI / 2, '#1c69d4'); quad(0, '#ffffff');
  quad(Math.PI / 2, '#1c69d4'); quad(Math.PI, '#ffffff');
  g.beginPath(); g.arc(128, 128, 88, 0, 7); g.lineWidth = 5; g.strokeStyle = '#dfe7ef'; g.stroke();
});

// ---------- écrans canvas (combiné + écran central) ----------
function makeScreen(w, h) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { canvas, ctx: canvas.getContext('2d'), tex };
}
function drawCluster(s, kmh, rpm, gear) {
  const g = s.ctx, W = s.canvas.width, H = s.canvas.height;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a1626'); bg.addColorStop(1, '#04080f');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const arc = (cx, cy, r, frac, color, redFrom) => {
    const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
    g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy, r, a0, a1);
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 17; g.stroke();
    if (redFrom !== undefined) {
      g.beginPath(); g.arc(cx, cy, r, a0 + (a1 - a0) * redFrom, a1);
      g.strokeStyle = 'rgba(226,39,57,.9)'; g.stroke();
    }
    g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * Math.max(0.004, frac));
    g.strokeStyle = color; g.stroke();
    // graduations + chiffres
    g.fillStyle = 'rgba(255,255,255,.88)';
    g.font = '700 30px "Barlow Condensed",system-ui'; g.textAlign = 'center';
    return { a0, a1 };
  };
  const spd = arc(215, 205, 138, Math.min(1, kmh / 300), '#8fc3f2');
  for (let i = 0; i <= 6; i++) {
    const a = spd.a0 + (spd.a1 - spd.a0) * i / 6;
    g.fillText(String(i * 50), 215 + Math.cos(a) * 96, 205 + Math.sin(a) * 96 + 10);
  }
  const rev = arc(809, 205, 138, Math.max(0, Math.min(1, (rpm - 700) / 7300)), '#ffb02e', 0.86);
  for (let i = 0; i <= 8; i++) {
    const a = rev.a0 + (rev.a1 - rev.a0) * i / 8;
    g.fillText(String(i), 809 + Math.cos(a) * 96, 205 + Math.sin(a) * 96 + 10);
  }
  g.fillStyle = 'rgba(255,255,255,.65)'; g.font = '600 24px Barlow,system-ui';
  g.fillText('km/h', 215, 330); g.fillText('tr/min ×1000', 809, 330);
  g.fillStyle = '#8fc3f2'; g.font = '800 64px "Barlow Condensed",system-ui';
  g.fillText(gear, 512, 108);
  g.fillStyle = '#ffffff'; g.font = '800 150px "Barlow Condensed",system-ui';
  g.fillText(String(Math.round(kmh)), 512, 248);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '600 26px Barlow,system-ui';
  g.fillText('km/h', 512, 296);
  s.tex.needsUpdate = true;
}
function drawCentral(s, name) {
  const g = s.ctx, W = s.canvas.width, H = s.canvas.height;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0d2138'); bg.addColorStop(1, '#050b16');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // fausse carte stylisée : rues + itinéraire
  g.strokeStyle = 'rgba(143,195,242,.20)'; g.lineWidth = 10;
  for (let i = 0; i < 7; i++) {
    g.beginPath(); g.moveTo(0, 90 + i * 62); g.lineTo(W, 40 + i * 70); g.stroke();
    g.beginPath(); g.moveTo(90 + i * 150, 0); g.lineTo(40 + i * 165, H); g.stroke();
  }
  g.strokeStyle = '#1c69d4'; g.lineWidth = 15; g.lineCap = 'round';
  g.beginPath(); g.moveTo(120, 350); g.quadraticCurveTo(380, 190, 560, 262);
  g.quadraticCurveTo(720, 322, 900, 150); g.stroke();
  g.beginPath(); g.arc(560, 262, 21, 0, 7);
  g.fillStyle = '#fff'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#1c69d4'; g.stroke();
  g.fillStyle = '#ffffff'; g.textAlign = 'left';
  g.font = '800 58px "Barlow Condensed",system-ui';
  g.fillText(name.toUpperCase(), 42, 84);
  const cols = ['#8fc3f2', '#0b3d91', '#e22739'];
  cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(42 + i * 92, 108, 82, 11); });
  g.fillStyle = 'rgba(255,255,255,.88)'; g.font = '600 34px Barlow,system-ui';
  g.fillText('Port-Marina · conduite libre', 42, 372);
  s.tex.needsUpdate = true;
}

// ---------- construction 3D ----------
export function initCockpit({ isActive, carName, gearLabel, carId }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  const leather = new THREE.MeshStandardMaterial({
    map: leatherTex(), color: 0xffffff, side: THREE.DoubleSide, roughness: 0.92, metalness: 0.02,
    emissive: 0x232a35, emissiveIntensity: 0.85,
  });
  const leatherDark = new THREE.MeshStandardMaterial({
    map: leather.map, color: 0xaab4c2, side: THREE.DoubleSide, roughness: 0.95, metalness: 0.02,
    emissive: 0x0b0e13, emissiveIntensity: 0.55,
  });
  const carbon = new THREE.MeshStandardMaterial({
    map: carbonTex(), color: 0xd6dce6, side: THREE.DoubleSide, roughness: 0.38, metalness: 0.35,
    emissive: 0x0a0d12, emissiveIntensity: 0.5,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: 0x9aa6b4, roughness: 0.32, metalness: 0.85,
    emissive: 0x1a2029, emissiveIntensity: 0.5,
  });
  const blackGloss = new THREE.MeshStandardMaterial({
    color: 0x11151c, roughness: 0.28, metalness: 0.25,
    emissive: 0x070a0f, emissiveIntensity: 0.6,
  });
  const ambient = new THREE.MeshBasicMaterial({ color: 0x2e8fe8, toneMapped: false, side: THREE.DoubleSide });
  const stitch = new THREE.MeshBasicMaterial({ color: 0x8fc3f2, toneMapped: false, side: THREE.DoubleSide });
  const redBtn = new THREE.MeshBasicMaterial({ color: 0xc22434, toneMapped: false });

  // seaux de géométries fusionnées par matériau
  const buckets = new Map();
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  function put(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    E.set(rx, ry, rz); Q.setFromEuler(E);
    M4.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(sx, sy, sz));
    geo.applyMatrix4(M4);
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(geo);
  }
  const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2.01));
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (r1, r2, h, seg = 24) => new THREE.CylinderGeometry(r1, r2, h, seg);
  // barre entre deux points (montants, branches, poignées)
  function bar(mat, ax, ay, az, bx, by, bz, thick, depth = thick) {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
    const geo = rbox(thick, len, depth, thick * 0.4);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    M4.compose(mid, quat, new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(M4);
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(geo);
  }
  // surface balayée : profil (z,y) extrudé en x avec courbure des extrémités
  function sweep(mat, profile, x0, x1, curve = 0.10, steps = 24) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, x = x0 + (x1 - x0) * u;
      const bend = curve * Math.pow(Math.abs(u - 0.42) / 0.58, 2.2);
      for (let j = 0; j < profile.length; j++) {
        const [z, y] = profile[j];
        pos.push(x, y - bend * 0.35, z + bend);
        uv.push(u * 6, j / (profile.length - 1));
      }
    }
    const n = profile.length;
    for (let i = 0; i < steps; i++) for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + n;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(geo);
  }

  const root = new THREE.Group();          // recalé sur la caméra
  const cabin = new THREE.Group();         // proportions par type de BMW
  root.add(cabin);
  root.visible = false;
  root.frustumCulled = false;

  // ----- planche de bord en volume (profil balayé, cuir) -----
  sweep(leather, [
    [-1.22, -0.335], [-1.05, -0.305], [-0.92, -0.30], [-0.82, -0.345],
    [-0.775, -0.44], [-0.765, -0.56], [-0.80, -0.70], [-0.88, -0.82],
  ], -0.78, 1.30, 0.13);
  // bande carbone + éclairage d'ambiance + surpiqûre sur la face
  sweep(carbon, [[-0.762, -0.475], [-0.758, -0.545]], -0.72, 1.24, 0.13);
  sweep(ambient, [[-0.756, -0.558], [-0.756, -0.570]], -0.72, 1.24, 0.13);
  sweep(stitch, [[-0.770, -0.425], [-0.770, -0.431]], -0.72, 1.24, 0.13);
  // casquette du combiné + casquette écran central (casquettes en volume)
  put(rbox(0.54, 0.045, 0.30, 0.02), leatherDark, -0.07, -0.082, -0.90, -0.10);
  put(rbox(0.60, 0.04, 0.26, 0.018), leatherDark, 0.50, -0.108, -0.94, -0.08, -0.10);
  // boîtiers des écrans
  put(rbox(0.50, 0.21, 0.035, 0.015), blackGloss, -0.07, -0.188, -0.885, -0.16);
  put(rbox(0.56, 0.24, 0.035, 0.015), blackGloss, 0.50, -0.225, -0.945, -0.13, -0.10);

  // ----- aérateurs (3) avec lamelles, bouton warning, clim -----
  for (const [vx, vy, vz, ry] of [[-0.52, -0.40, -0.79, 0.18], [0.24, -0.415, -0.775, 0], [1.02, -0.42, -0.83, -0.22]]) {
    put(rbox(0.19, 0.055, 0.03, 0.012), blackGloss, vx, vy, vz, -0.12, ry);
    for (let i = -1; i <= 1; i++)
      put(box(0.17, 0.006, 0.008), metal, vx, vy + i * 0.016, vz + 0.016, -0.12, ry);
    put(box(0.008, 0.045, 0.008), metal, vx, vy, vz + 0.017, -0.12, ry);
  }
  put(rbox(0.30, 0.075, 0.025, 0.01), blackGloss, 0.24, -0.615, -0.775, -0.10); // bande clim
  for (const kx of [0.13, 0.35]) put(cyl(0.021, 0.021, 0.02), metal, kx, -0.615, -0.758, Math.PI / 2 - 0.10);
  put(cyl(0.013, 0.013, 0.012, 3), redBtn, 0.24, -0.60, -0.758, Math.PI / 2, 0, Math.PI);

  // ----- console centrale, levier, iDrive, accoudoir -----
  put(rbox(0.30, 0.16, 0.85, 0.05), leatherDark, 0.30, -0.78, -0.52, 0.06);
  put(rbox(0.26, 0.03, 0.55, 0.012), carbon, 0.30, -0.695, -0.58, 0.06);
  put(rbox(0.055, 0.10, 0.09, 0.02), blackGloss, 0.30, -0.635, -0.72, -0.25); // sélecteur
  put(cyl(0.038, 0.042, 0.025, 28), metal, 0.30, -0.665, -0.42);            // molette iDrive
  put(cyl(0.030, 0.030, 0.006, 28), blackGloss, 0.30, -0.650, -0.42);
  for (const cx of [0.22, 0.38]) {
    const ring = new THREE.TorusGeometry(0.035, 0.007, 8, 24);
    put(ring, blackGloss, cx, -0.685, -0.30, Math.PI / 2 + 0.06);
  }
  put(rbox(0.30, 0.09, 0.42, 0.04), leather, 0.30, -0.70, -0.02, 0.03);      // accoudoir
  sweep(ambient, [[-0.16, -0.735], [0.18, -0.735]], 0.145, 0.148, 0, 1);     // liseré console G
  sweep(ambient, [[-0.16, -0.735], [0.18, -0.735]], 0.452, 0.455, 0, 1);     // liseré console D

  // ----- sièges : passager visible à droite, bourrelets conducteur en bas -----
  const seat = (sx, sz, backY) => {
    put(rbox(0.52, 0.13, 0.52, 0.05), leather, sx, -0.86, sz, 0.05);
    put(rbox(0.50, 0.72, 0.14, 0.06), leather, sx, backY, sz + 0.30, 0.22);
    put(rbox(0.24, 0.16, 0.11, 0.045), leatherDark, sx, backY + 0.44, sz + 0.39, 0.22); // appuie-tête
    for (const s of [-1, 1]) {
      put(new THREE.CapsuleGeometry(0.055, 0.34, 4, 10), leatherDark,
        sx + s * 0.24, -0.80, sz, Math.PI / 2 - 0.05);
      put(new THREE.CapsuleGeometry(0.05, 0.42, 4, 10), leatherDark,
        sx + s * 0.235, backY, sz + 0.27, 0.22);
    }
    put(box(0.012, 0.012, 0.40), stitch, sx - 0.13, -0.788, sz, 0.05);
    put(box(0.012, 0.012, 0.40), stitch, sx + 0.13, -0.788, sz, 0.05);
  };
  seat(0.82, -0.28, -0.52);        // passager
  seat(-0.07, 0.02, -0.56);        // conducteur (bas d'image seulement)

  // ----- panneaux de porte, poignées, haut-parleurs, liserés -----
  for (const [dx, ry, s] of [[-0.70, 0.10, -1], [1.24, -0.10, 1]]) {
    put(rbox(0.07, 0.62, 1.25, 0.03), leatherDark, dx, -0.62, -0.55, 0, ry);
    put(rbox(0.10, 0.07, 0.72, 0.03), leather, dx - s * 0.045, -0.50, -0.50, 0, ry); // accoudoir porte
    bar(metal, dx - s * 0.06, -0.40, -0.78, dx - s * 0.06, -0.40, -0.55, 0.018);    // poignée
    put(cyl(0.075, 0.075, 0.015, 24), blackGloss, dx - s * 0.045, -0.72, -0.88, 0, 0, Math.PI / 2);
    put(cyl(0.045, 0.045, 0.018, 24), metal, dx - s * 0.045, -0.72, -0.88, 0, 0, Math.PI / 2);
    put(box(0.012, 0.010, 1.05), ambient, dx - s * 0.04, -0.355, -0.55, 0, ry);
  }

  // ----- montants A, pavillon, pare-soleil, rétro intérieur (boîtier) -----
  bar(leatherDark, -0.86, -0.34, -1.14, -1.12, 0.62, -0.80, 0.046, 0.04);
  bar(leatherDark, 1.24, -0.34, -1.12, 1.50, 0.62, -0.78, 0.052, 0.045);
  put(rbox(2.45, 0.07, 0.50, 0.03), leatherDark, 0.25, 0.68, -0.66, 0.10);   // pavillon avant
  put(rbox(0.40, 0.018, 0.18, 0.008), leather, -0.32, 0.58, -0.82, 0.35);    // pare-soleil G
  put(rbox(0.40, 0.018, 0.18, 0.008), leather, 0.80, 0.58, -0.82, 0.35);     // pare-soleil D
  put(rbox(0.18, 0.06, 0.05, 0.02), blackGloss, 0.0, 0.60, -1.05);         // boîtier capteurs
  bar(blackGloss, 0.0, 0.58, -1.10, 0.0, 0.50, -1.40, 0.02);             // tige rétro
  put(rbox(0.475, 0.175, 0.025, 0.02), blackGloss, 0.0, 0.44, -1.445, 0.03); // cadre rétro intérieur
  // cadres des rétros latéraux, alignés sur les flux vivants du moteur
  for (const s of [-1, 1]) {
    bar(blackGloss, s * 0.68, 0.02, -1.30, s * 0.80, 0.05, -1.44, 0.028);
  }

  // ----- colonne de direction + palettes (fixes, le volant tourne devant) -----
  put(cyl(0.035, 0.045, 0.30, 16), leatherDark, -0.07, -0.33, -0.76, Math.PI / 2 - 0.38);
  for (const s of [-1, 1])
    put(rbox(0.035, 0.11, 0.012, 0.006), carbon, -0.07 + s * 0.145, -0.28, -0.675, -0.38, 0, s * 0.15);

  // fusion des pièces fixes : un mesh par matériau
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g), false);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.frustumCulled = false;
    cabin.add(mesh);
  }
  buckets.clear();

  // ----- écrans 3D inclinés (textures canvas vivantes) -----
  const clusterScreen = makeScreen(1024, 380);
  const centralScreen = makeScreen(1024, 400);
  const screenMat = tex => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const clusterMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.171), screenMat(clusterScreen.tex));
  clusterMesh.position.set(-0.07, -0.185, -0.862); clusterMesh.rotation.x = -0.16;
  clusterMesh.frustumCulled = false;
  const centralMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.203), screenMat(centralScreen.tex));
  centralMesh.position.set(0.50, -0.222, -0.922);
  centralMesh.rotation.set(-0.13, -0.10, 0);
  centralMesh.frustumCulled = false;
  cabin.add(clusterMesh, centralMesh);

  // ----- volant 3D : jante, branches, moyeu cocarde, tourne au braquage -----
  const wheelTilt = new THREE.Group();
  wheelTilt.position.set(-0.07, -0.322, -0.62);
  wheelTilt.rotation.x = -0.38;
  const wheel = new THREE.Group();
  wheelTilt.add(wheel);
  cabin.add(wheelTilt);
  {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.0215, 14, 56), leatherDark);
    const rimGrip = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.0225, 10, 24, Math.PI * 0.9), leather);
    rimGrip.rotation.z = Math.PI * 0.05;
    const spokeL = new THREE.Mesh(rbox(0.155, 0.042, 0.030, 0.014), carbon);
    spokeL.position.set(-0.098, 0.012, -0.004); spokeL.rotation.z = 0.10;
    const spokeR = spokeL.clone(); spokeR.position.x = 0.098; spokeR.rotation.z = -0.10;
    const spokeB = new THREE.Mesh(rbox(0.046, 0.150, 0.028, 0.013), carbon);
    spokeB.position.set(0, -0.098, -0.004);
    const hub = new THREE.Mesh(cyl(0.072, 0.078, 0.055, 32), leatherDark);
    hub.rotation.x = Math.PI / 2; hub.position.z = 0.012;
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.034, 32),
      new THREE.MeshBasicMaterial({ map: roundelTex(), transparent: true, toneMapped: false }));
    badge.position.z = 0.041;
    const btnL = new THREE.Mesh(rbox(0.062, 0.036, 0.014, 0.007), blackGloss);
    btnL.position.set(-0.105, 0.018, 0.014); btnL.rotation.z = 0.10;
    const btnR = btnL.clone(); btnR.position.x = 0.105; btnR.rotation.z = -0.10;
    const stripe = new THREE.Mesh(box(0.014, 0.030, 0.006),
      new THREE.MeshBasicMaterial({ color: 0xe22739, toneMapped: false }));
    stripe.position.set(0, 0.172, 0.020);   // repère 12 h M
    const mCols = [0x8fc3f2, 0x0b3d91, 0xe22739];
    const mStripes = mCols.map((c, i) => {
      const m = new THREE.Mesh(box(0.013, 0.007, 0.005),
        new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
      m.position.set((i - 1) * 0.015, -0.158, 0.012);
      return m;
    });
    wheel.add(rim, rimGrip, spokeL, spokeR, spokeB, hub, badge, btnL, btnR, stripe, ...mStripes);
    wheel.traverse(o => { o.frustumCulled = false; });
  }

  // proportions par type : SUV assis plus haut, planche plus basse et loin ;
  // coupé planche plus haute et proche. Transition douce au changement.
  const SUV = new Set(['x5m', 'x6m', 'xm', 'ix']);
  const COUPE = new Set(['m2', 'm4', 'm4c', 'm8']);
  let shown = false, dispSteer = 0, raf = 0, lastDraw = 0, lastKey = '', lastCar = '';
  let typeY = 0, typeZ = 0;

  function frame(now) {
    raf = 0;
    if (!shown) return;
    const P = window.__PMD;
    if (P?.camera) {
      root.position.copy(P.camera.position);
      root.quaternion.copy(P.camera.quaternion);
      if (!root.parent && P.scene) P.scene.add(root);
    }
    const id = carId ? carId() : '';
    const ty = SUV.has(id) ? -0.045 : COUPE.has(id) ? 0.018 : 0;
    const tz = SUV.has(id) ? -0.05 : COUPE.has(id) ? 0.025 : 0;
    typeY += (ty - typeY) * 0.08; typeZ += (tz - typeZ) * 0.08;
    cabin.position.set(0, typeY, typeZ);
    const car = P?.car;
    if (car) {
      const target = Math.max(-0.62, Math.min(0.62, car.steer || 0));
      dispSteer += (target - dispSteer) * 0.30;
      wheel.rotation.z = dispSteer * 2.05;   // positif = gauche, sens réel
      if (now - lastDraw > 100) {            // écrans à 10 img/s, fluidité
        lastDraw = now;
        const kmh = Math.abs(car.vf || 0) * 3.6;
        const rpmRaw = car._bmwRpm || 0;
        const rpm = rpmRaw <= 1.2 ? rpmRaw * 8000 : rpmRaw;
        const key = Math.round(kmh) + '|' + Math.round(rpm / 100) + '|' + gearLabel();
        if (key !== lastKey) { lastKey = key; drawCluster(clusterScreen, kmh, rpm, gearLabel()); }
      }
    }
    const name = carName();
    if (name !== lastCar) { lastCar = name; drawCentral(centralScreen, name); }
    raf = requestAnimationFrame(frame);
  }

  setInterval(() => {
    const on = !!isActive();
    if (on === shown) return;
    shown = on;
    document.body.classList.toggle('pmd-cockpit', on);
    root.visible = on;
    if (on) {
      lastKey = ''; lastCar = '';
      const P = window.__PMD;
      if (P?.scene && !root.parent) P.scene.add(root);
      if (!raf) raf = requestAnimationFrame(frame);
    }
  }, 150);

  return { root, get shown() { return shown; } };
}
