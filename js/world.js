// Monde OpenStreetMap 3D — chunks de 500 m, génération progressive.
// Données © OpenStreetMap contributors (ODbL), récupérées via Overpass API,
// mises en cache dans IndexedDB pour limiter les requêtes.
import * as THREE from 'three';
import { createBuildings } from './buildings.js?v=20270101-batiments'; // module ChatGPT intégré

export const CHUNK = 500;
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

// ---------- Géographie : GPS <-> mètres locaux ----------
// Origine = point de spawn. x = est, z = sud (le nord est donc en -z).
export class Geo {
  constructor(lat0, lon0) {
    this.lat0 = lat0; this.lon0 = lon0;
    this.mPerDegLat = 110540;
    this.mPerDegLon = 111320 * Math.cos(lat0 * Math.PI / 180);
  }
  toLocal(lat, lon) {
    return { x: (lon - this.lon0) * this.mPerDegLon, z: -(lat - this.lat0) * this.mPerDegLat };
  }
  toGPS(x, z) {
    return { lat: this.lat0 - z / this.mPerDegLat, lon: this.lon0 + x / this.mPerDegLon };
  }
  bboxForChunk(cx, cz, pad = 70) {
    const x0 = cx * CHUNK - pad, x1 = (cx + 1) * CHUNK + pad;
    const z0 = cz * CHUNK - pad, z1 = (cz + 1) * CHUNK + pad;
    const a = this.toGPS(x0, z1), b = this.toGPS(x1, z0); // a = sud-ouest, b = nord-est
    return { south: a.lat, west: a.lon, north: b.lat, east: b.lon };
  }
}

// ---------- Cache IndexedDB ----------
const idb = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('owd-osm-cache', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('chunks');
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async get(key) {
    try {
      const db = await this.open();
      return await new Promise(res => {
        const rq = db.transaction('chunks').objectStore('chunks').get(key);
        rq.onsuccess = () => res(rq.result || null);
        rq.onerror = () => res(null);
      });
    } catch { return null; }
  },
  async set(key, val) {
    try {
      const db = await this.open();
      db.transaction('chunks', 'readwrite').objectStore('chunks').put(val, key);
    } catch { /* cache best-effort */ }
  },
};

