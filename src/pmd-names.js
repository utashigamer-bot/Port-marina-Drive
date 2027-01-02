// Port Marina Drive — noms inventés affichés au joueur (2027-01-02, demande de Léo-Paul).
// La ville fictive s'appelle Port Marina : quartiers, lieux, rues, panneaux et destinations
// affichés portent des noms inventés, cohérents, en français côtier. Les données internes
// (index, coordonnées, clés, noms OSM d'origine dans les fichiers de données) ne changent pas :
// ce module ne sert qu'à l'affichage, appliqué aux endroits qui montrent un nom au joueur.
// Les crédits légaux (Palermo Drive, © OpenStreetMap contributors, sources des données)
// restent tels quels là où ils sont obligatoires : ils ne passent pas par ce module.
//
//   pmdPlace(nom)  un nom de lieu/quartier/rue -> son nom inventé (déterministe, mis en cache)
//   pmdText(texte) remplace les noms réels connus dans une phrase (titre d'événement, destination)
//   pmdRef(ref)    un numéro de route affiché sur panneau -> numéro inventé

export const PMD_CITY = 'Port Marina';

// Quartiers, villes voisines, lieux et destinations connus : nom d'origine -> nom inventé.
const PLACES = {
  'Palermo': PMD_CITY, 'Palerme': PMD_CITY, 'Palermo Circonvallazione': 'Port Marina rocade',
  // quartiers (QUARTIERI de src/main.js, NAMES de src/city/danger-data.js)
  'Albergheria': 'Quartier des Halles', 'Il Capo': 'Cap-Marchand', 'Kalsa': 'La Vieille Cale',
  'La Loggia': 'La Loge du Port', 'Olivuzza': 'Les Oliviers', 'Zisa': 'Zéphyr', 'Noce': 'Les Noyers',
  'Altarello': 'Hauterive', 'Baida': 'Baie-Claire', 'Boccadifalco': 'Val-Faucon', 'Borgo Nuovo': 'Bourg-Neuf',
  'Bellolampo': 'Lampemont', 'Passo di Rigano': 'Col des Pins', 'Uditore': 'Valdore', 'Cruillas': 'Croix-Haute',
  'Inserra': 'Serremont', 'Quartiere Matteotti': 'Quartier des Ateliers', 'Resuttana': 'La Pinède',
  'San Lorenzo': 'Les Laurentins', 'Patti': 'Les Pâtis', 'Pallavicino': 'Val-Pallier', 'Cardillo': 'Les Chardons',
  'Zen': 'Les Tours du Nord', 'ZEN': 'Les Tours du Nord', 'Tommaso Natale': 'Val-Noël',
  'Sferracavallo': 'Anse des Chevaux', 'Partanna': 'Val-Partane', 'Mondello': 'Marina-Plage',
  'Valdesi': 'Val-des-Vagues', 'Addaura': "L'Aurore", 'Vergine Maria': 'Marie-des-Flots',
  'Arenella': 'Sablonnière', 'Acquasanta': 'Eau-Claire', 'Villaggio Santa Rosalia': 'Sainte-Rose-des-Collines',
  'Pagliarelli': 'Les Paillères', 'Villagrazia': 'Val-Grâce', 'Molara': 'Moulinard', 'Falsomiele': 'Val-du-Miel',
  'Chiavelli': 'Clavière', 'Guadagna': 'La Gagne', 'Settecannoli': 'Sept-Fontaines', 'Romagnolo': 'Les Romarins',
  'Brancaccio': 'Les Branches', 'Ciaculli': 'Les Citronniers', 'Roccella': 'Rocherelle', 'Bandita': 'La Bannière',
  'Acqua dei Corsari': 'Anse des Corsaires', 'Pomara': 'Pommeraie', 'Croce Verde': 'Croix-Verte',
  'Monte Pellegrino': 'Mont-Pèlerin', 'Parco della Favorita': 'Parc de la Marina', 'La Favorita': 'Parc de la Marina',
  'Politeama / Libertà': 'Quartier du Théâtre', 'Politeama': 'Quartier du Théâtre',
  'CEP': 'Cité des Cèdres', 'Cep': 'Cité des Cèdres', 'Sampolo': 'Val-Sampol', 'Sperone': "L'Éperon", 'Bonagia': 'Bonne-Baie', 'Borgo Vecchio': 'Vieux-Bourg',
  'Malaspina': 'Épineville', 'Santa Maria di Gesù': 'Sainte-Marie-des-Oliviers',
  'Corso dei Mille': 'Cours des Mille-Fleurs', 'Oreto': 'Rivière Aurelle', 'Montegrappa': 'Mont-des-Vignes',
  'Cuba - Calatafimi': 'La Coupole – Valmont', 'Villa Tasca': 'Villa des Pins', 'Mezzomonreale': 'Mi-Côte',
  'Quattro Camere': 'Les Quatre-Maisons', 'Terrasanta': 'Terre-Claire', 'Serradifalco': 'Serre-Faucon',
  'Leonardo da Vinci': 'Avenue des Inventeurs', 'Principe di Palagonia': 'Val-Palagon',
  'Villa Sperlinga': 'Villa des Perles', 'Villabianca': 'Ville-Blanche', 'Notarbartolo': 'Val-Notar', 'Cantieri': 'Chantiers Navals',
  'San Giovanni Apostolo': 'Saint-Jean-des-Flots', 'Ballarò': 'Grand Marché', 'Vucciria': 'Marché aux Poissons',
  // villes voisines (TOWNS_LL de src/city/districts.js, panneaux autoroute)
  'Isola delle Femmine': 'Port-des-Dames', 'Monreale': 'Hautmont', 'Villabate': 'Ville-Basse',
  'Belmonte Mezzagno': 'Bellemont', 'Capaci': 'Cap-Azur', 'Carini': 'Carinval',
  'Catania': 'Valmira', 'Messina': 'Port-du-Détroit', 'Agrigento': 'Agrival',
  'Mazara del Vallo': 'Mazaval', 'Mazara V.': 'Mazaval', 'Trapani': 'Tremont-sur-Mer',
  'aeroporto Falcone-Borsellino': 'aéroport de Port Marina', 'Ospedale Cervello': 'Hôpital Sainte-Marine',
  'porto': 'port',
  // lieux de départ et repères (SPOTS de src/main.js, D.labels)
  'Quattro Canti': 'Carrefour des Quatre-Vents', 'Teatro Massimo': 'Grand Théâtre de la Marina',
  'Cattedrale': 'Cathédrale Sainte-Marine', 'Palazzo dei Normanni': 'Palais des Ducs',
  'Piazza Pretoria': 'Place de la Fontaine', 'La Cala': 'Vieux Port', 'Stazione Centrale': 'Gare Centrale',
  'Piazza Marina': 'Place de la Marina', 'Mercato del Capo': 'Marché du Cap',
  'Piazza Bellini': 'Place des Musiciens', 'Piazza San Domenico': 'Place des Prêcheurs',
  'Via della Libertà': 'Avenue de la Marina', 'Porta Felice e Foro Italico': 'Porte du Port et Promenade du Front de Mer',
  'Porta Felice': 'Porte du Port', 'Foro Italico': 'Promenade du Front de Mer',
  'Stadio Renzo Barbera': 'Stade de la Marina', 'Palazzina Cinese': 'Pavillon Chinois',
  'Santuario di Santa Rosalia': 'Sanctuaire Sainte-Rose', 'Castello Utveggio': 'Château du Mont-Pèlerin',
  'Castello della Zisa': "Château d'Azur", 'La Cuba': 'La Coupole',
  'Villa Giulia e Orto Botanico': 'Jardins de la Marina et Jardin Botanique', 'Orto Botanico': 'Jardin Botanique',
  "Ponte dell'Ammiraglio": "Pont de l'Amiral", 'Tonnara Florio': 'Ancienne Thonerie',
  'Giardino Inglese': 'Jardin des Palmiers', 'Fiera del Mediterraneo': 'Parc des Expositions',
  'Piazza Leoni': 'Place des Lions', 'Piazza Sant\'Anna': 'Place Sainte-Anne',
  'Stazione Notarbartolo': 'Gare des Pins', 'Piazza Ballarò': 'Place du Grand Marché',
  'Piazza Noce': 'Place des Noyers', 'Ponte Corleone': 'Pont du Val',
  'Discarica di Bellolampo': 'Décharge de Lampemont', 'Albero Falcone': 'Arbre du Souvenir',
  "Ulivo di via D'Amelio": 'Olivier du Souvenir', 'Università': 'Université de Port Marina',
  'Piazza Magione': 'Place des Chevaliers', 'Palasport Fondo Patti': 'Palais des Sports des Pâtis',
  'Castello di Maredolce': 'Château de la Douce Mer', 'Catacombe dei Cappuccini': 'Catacombes des Capucins',
  'Ucciardone': 'Prison du Port', 'Porta Nuova': 'Porte Neuve', 'Piazza Croce dei Vespri': 'Place de la Croix',
  'Piazza San Lorenzo': 'Place des Laurentins',
  'archivio storico': 'Archives de la ville', 'Calamida': 'Atelier des Voiles', 'YooRoom': 'Résidence du Port',
  '38 Aira Hotels': 'Hôtel des Brumes', 'Pronto soccorso': 'Urgences', 'Questura': 'Commissariat central',
  'Tribunale': 'Tribunal', 'la piazza': 'la place', 'il porticciolo': 'le petit port',
  'la strada di servizio': 'la route de service', 'ingresso Favorita': 'entrée du Parc de la Marina',
  // rues connues affichées (HUD, départs, destinations)
  'Via Roma': 'Rue du Centre', 'Corso Vittorio Emanuele': 'Cours du Port', 'Via Maqueda': 'Rue des Quatre-Vents',
  'Viale Regione Siciliana': 'Avenue de la Rocade', 'Viale delle Scienze': 'Avenue des Sciences',
  'Corso Calatafimi': 'Cours de Valmont', 'Via Dante': 'Rue des Poètes',
};

