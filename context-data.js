// Données découpées en 3 morceaux pour publication par lots.
// Après évaluation, les morceaux texte sont libérés (mémoire iPhone).
for(let i=1;i<=3;i++)document.write('<script src="context-data.js.part'+i+'.js"><\/script>');
document.write('<script>eval(window.__PMD_PARTS["context-data.js"].join(""));delete window.__PMD_PARTS["context-data.js"];<\/script>');
