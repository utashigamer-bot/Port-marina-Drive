// Profil téléphone (demandé par Léo-Paul le 1er janvier 2027 après test iPhone 11 :
// « sur téléphone, jeu beaucoup plus optimisé, ça lag trop »). Téléphone uniquement :
// écran tactile sans survol et petit côté <= 520 px CSS. Un PC, même tactile grand
// écran, garde le profil complet. ?touch force le profil (tests).
const q = typeof location === 'object' ? new URLSearchParams(location.search) : new URLSearchParams();
const coarse = typeof matchMedia === 'function' &&
  (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches));
export const PHONE = q.has('touch') || (coarse && Math.min(innerWidth, innerHeight) <= 520);
if (PHONE && typeof document === 'object') document.documentElement.classList.add('pmd-phone');