// ---------- Récupération Overpass ----------
function chunkQuery(b) {
  const bb = `(${b.south.toFixed(6)},${b.west.toFixed(6)},${b.north.toFixed(6)},${b.east.toFixed(6)})`;
  return `[out:json][timeout:25];(` +
    `way["highway"]${bb};` +
    `way["building"]${bb};` +
    `way["natural"="water"]${bb};` +
    `way["leisure"="park"]${bb};` +
    `way["landuse"~"forest|grass|meadow|residential|commercial|industrial"]${bb};` +
    `);out geom;`;
}
const KEEP_TAGS = ['highway','name','building','building:levels','height','natural','leisure','landuse','lanes','width','oneway','bridge','tunnel','surface','roof:shape','roof:height','roof:material','building:material','building:colour','roof:colour'];
function trimElements(elements) {
  const out = [];
  for (const e of elements || []) {
    if (!e.geometry || e.geometry.length < 2) continue;
    const tags = {};
    for (const k of KEEP_TAGS) if (e.tags && e.tags[k] !== undefined) tags[k] = e.tags[k];
    out.push({ id: e.id, tags, geometry: e.geometry.map(p => ({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) })) });
  }
  return out;
}
async function fetchOverpass(bbox) {
  const body = 'data=' + encodeURIComponent(chunkQuery(bbox));
  let lastErr = null;
  for (const url of OVERPASS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch(url, { method: 'POST', body, signal: ctrl.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      clearTimeout(timer);
      if (!r.ok) throw new Error('Overpass HTTP ' + r.status);
      const data = await r.json();
      return trimElements(data.elements);
    } catch (err) { lastErr = err; }
  }
  throw lastErr || new Error('Overpass injoignable');
}

// Données de secours Lavaur (intégrées), utilisées si Overpass échoue près de Lavaur.
let fallbackCache = null;
async function lavaurFallback() {
  if (fallbackCache) return fallbackCache;
  try {
    const r = await fetch('./data/lavaur-fallback.json');
    const d = await r.json();
    fallbackCache = d.elements || [];
  } catch { fallbackCache = []; }
  return fallbackCache;
}

// ---------- Construction géométrique (fusionnée, peu de draw calls) ----------
class GeoBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; this.n = 0; }
  quad(a, b, c, d, color, ny = 1) { // a-b-c-d en ordre, deux triangles
    const [r, g, bl] = color;
    for (const p of [a, b, c, d]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(0, ny, 0); this.col.push(r, g, bl); }
    this.idx.push(this.n, this.n + 1, this.n + 2, this.n, this.n + 2, this.n + 3);
    this.n += 4;
  }
  wall(a, b, h, color) { // mur vertical de a vers b, hauteur h
    const [r, g, bl] = color;
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    const nx = dz / len, nz = -dx / len;
    const pts = [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]];
    for (const p of pts) { this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, 0, nz); this.col.push(r, g, bl); }
    this.idx.push(this.n, this.n + 1, this.n + 2, this.n, this.n + 2, this.n + 3);
    this.n += 4;
  }
  build(material) {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    const mesh = new THREE.Mesh(g, material);
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}
const hex = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// Triangulation d'un polygone (concave accepté) à hauteur y, couleur unie
function polygonFlat(builder, ring, y, color) {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  let faces;
  try { faces = THREE.ShapeUtils.triangulateShape(contour, []); } catch { return; }
  for (const f of faces) {
    const [a, b, c] = f.map(i => ring[i]);
    builder.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [c[0], y, c[1]], color);
  }
}
function hash(n) { let x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

const ROAD_WIDTH = {
  motorway: 14, motorway_link: 7, trunk: 12, trunk_link: 7, primary: 10, primary_link: 6.5,
  secondary: 9, secondary_link: 6, tertiary: 8, tertiary_link: 6, unclassified: 6.5,
  residential: 6, living_street: 5, service: 4, pedestrian: 5, track: 3,
  path: 2, footway: 2, cycleway: 2.5, steps: 2, corridor: 2,
};
const ROAD_COLOR = {
  motorway: 0x565d68, trunk: 0x5a616c, primary: 0x60676f, secondary: 0x646b73,
  path: 0xb8a888, footway: 0xc4bda9, cycleway: 0x7a9a7d, track: 0xa89478, pedestrian: 0x9aa0a8,
};
const BUILDING_COLORS = [0xd8c9ae, 0xcbb59a, 0xe2d7c4, 0xbfae96, 0xd3bfa5, 0xc9a689, 0xe8e0d0, 0xb8b0a4, 0xdcc7b8, 0xc4b49c];
const ROOF_COLORS = [0x8a5a44, 0x7c4f3d, 0x96644c, 0x6e6a66, 0x845040];

function buildingHeight(tags, id) {
  const h = parseFloat(tags.height);
  if (h > 2 && h < 300) return h;
  const lv = parseFloat(tags['building:levels']);
  if (lv > 0 && lv < 80) return lv * 3.1;
  const t = tags.building;
  const base = { house: 6, detached: 6.5, residential: 9, apartments: 13, church: 15,
    cathedral: 22, industrial: 8, warehouse: 8, commercial: 8, retail: 6, school: 9,
    hospital: 14, hotel: 15, office: 14, garage: 3, garages: 3, shed: 2.8, hut: 2.8,
    barn: 6, farm: 6, train_station: 9 }[t] || 7.5;
  return base * (0.85 + hash(id) * 0.4);
}

export class World {
  constructor(scene, geo, onStatus) {
    this.scene = scene; this.geo = geo; this.onStatus = onStatus || (() => {});
    this.chunks = new Map();       // "cx,cz" -> {group, colliders, roadSegs, ids}
    this.loading = new Set();
    this.queue = [];
    this.inflight = 0;
    this.seen = new Set();         // ids OSM déjà construits (anti-doublons aux bordures)
    this.colliders = { grid: new Map(), list: [], cell: 40 };
    this.roadSegs = [];            // segments de routes chargées (spawn, nom de rue)
    this.stats = { chunks: 0, buildings: 0, roads: 0, tris: 0, fromCache: 0, fromFallback: 0 };
    this.matGround = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.matBuilding = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    // Sol de base qui suit la voiture
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200),
      new THREE.MeshLambertMaterial({ color: 0x93c46e }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.position.y = -0.05;
    this.ground.receiveShadow = true;
    scene.add(this.ground);
  }

  chunkKey(cx, cz) { return cx + ',' + cz; }

  // Demande les chunks autour d'une position locale (rayon en chunks)
  update(px, pz, radius = 1) {
    const ccx = Math.floor(px / CHUNK), ccz = Math.floor(pz / CHUNK);
    this.ground.position.x = Math.round(px / 100) * 100;
    this.ground.position.z = Math.round(pz / 100) * 100;
    const wanted = new Set();
    for (let dx = -radius; dx <= radius; dx++)
      for (let dz = -radius; dz <= radius; dz++) {
        const cx = ccx + dx, cz = ccz + dz, key = this.chunkKey(cx, cz);
        wanted.add(key);
        if (!this.chunks.has(key) && !this.loading.has(key))
          this.queue.push({ cx, cz, d: Math.abs(dx) + Math.abs(dz) });
      }
    // Décharge au loin (garde une marge d'un chunk)
    for (const [key, ch] of [...this.chunks]) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.abs(cx - ccx) > radius + 1 || Math.abs(cz - ccz) > radius + 1)
        this.unloadChunk(key, ch);
    }
    this.queue.sort((a, b) => a.d - b.d);
    this.pump();
    return { ccx, ccz, wanted: wanted.size };
  }

  pump() {
    while (this.inflight < 2 && this.queue.length) {
      const job = this.queue.shift();
      const key = this.chunkKey(job.cx, job.cz);
      if (this.chunks.has(key) || this.loading.has(key)) continue;
      this.loading.add(key); this.inflight++;
      this.loadChunk(job.cx, job.cz)
        .catch(err => { console.warn('[OWD] chunk', key, err.message); this.onStatus('⚠️ Zone non chargée (réseau) : ' + key); })
        .finally(() => { this.loading.delete(key); this.inflight--; this.pump(); });
    }
  }

  async loadChunk(cx, cz) {
    const bbox = this.geo.bboxForChunk(cx, cz);
    const cacheKey = [bbox.south, bbox.west, bbox.north, bbox.east].map(v => v.toFixed(4)).join(',');
    let elements = await idb.get(cacheKey);
    if (elements) this.stats.fromCache++;
    if (!elements) {
      try {
        elements = await fetchOverpass(bbox);
        idb.set(cacheKey, elements);
      } catch (err) {
        // Secours Lavaur si on est dans le secteur
        const c = this.geo.toGPS(cx * CHUNK + CHUNK / 2, cz * CHUNK + CHUNK / 2);
        if (Math.abs(c.lat - 43.699) < 0.03 && Math.abs(c.lon - 1.821) < 0.04) {
          const all = await lavaurFallback();
          elements = all.filter(e => e.geometry.some(p =>
            p.lat >= bbox.south && p.lat <= bbox.north && p.lon >= bbox.west && p.lon <= bbox.east));
          this.stats.fromFallback++;
          console.warn('[OWD] Overpass KO, secours Lavaur pour', cx, cz, elements.length, 'éléments');
        } else throw err;
      }
    }
    this.buildChunk(cx, cz, elements);
  }

  buildChunk(cx, cz, elements) {
    const key = this.chunkKey(cx, cz);
    if (this.chunks.has(key)) return;
    const group = new THREE.Group();
    const flat = new GeoBuilder();      // routes, zones, marquages
    const buildingRecords = [];         // pour le module bâtiments détaillés
    const fallbackBuildings = [];       // repli ancien rendu si le module échoue
    const colliders = [], roadSegs = [], ids = [];
    const treePts = [], lampPts = [];
    let nBuildings = 0, nRoads = 0;

    for (const el of elements) {
      const uid = el.id;
      if (this.seen.has(uid)) continue;
      const tags = el.tags || {};
      const pts = el.geometry.map(p => { const l = this.geo.toLocal(p.lat, p.lon); return [l.x, l.z]; });
      if (pts.length < 2) continue;

      if (tags.highway) {
        const type = tags.highway;
        if (type === 'proposed' || type === 'construction' || type === 'raceway') continue;
        this.seen.add(uid); ids.push(uid); nRoads++;
        let width = ROAD_WIDTH[type] || 5;
        const lanes = parseInt(tags.lanes);
        if (lanes > 0 && lanes < 10) width = Math.max(width, lanes * 3.2);
        const wTag = parseFloat(tags.width);
        if (wTag > 1 && wTag < 40) width = wTag;
        const color = hex(ROAD_COLOR[type] || 0x686f78);
        const urban = ['residential','living_street','tertiary','secondary','unclassified','pedestrian'].includes(type);
        const yRoad = tags.bridge ? 0.55 : 0.03;
        // Trottoirs (sous la chaussée, un peu plus larges)
        if (urban) this.ribbon(flat, pts, width + 2.4, 0.015, hex(0xb9bcc0));
        this.ribbon(flat, pts, width, yRoad, color);
        // Marquage central pointillé
        if (width >= 5.5 && !['path','footway','cycleway','pedestrian','service','track'].includes(type))
          this.dashes(flat, pts, yRoad + 0.012);
        const drivable = !['path','footway','cycleway','steps','corridor','pedestrian'].includes(type);
        for (let i = 0; i < pts.length - 1; i++) {
          roadSegs.push({ x1: pts[i][0], z1: pts[i][1], x2: pts[i+1][0], z2: pts[i+1][1],
            width, name: tags.name || '', type, drivable });
        }
        // Arbres / lampadaires le long des rues
        if (urban || type === 'primary') {
          let acc = hash(uid) * 30, side = 1;
          for (let i = 0; i < pts.length - 1; i++) {
            const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
            const len = Math.hypot(bx - ax, bz - az); if (!len) continue;
            const dx = (bx - ax) / len, dz = (bz - az) / len;
            for (let s = acc; s < len; s += 34) {
              const off = width / 2 + 1.9;
              const px = ax + dx * s + (-dz) * off * side, pz = az + dz * s + dx * off * side;
              if (hash(uid + s) > 0.35 && treePts.length < 240) treePts.push([px, pz]);
              else if (lampPts.length < 170) lampPts.push([px, pz]);
              side = -side;
            }
            acc = (acc + len) % 34;
          }
        }
      } else if (tags.building) {
        // Polygone fermé
        let ring = pts;
        if (ring.length > 2 && ring[0][0] === ring[ring.length-1][0] && ring[0][1] === ring[ring.length-1][1])
          ring = ring.slice(0, -1);
        if (ring.length < 3) continue;
        // Aire (shoelace) : ignorer les micro-bâtiments
        let area = 0;
        for (let i = 0; i < ring.length; i++) {
          const [x1, z1] = ring[i], [x2, z2] = ring[(i + 1) % ring.length];
          area += x1 * z2 - x2 * z1;
        }
        area = Math.abs(area / 2);
        if (area < 10) continue;
        this.seen.add(uid); ids.push(uid); nBuildings++;
        const h = buildingHeight(tags, uid);
        const base = BUILDING_COLORS[Math.floor(hash(uid) * BUILDING_COLORS.length)];
        const roof = hex(ROOF_COLORS[Math.floor(hash(uid * 3) * ROOF_COLORS.length)]);
        // Hauteur estimée par type si OSM ne la donne pas (église, hangar, maison…)
        const btags = { ...tags };
        if (!btags.height && !btags['building:levels']) btags.height = String(h);
        buildingRecords.push({ id: uid, outer: ring, holes: [], tags: btags });
        fallbackBuildings.push({ ring, h, base, roof });
        // Collisions sur les vrais murs (segments), pas une boîte englobante :
        // une boîte bloquerait les rues étroites entre bâtiments tournés.
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], b = ring[(i + 1) % ring.length];
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5)
            colliders.push({ seg: true, x1: a[0], z1: a[1], x2: b[0], z2: b[1], r: 0.15, y: 0, h });
        }
      } else if (tags.natural === 'water' || tags.leisure === 'park' || tags.landuse) {
        this.seen.add(uid); ids.push(uid);
        let ring = pts;
        if (ring.length > 2 && ring[0][0] === ring[ring.length-1][0] && ring[0][1] === ring[ring.length-1][1])
          ring = ring.slice(0, -1);
        if (ring.length < 3) continue;
        const color = hex(tags.natural === 'water' ? 0x3d7ab8 :
          tags.landuse === 'forest' ? 0x4e7d3a :
          tags.landuse === 'residential' ? 0x8fbf6d :
          (tags.landuse === 'commercial' || tags.landuse === 'industrial') ? 0xb5b3ac : 0x86bb62);
        polygonFlat(flat, ring, 0.012, color);
      }
    }

    const flatMesh = flat.build(this.matGround);
    if (flatMesh) { flatMesh.receiveShadow = true; group.add(flatMesh); }
    // Bâtiments détaillés (module ChatGPT) ; repli ancien rendu en cas d'échec
    let disposeBuildings = null, buildingCounts = null;
    try {
      const t0 = performance.now();
      const built = createBuildings(buildingRecords, { details: true });
      group.add(built.group);
      disposeBuildings = built.dispose; buildingCounts = built.counts;
      console.log('[OWD] bâtiments détaillés', key, buildingRecords.length,
        'fenêtres', buildingCounts.windows, 'portes', buildingCounts.doors,
        'en', Math.round(performance.now() - t0), 'ms');
    } catch (err) {
      console.warn('[OWD] module bâtiments KO, repli ancien rendu', key, err);
      const walls = new GeoBuilder();
      for (const fb of fallbackBuildings) {
        for (let i = 0; i < fb.ring.length; i++) {
          const a = fb.ring[i], b = fb.ring[(i + 1) % fb.ring.length];
          walls.wall(a, b, fb.h, hex(fb.base));
        }
        polygonFlat(walls, fb.ring, fb.h, fb.roof);
      }
      const wallMesh = walls.build(this.matBuilding);
      if (wallMesh) { wallMesh.castShadow = true; wallMesh.receiveShadow = true; group.add(wallMesh); }
    }

    // Arbres instanciés (tronc + feuillage)
    if (treePts.length) {
      const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 2.2, 6),
        new THREE.MeshLambertMaterial({ color: 0x6b4a33 }), treePts.length);
      const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.9, 0),
        new THREE.MeshLambertMaterial({ color: 0x4e8a3d, flatShading: true }), treePts.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      treePts.forEach(([x, z], i) => {
        const s = 0.8 + hash(i * 13 + cx) * 0.7;
        e.set(0, hash(i) * 6.28, 0); q.setFromEuler(e);
        m.compose(new THREE.Vector3(x, 1.1 * s, z), q, new THREE.Vector3(s, s, s));
        trunk.setMatrixAt(i, m);
        m.compose(new THREE.Vector3(x, (2.2 + 1.6) * s, z), q, new THREE.Vector3(s, s * 1.15, s));
        leaf.setMatrixAt(i, m);
        colliders.push({ circle: true, x, z, r: 0.35, y: 0, h: 4 });
      });
      leaf.castShadow = true;
      group.add(trunk, leaf);
    }
    // Lampadaires instanciés
    if (lampPts.length) {
      const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, 5.5, 6),
        new THREE.MeshLambertMaterial({ color: 0x555c66 }), lampPts.length);
      const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xfff2c4 }), lampPts.length);
      const m = new THREE.Matrix4();
      lampPts.forEach(([x, z], i) => {
        m.makeTranslation(x, 2.75, z); pole.setMatrixAt(i, m);
        m.makeTranslation(x, 5.6, z); head.setMatrixAt(i, m);
      });
      group.add(pole, head);
    }

    this.scene.add(group);
    const chunk = { group, colliders, roadSegs, ids, cx, cz, disposeBuildings, buildingCounts };
    this.chunks.set(key, chunk);
    this.roadSegs.push(...roadSegs);
    this.stats.chunks = this.chunks.size;
    this.stats.buildings += nBuildings; this.stats.roads += nRoads;
    this.rebuildColliders();
    console.log('[OWD] chunk', key, 'bâtiments', nBuildings, 'routes', nRoads,
      'arbres', treePts.length, 'lampadaires', lampPts.length);
  }

  ribbon(builder, pts, width, y, color) {
    const half = width / 2;
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const pPrev = pts[Math.max(0, i - 1)], pNext = pts[Math.min(pts.length - 1, i + 1)];
      let dx = pNext[0] - pPrev[0], dz = pNext[1] - pPrev[1];
      const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      left.push([p[0] - dz * half, y, p[1] + dx * half]);
      right.push([p[0] + dz * half, y, p[1] - dx * half]);
    }
    for (let i = 0; i < pts.length - 1; i++)
      builder.quad(left[i], right[i], right[i + 1], left[i + 1], color);
  }

  dashes(builder, pts, y) {
    const color = hex(0xf2f2ea);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az); if (len < 4) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let s = 1.5; s + 3 < len; s += 9) {
        const x1 = ax + dx * s, z1 = az + dz * s, x2 = ax + dx * (s + 3), z2 = az + dz * (s + 3);
        builder.quad([x1 - dz * 0.09, y, z1 + dx * 0.09], [x1 + dz * 0.09, y, z1 - dx * 0.09],
                     [x2 + dz * 0.09, y, z2 - dx * 0.09], [x2 - dz * 0.09, y, z2 + dx * 0.09], color);
      }
    }
  }

  unloadChunk(key, chunk) {
    this.scene.remove(chunk.group);
    if (chunk.disposeBuildings) chunk.disposeBuildings();
    chunk.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    for (const id of chunk.ids) this.seen.delete(id);
    this.chunks.delete(key);
    this.roadSegs = this.roadSegs.filter(s => !chunk.roadSegs.includes(s));
    this.stats.chunks = this.chunks.size;
    this.rebuildColliders();
    console.log('[OWD] chunk déchargé', key);
  }

  rebuildColliders() {
    const list = [];
    for (const ch of this.chunks.values()) list.push(...ch.colliders);
    const grid = new Map(), cell = 40;
    list.forEach((b, idx) => {
      const minX = b.circle ? b.x - b.r : b.seg ? Math.min(b.x1, b.x2) - 1 : b.minX;
      const maxX = b.circle ? b.x + b.r : b.seg ? Math.max(b.x1, b.x2) + 1 : b.maxX;
      const minZ = b.circle ? b.z - b.r : b.seg ? Math.min(b.z1, b.z2) - 1 : b.minZ;
      const maxZ = b.circle ? b.z + b.r : b.seg ? Math.max(b.z1, b.z2) + 1 : b.maxZ;
      for (let gx = Math.floor(minX / cell); gx <= Math.floor(maxX / cell); gx++)
        for (let gz = Math.floor(minZ / cell); gz <= Math.floor(maxZ / cell); gz++) {
          const k = gx + ',' + gz;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(idx);
        }
    });
    this.colliders = { grid, list, cell };
  }

  // Route carrossable la plus proche d'un point local
  nearestRoad(x, z, maxDist = 400) {
    let best = null;
    for (const s of this.roadSegs) {
      if (!s.drivable) continue;
      const vx = s.x2 - s.x1, vz = s.z2 - s.z1;
      const len2 = vx * vx + vz * vz; if (!len2) continue;
      const t = Math.max(0, Math.min(1, ((x - s.x1) * vx + (z - s.z1) * vz) / len2));
      const px = s.x1 + vx * t, pz = s.z1 + vz * t;
      const d = Math.hypot(x - px, z - pz);
      const score = d - s.width * 3; // une vraie rue un peu plus loin vaut mieux qu'une ruelle
      if (d < maxDist && (!best || score < best.score))
        best = { x: px, z: pz, d, score, seg: s, heading: Math.atan2(-vz, vx) };
    }
    return best;
  }

  dispose() {
    for (const [key, ch] of [...this.chunks]) this.unloadChunk(key, ch);
    this.scene.remove(this.ground);
    this.queue.length = 0;
  }
}
