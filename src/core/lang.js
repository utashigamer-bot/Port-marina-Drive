// Port Marina Drive : interface en français uniquement.
// Le moteur d'origine prévoit des paires [sicilien, anglais] ; on utilise
// toujours le second emplacement, et les interfaces visibles sont celles
// de Jarvis (src/jarvis-bmw.js), en français. Aucun choix de langue exposé.
const cur = 'en';
document.documentElement.lang = 'fr';
export const getLang = () => cur;
export const li = () => 1;
export const T = (it, en) => en;
export const one = pair => pair[1];
export function setLang() { /* français uniquement */ }
export const onLang = fn => addEventListener('pd-lang', fn);
