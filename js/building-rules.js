export function seedOf(id) {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function metres(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const s = String(value).trim().replace(',', '.');
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(?:m|meters?|metres?)?$/i);
  if (!m) return null;
  const n = Number(m[1]);
  return n > 0 && n <= 1200 ? n : null;
}
export function buildingSpec(tags = {}, id = '') {
  const seed = seedOf(id);
  const levels = metres(tags['building:levels']);
  const industrial = ['industrial','warehouse','retail','commercial'].includes(tags.building);
  const height = metres(tags.height) ?? (levels ? levels * 3.1 : industrial ? 6 + seed % 4 : 5.8 + (seed % 4) * 2.8);
  const roof = Math.min(height * 0.4, metres(tags['roof:height']) ?? (tags['roof:shape'] === 'gabled' ? 2 : 0));
  const wall = Math.max(0.5, height - roof);
  const known = ['brick','concrete','stone','glass','plaster','wood'];
  const materials = ['brick','plaster','plaster','concrete','stone'];
  const material = known.includes(tags['building:material']) ? tags['building:material'] : materials[seed % materials.length];
  const colors = {brick:0x9b5840, concrete:0xa5a29a, stone:0xb6a58c, glass:0x678e9b, plaster:0xd9c7a6, wood:0x926b49};
  return {height, wall, roof, material, color:colors[material], floors:Math.max(1, Math.min(100, Math.round(levels ?? wall / 3.1))), gabled:tags['roof:shape'] === 'gabled' && roof > 0, industrial, seed};
}
export function signedArea(ring) {
  let a = 0;
  for (let i=0; i<ring.length; i++) {
    const p=ring[i], q=ring[(i+1)%ring.length];
    a += p[0]*q[1]-q[0]*p[1];
  }
  return a/2;
}
export function cleanRing(ring) {
  if (!Array.isArray(ring)) return [];
  const out=[];
  for (const p of ring) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return [];
    const prev=out.at(-1);
    if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) out.push([p[0],p[1]]);
  }
  if (out.length > 1 && out[0][0] === out.at(-1)[0] && out[0][1] === out.at(-1)[1]) out.pop();
  return out.length >= 3 && Math.abs(signedArea(out)) > 0.01 ? out : [];
}
