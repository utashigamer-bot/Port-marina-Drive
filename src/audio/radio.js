// Radio coupée dans Port Marina Drive : les morceaux d'origine n'étaient pas
// librement réutilisables. Ce module garde seulement le contexte audio partagé
// pour les bruitages du jeu, sans aucune musique ni dépendance externe.
export const TRACKS = [];
export const SESSANTA_BY = '';
export const STATIONS = [{ id: 'off', name: 'Radio coupée', sub: ['Radio coupée', 'Radio coupée'], tracks: [] }];
export function stationPicker() { return STATIONS[0]; }
let instance = null;
export const getRadio = () => instance;
export function createRadio() {
  if (instance) return instance;
  let ctx = null;
  const ensure = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } if (ctx?.state === 'suspended') ctx.resume(); };
  addEventListener('pointerdown', ensure); addEventListener('keydown', ensure);
  instance = { get context() { return ctx; }, sfxVolume: 0.32 /* Port Marina Drive : ambiance d'origine baissée, elle était désagréable au lancement ; la musique douce est dans bmw-sound.js */, duck: 1, heard: false, view: null, spectrum: () => null, toggle() {}, next() {}, prev() {}, setStation() {}, setVolume() {} };
  return instance;
}
export default createRadio;
