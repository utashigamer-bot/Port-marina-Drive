// Terrain sampler — grille locale issue du MNT Copernicus GLO-90 via Open-Meteo.
// La donnée brute reste en mètres au-dessus du niveau moyen de la mer.
export const ELEVATION_SEGMENTS = 6; // 7 x 7 = 49 points, sous la limite de 100 points/API.
export const ELEVATION_GRID_SIZE = 500;

export function makeElevationCoordinates(geo, cx, cz, segments = ELEVATION_SEGMENTS, size = ELEVATION_GRID_SIZE) {
  const originX = cx * size;
  const originZ = cz * size;
  const coords = [];
  for (let j = 0; j <= segments; j++) {
    for (let i = 0; i <= segments; i++) {
      const x = originX + (i / segments) * size;
      const z = originZ + (j / segments) * size;
      const gps = geo.toGPS(x, z);
      coords.push({ x, z, lat: gps.lat, lon: gps.lon });
    }
  }
  return { originX, originZ, size, segments, coords };
}

export function flatElevationGrid(cx, cz, elevation = 0, segments = ELEVATION_SEGMENTS, size = ELEVATION_GRID_SIZE) {
  return {
    originX: cx * size,
    originZ: cz * size,
    size,
    segments,
    elevations: Array((segments + 1) ** 2).fill(Number.isFinite(elevation) ? elevation : 0),
    available: false,
  };
}

export function sampleElevationGrid(grid, x, z) {
  if (!grid || !Array.isArray(grid.elevations) || !grid.elevations.length) return 0;
  const n = grid.segments + 1;
  const u = Math.max(0, Math.min(1, (x - grid.originX) / grid.size)) * grid.segments;
  const v = Math.max(0, Math.min(1, (z - grid.originZ) / grid.size)) * grid.segments;
  const x0 = Math.min(grid.segments - 1, Math.floor(u));
  const z0 = Math.min(grid.segments - 1, Math.floor(v));
  const x1 = Math.min(grid.segments, x0 + 1);
  const z1 = Math.min(grid.segments, z0 + 1);
  const tx = u - x0, tz = v - z0;
  const at = (ix, iz) => {
    const value = grid.elevations[iz * n + ix];
    return Number.isFinite(value) ? value : 0;
  };
  const a = at(x0, z0) * (1 - tx) + at(x1, z0) * tx;
  const b = at(x0, z1) * (1 - tx) + at(x1, z1) * tx;
  return a * (1 - tz) + b * tz;
}

export function isValidElevationResponse(data, expectedCount) {
  return Array.isArray(data?.elevation) && data.elevation.length === expectedCount &&
    data.elevation.some(value => Number.isFinite(value));
}