// Types de voie / de lieu : préfixe d'origine -> préfixe français. Le nom propre qui suit
// est remplacé par un épithète côtier inventé, choisi de façon déterministe (hash du nom
// d'origine) : la même rue garde toujours le même nom inventé, partout où elle s'affiche.
const TYPES = {
  'Via': 'Rue', 'Viale': 'Avenue', 'Corso': 'Cours', 'Piazza': 'Place', 'Largo': 'Placette',
  'Lungomare': 'Quai', 'Ponte': 'Pont', 'Strada': 'Route', 'Salita': 'Montée', 'Discesa': 'Descente',
  'Vicolo': 'Ruelle', 'Cortile': 'Cour', 'Passaggio': 'Passage', 'Rotonda': 'Rond-point',
  'Autostrada': 'Autoroute', 'Circonvallazione': 'Rocade', 'Traversa': 'Traverse', 'Scalinata': 'Escaliers',
  'Belvedere': 'Belvédère', 'Molo': 'Môle', 'Banchina': 'Quai', 'Foro': 'Promenade', 'Giardino': 'Jardin',
  'Parco': 'Parc', 'Villa': 'Villa', 'Castello': 'Château', 'Chiesa': 'Église', 'Basilica': 'Basilique',
  'Cattedrale': 'Cathédrale', 'Santuario': 'Sanctuaire', 'Monastero': 'Monastère', 'Convento': 'Couvent',
  'Oratorio': 'Oratoire', 'Cappella': 'Chapelle', 'Palazzo': 'Palais', 'Teatro': 'Théâtre', 'Museo': 'Musée',
  'Stazione': 'Gare', 'Mercato': 'Marché', 'Ospedale': 'Hôpital', 'Scuola': 'École', 'Liceo': 'Lycée',
  'Istituto': 'Institut', 'Dipartimento': 'Département', 'Facoltà': 'Faculté', 'Edificio': 'Bâtiment',
  'Tribunale': 'Tribunal', 'Questura': 'Commissariat', 'Banca': 'Banque', 'Hotel': 'Hôtel',
  'Porta': 'Porte', 'Torre': 'Tour', 'Fontana': 'Fontaine', 'Catacombe': 'Catacombes', 'Stadio': 'Stade',
  'Università': 'Université', 'Biblioteca': 'Bibliothèque', 'Conservatorio': 'Conservatoire',
  'Caserma': 'Caserne', 'Mensa': 'Cantine', 'Pensionato': 'Résidence', 'Residenza': 'Résidence',
  'Parrocchia': 'Paroisse', 'Dogana': 'Douane', 'Faro': 'Phare', 'Spiaggia': 'Plage', 'Baia': 'Baie',
  'Isola': 'Île', 'Fiume': 'Rivière', 'Lago': 'Lac', 'Valle': 'Val', 'Colle': 'Colline', 'Piano': 'Plaine',
  'Contrada': 'Hameau', 'Frazione': 'Hameau', 'Villaggio': 'Village', 'Borgo': 'Bourg',
  'Quartiere': 'Quartier', 'Centro': 'Centre', 'Zona': 'Zone', 'Campo': 'Champ', 'Bosco': 'Bois',
  'Pineta': 'Pinède', 'Masseria': 'Ferme', 'Tonnara': 'Thonerie', 'Salina': 'Saline',
  'Cimitero': 'Cimetière', 'Carcere': 'Prison', 'Clinica': 'Clinique', 'Farmacia': 'Pharmacie',
  'Ufficio': 'Bureau', 'Monte': 'Mont', 'Porto': 'Port', 'Santa': 'Sainte', 'San': 'Saint', 'Santo': 'Saint',
  "Sant'": 'Saint-', 'Grand Hotel': 'Grand Hôtel', 'Ex-Collegio': 'Ancien Collège', 'Collegio': 'Collège',
  'ex chiesa': 'Ancienne église', 'ex convento': 'Ancien couvent', 'Liceo Scientifico Statale': 'Lycée',
  'Liceo Classico': 'Lycée', 'Scuola Elementare': 'École', 'Istituto Comprensivo Statale': 'Collège',
};
const TYPE_KEYS = Object.keys(TYPES).sort((a, b) => b.length - a.length);

