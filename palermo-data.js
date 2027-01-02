// Données découpées en 4 morceaux pour publication par lots.
// Après évaluation, les morceaux texte (~5,6 Mo) sont libérés : ils restaient
// en mémoire toute la partie et pesaient sur l'iPhone (rechargements à grande vitesse).
for(let i=1;i<=4;i++)document.write('<script src="palermo-data.js.part'+i+'.js"><\/script>');
document.write('<script>eval(window.__PMD_PARTS["palermo-data.js"].join(""));delete window.__PMD_PARTS["palermo-data.js"];<\/script>');
