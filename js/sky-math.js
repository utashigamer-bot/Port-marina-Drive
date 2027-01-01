export function sunDirection(elevation = 32, azimuth = 35) {
  const e = elevation * Math.PI / 180, a = azimuth * Math.PI / 180;
  return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
}
export function skyColors(y, sunDot, clouds = 0, sunY = 0.4) {
  const clamp = x => Math.max(0, Math.min(1, x));
  const t = Math.pow(clamp(y), 0.55);
  const day = clamp((sunY + 0.12) / 0.24);
  const horizon = [0.035 + (0.62 - 0.035) * day, 0.055 + (0.78 - 0.055) * day, 0.105 + (0.94 - 0.105) * day];
  const zenith = [0.006 + (0.08 - 0.006) * day, 0.014 + (0.30 - 0.014) * day, 0.045 + (0.72 - 0.045) * day];
  const ground = [0.012, 0.018, 0.032];
  if (y < 0) return ground.map((v, i) => v + (horizon[i] - v) * Math.exp(y * 12));
  const glow = Math.pow(clamp(sunDot), 32) * 0.45 * day;
  const disk = Math.pow(clamp(sunDot), 1800) * 12 * day;
  return horizon.map((v, i) => {
    const base = v + (zenith[i] - v) * t + glow * [1, 0.7, 0.36][i];
    const cloudMix = clouds * 0.68 * day;
    return base * (1 - cloudMix) + [0.95, 0.86, 0.72][i] * cloudMix + disk;
  });
}