const CORES = ['des Mouettes', 'du Phare', 'des Oliviers', 'des Pins', 'de la Marina', 'du Port',
  'des Brumes', "de l'Aurore", 'du Couchant', 'des Vagues', 'de la Cale', 'des Pêcheurs', 'du Marché',
  'des Halles', 'de la Fontaine', 'des Citronniers', 'des Orangers', 'du Jardin', 'des Palmiers',
  'de la Promenade', 'du Front de Mer', 'des Voiliers', "de l'Ancre", 'du Môle', 'des Dunes',
  'de la Plage', 'du Sémaphore', 'des Goélands', 'de la Tourelle', 'du Belvédère', 'des Amandiers',
  'du Figuier', 'des Lauriers', 'de la Roseraie', 'du Vent', 'des Alizés', 'de la Marée', 'du Large',
  'des Écumes', 'de la Houle'];
const MODS = ['', '', '', ' du Nord', ' du Sud', " de l'Est", " de l'Ouest", ' du Haut', ' du Bas',
  " d'Azur", " d'Or", ' des Flots'];

const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const epithet = s => { const h = hash(s); return CORES[h % CORES.length] + MODS[(h >>> 8) % MODS.length]; };

const cache = new Map();
export function pmdPlace(name) {
  if (!name || typeof name !== 'string') return name || '';
  const hit = cache.get(name); if (hit !== undefined) return hit;
  const out = rename(name.trim());
  cache.set(name, out);
  return out;
}
function rename(n) {
  if (PLACES[n]) return PLACES[n];
  const par = n.match(/^(.*?)\s*\(([^()]*)\)\s*$/);   // « Mondello (la piazza) », « Via X (Monte Pellegrino) »
  if (par) return rename(par[1]) + ' (' + rename(par[2]) + ')';
  for (const sep of [' / ', ' - ', ' e ']) {
    const i = n.indexOf(sep);
    if (i > 0) return rename(n.slice(0, i)) + (sep === ' e ' ? ' et ' : sep) + rename(n.slice(i + sep.length));
  }
  for (const t of TYPE_KEYS) {
    if (n === t) return TYPES[t];
    if (n.startsWith(t + ' ') || (t.endsWith("'") && n.startsWith(t))) {
      const rest = n.slice(t.length).trim();
      if (!rest) return TYPES[t];
      if (/^\d+$/.test(rest)) return TYPES[t] + ' ' + rest;              // « Edificio 4 » -> « Bâtiment 4 »
      const known = PLACES[rest] || PLACES[rest.replace(/^(di|della|del|delle|dei|degli|dello|de|da)\s+/i, '')];
      if (known) return TYPES[t] + (TYPES[t].endsWith('-') ? '' : ' ') + known;   // « Piazza Mondello » -> « Place Marina-Plage »
      return TYPES[t] + (TYPES[t].endsWith('-') ? '' : ' ') + epithet(n);
    }
  }
  return pmdText(n);   // inconnu : on ne remplace que les noms réels connus dans la phrase
}

