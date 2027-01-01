// Données découpées en 4 morceaux pour publication par lots.
for(let i=1;i<=4;i++)document.write('<script src="palermo-data.js.part'+i+'.js"><\/script>');
document.write('<script>eval(window.__PMD_PARTS['+"\"palermo-data.js\""+'].join(""))<\/script>');