// Remplace les noms réels connus dans un texte affiché (destination, titre d'événement…),
// sans toucher au reste de la phrase. Du plus long au plus court pour éviter les recouvrements.
const TEXT_KEYS = Object.keys(PLACES).filter(k => k.length > 3).sort((a, b) => b.length - a.length);
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TEXT_RE = new RegExp('(' + TEXT_KEYS.map(escRe).join('|') + ')', 'gu');
const WORD = /[\p{L}\p{N}]/u;
export function pmdText(s) {
  if (!s || typeof s !== 'string') return s || '';
  // bornes de mot vérifiées à la main : pas de lookbehind (Safari ancien sur iPhone)
  return s.replace(TEXT_RE, (m, _g, off, whole) =>
    (off > 0 && WORD.test(whole[off - 1])) || (off + m.length < whole.length && WORD.test(whole[off + m.length])) ? m : PLACES[m]);
}

// Arrêt de tram : souvent un nom propre nu (« Notarbartolo », « Einstein »). Nom inventé
// déterministe, sans article, pour tenir sur le panneau de l'arrêt.
export function pmdStop(name) {
  const mapped = pmdPlace(name);
  if (mapped !== name) return mapped;
  const e = epithet(name).replace(/^(des|du|de la|de l')\s*/, '');
  return e.charAt(0).toUpperCase() + e.slice(1);
}

// Numéros de route sur les panneaux directionnels : inventés, cohérents avec Port Marina.
const REFS = { 'A19': 'M1', 'A20': 'M2', 'A29': 'M3', 'SS121': 'D121', 'SS189': 'D189' };
export const pmdRef = r => REFS[r] || r;
