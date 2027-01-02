// Sons de voiture de BMW Drive (le jeu de Léo-Paul), repris tels quels :
// profils et paramètres de synthèse WebAudio de ~/workspace/homeforge3d/index.html.
// Aucun échantillon, aucun enregistrement BMW. Remplace les sons Palermo.
const SOUND_PROFILES={
  m2:{kind:'six',label:'6 cyl. S58 compact et rageur',cyl:6,idle:820,redline:7200,
    gears:8,gearScale:0.96,aggression:0.86,turbo:0.74,bright:0.84,deep:0.62,
    pop:0.78,exhaust:0.95,intake:0.58,volume:0.97},
  m3:{kind:'six',label:'6 cyl. S58, boîte manuelle 6',cyl:6,idle:800,redline:7200,
    gears:6,gearScale:1.0,aggression:0.74,turbo:0.66,bright:0.72,deep:0.66,
    pop:0.55,exhaust:0.85,intake:0.52,volume:0.94},
  m4:{kind:'six',label:'6 cyl. S58, boîte manuelle 6',cyl:6,idle:815,redline:7200,
    gears:6,gearScale:0.99,aggression:0.78,turbo:0.68,bright:0.76,deep:0.64,
    pop:0.60,exhaust:0.88,intake:0.54,volume:0.95},
  m4c:{kind:'six',label:'6 cyl. S58 Competition, le plus rageur',cyl:6,idle:850,
    redline:7200,gears:8,gearScale:0.94,aggression:1.0,turbo:0.88,bright:0.96,
    deep:0.68,pop:1.0,exhaust:1.05,intake:0.66,volume:1.04},
  m5:{kind:'hybrid',label:'V8 hybride : grondement + électrique',cyl:8,idle:760,
    redline:7200,gears:8,gearScale:0.97,aggression:0.88,turbo:0.72,bright:0.70,
    deep:0.96,pop:0.66,exhaust:0.95,intake:0.50,electricAssist:0.38,volume:1.02},
  m8:{kind:'v8',label:'V8 biturbo grave et noble',cyl:8,idle:750,redline:7200,
    gears:8,gearScale:0.98,aggression:0.94,turbo:0.70,bright:0.78,deep:1.0,
    pop:0.82,exhaust:1.0,intake:0.52,volume:1.03},
  x5m:{kind:'v8',label:'V8 de SUV, très grave et massif',cyl:8,idle:730,redline:7200,
    gears:8,gearScale:1.02,aggression:0.80,turbo:0.64,bright:0.60,deep:1.08,
    pop:0.50,exhaust:0.92,intake:0.46,volume:1.03},
  x6m:{kind:'v8',label:'V8 de SUV coupé, plus sportif',cyl:8,idle:740,redline:7200,
    gears:8,gearScale:1.0,aggression:0.86,turbo:0.68,bright:0.68,deep:1.04,
    pop:0.62,exhaust:0.96,intake:0.50,volume:1.02},
  xm:{kind:'hybrid',label:'V8 hybride rechargeable, très grave',cyl:8,idle:720,
    redline:7200,gears:8,gearScale:1.03,aggression:0.90,turbo:0.66,bright:0.64,
    deep:1.10,pop:0.70,exhaust:0.98,intake:0.48,electricAssist:0.52,volume:1.05},
  i4:{kind:'ev',label:'Électrique grave et futuriste',cyl:0,idle:0,redline:0,
    gears:1,gearScale:1,aggression:0.72,turbo:0,bright:0.55,deep:0.62,
    pop:0,exhaust:0,intake:0,evBase:82,evSweep:520,volume:0.9},
  ix:{kind:'ev',label:'Électrique grave et spatial',cyl:0,idle:0,redline:0,
    gears:1,gearScale:1,aggression:0.80,turbo:0,bright:0.42,deep:0.95,
    pop:0,exhaust:0,intake:0,evBase:55,evSweep:380,volume:0.95}
};
function clamp01(v){return Math.max(0,Math.min(1,isFinite(v)?v:0));}
/* Paramètres sonores purs (testables en Node) : fréquences et gains finis
   pour chaque profil, à partir du régime, de la charge et de la conduite. */
function soundParamsFor(p,st){
  /* Synthèse GRAVE (correction « moucheron ») : train d'impulsions
     d'échappement à la fréquence d'allumage + harmoniques basses
     dominantes (1x/2x/3x), harmoniques hautes très atténuées, filtre
     passe-bas plafonné à 2,4 kHz, bruit d'échappement grave dominant,
     turbo en souffle filtré (plus de sifflement sinusoïdal aigu).
     Au ralenti : allumage ~40 Hz (6 cyl.) / ~50 Hz (V8), harmonique
     dominante perçue ~80-100 Hz, comme un vrai moteur au ralenti. */
  const rpm=clamp01(st.rpm),load=clamp01(st.load),
    speed=clamp01(st.speedFrac),slip=clamp01(st.slip||0);
  const boosting=!!st.boosting,braking=!!st.braking;
  const out={electric:p.kind==='ev',freqs:[],gains:[],
    windGain:0.10*Math.pow(speed,2.2),
    roadGain:0.09*Math.pow(speed,1.35),
    tireGain:Math.min(0.20,slip*0.20)*(0.35+0.65*speed),
    tireFreq:620+slip*380+speed*120,
    brakeGain:braking&&speed>0.04&&speed<0.75?0.004:0,
    brakeFreq:1750+p.bright*250,
    turboFreq:0,turboGain:0,intakeGain:0,exhaustGain:0,exhaustFreq:0,
    assistFreq:0,assistGain:0,filterFreq:700,engineGain:0.2,
    fundamental:0,pulse:0};
  if(out.electric){
    /* Électrique doux et grave : grondement bas + souffle, pas de sifflet. */
    const f=p.evBase+speed*p.evSweep+load*70+(boosting?90:0);
    out.fundamental=f;out.pulse=f;
    out.freqs=[f,f*0.5,f*1.5,f*2,f*2.5,f*3];
    const base=(0.075+load*0.16+(boosting?0.05:0))*p.volume;
    out.gains=[base*(0.75+p.deep*0.5),base*0.9,base*0.55,base*0.34,
      base*0.13*p.bright,base*0.05*p.bright];
    out.filterFreq=650+speed*1100+p.bright*300+(boosting?200:0);
    out.engineGain=0.52;
    out.intakeGain=0.004+speed*0.014+(boosting?0.022:0);
    out.exhaustGain=(0.012+speed*0.03+(boosting?0.03:0));
    out.exhaustFreq=120+speed*260;
    return out;
  }
  const actualRpm=p.idle+rpm*(p.redline-p.idle);
  const pulse=actualRpm/60*p.cyl/2; /* allumages par seconde (4 temps) */
  out.actualRpm=actualRpm;out.pulse=pulse;out.fundamental=pulse;
  /* osc 0 = train d'impulsions (onde custom) à `pulse`, osc 1 = sinus
     fondamental, puis harmoniques 2x/3x/4x/6x de plus en plus faibles. */
  out.freqs=[pulse,pulse,pulse*2,pulse*3,pulse*4,pulse*6];
  const drive=(0.20+load*0.34+p.aggression*0.04)*p.volume;
  const shape=p.cyl===8
    ?[1.30*p.deep,0.95*p.deep,0.80*p.deep,0.42,0.20*p.bright,0.07*p.bright]
    :[1.10,0.82*p.deep+0.25,0.88,0.50,0.24*p.bright,0.09*p.bright];
  out.gains=shape.map((g,i)=>drive*g*(i<3?1:0.35+rpm*0.55));
  out.filterFreq=Math.min(2400,380+rpm*(850+p.bright*650)
    +load*(260+p.aggression*340)+(boosting?180:0));
  out.engineGain=0.42+load*0.34+(boosting?0.05:0);
  /* Bruit d'échappement grave dominant (bruit brun passe-bas). */
  out.exhaustGain=(0.055+rpm*0.13+load*0.13+(boosting?0.10:0))*p.exhaust;
  out.exhaustFreq=140+rpm*420+p.bright*90+(boosting?160:0);
  out.intakeGain=(0.003+load*load*0.028*(0.4+rpm))*p.intake
    +(boosting?0.018:0);
  /* Turbo = souffle d'air filtré, jamais un sifflet aigu. */
  out.turboFreq=750+(rpm*0.5+load*0.5)*950+(boosting?350:0);
  out.turboGain=p.turbo*(Math.pow(load,1.6)*(0.004+rpm*0.028)
    +(boosting?0.035:0));
  if(p.electricAssist){
    out.assistFreq=180+speed*620+load*90+(boosting?110:0);
    out.assistGain=p.electricAssist*(0.008+load*0.022+(boosting?0.016:0));
  }
  return out;
}

let ctx=null,nodes=null,currentId=null;
export function bmwSoundStart(id){
  const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
  if(!ctx){
    ctx=new AC();
    const master=ctx.createGain(); master.gain.value=0;
    const comp=ctx.createDynamicsCompressor();
    comp.threshold.value=-16; comp.knee.value=18; comp.ratio.value=9;
    comp.attack.value=0.003; comp.release.value=0.18;
    master.connect(comp); comp.connect(ctx.destination);
    const filter=ctx.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=650; filter.Q.value=0.7;
    const engGain=ctx.createGain(); engGain.gain.value=0.4;
    filter.connect(engGain); engGain.connect(master);
    const oscs=[],gains=[];
    for(let i=0;i<6;i++){ const o=ctx.createOscillator(); o.type=i===0?'sawtooth':'sine';
      const g=ctx.createGain(); g.gain.value=0; o.connect(g); g.connect(filter); o.start(); oscs.push(o); gains.push(g); }
    // bruit échappement/turbo/pneus/vent : un buffer de bruit blanc filtré par canal
    const len=ctx.sampleRate*2, buf=ctx.createBuffer(1,len,ctx.sampleRate), d=buf.getChannelData(0);
    let brown=0; for(let i=0;i<len;i++){ const w=Math.random()*2-1; brown=(brown+0.02*w)/1.02; d[i]=brown*3.2; }
    const mkNoise=(type,freq)=>{ const s=ctx.createBufferSource(); s.buffer=buf; s.loop=true;
      const f=ctx.createBiquadFilter(); f.type=type; f.frequency.value=freq;
      const g=ctx.createGain(); g.gain.value=0; s.connect(f); f.connect(g); g.connect(master); s.start(); return {f,g}; };
    nodes={master,filter,engGain,oscs,gains,exhaust:mkNoise('lowpass',300),turbo:mkNoise('bandpass',1200),
      tire:mkNoise('bandpass',800),wind:mkNoise('lowpass',500)};
    // nature sous la voiture : feuilles et brise (bruit passe-bande qui respire lentement)
    const leaves=mkNoise('bandpass',2600); leaves.f.Q.value=0.45;
    const lfo=ctx.createOscillator(), lfoG=ctx.createGain();
    lfo.frequency.value=0.13; lfoG.gain.value=650; lfo.connect(lfoG); lfoG.connect(leaves.f.frequency); lfo.start();
    const breeze=mkNoise('lowpass',420);
    nodes.leaves=leaves; nodes.breeze=breeze; nodes.birdAt=0;
    nodes.comp=comp;
    // musique douce d'accueil : gain séparé, fondu indépendant du moteur
    const musicGain=ctx.createGain(); musicGain.gain.value=0;
    const musicFilter=ctx.createBiquadFilter(); musicFilter.type='lowpass'; musicFilter.frequency.value=2600;
    musicFilter.connect(musicGain); musicGain.connect(comp);
    nodes.musicGain=musicGain; nodes.musicFilter=musicFilter;
  }
  if(ctx.state==='suspended') ctx.resume();
  currentId=id;
}
export function bmwSoundUpdate(id,car,playing){
  if(!ctx||!nodes) return;
  const t=ctx.currentTime, p=SOUND_PROFILES[id]||SOUND_PROFILES.m4c;
  if(!playing||!car){ nodes.master.gain.setTargetAtTime(0,t,0.08); return; }
  // nature toujours présente en jeu, discrète, sous le moteur ; plus audible à pied / à l'arrêt
  const spd=Math.min(1,Math.abs(car.vf||0)/40);
  nodes.leaves.g.gain.setTargetAtTime(car.onFoot?0.030:0.016*(1-spd*0.55),t,0.4);
  nodes.breeze.g.gain.setTargetAtTime(car.onFoot?0.020:0.011*(1-spd*0.5),t,0.4);
  if(t>nodes.birdAt){ // petit chant d'oiseau de temps en temps, très discret
    nodes.birdAt=t+4+Math.random()*7;
    const o=ctx.createOscillator(),g=ctx.createGain(),f0=2400+Math.random()*900;
    o.type='sine'; o.frequency.setValueAtTime(f0,t);
    o.frequency.exponentialRampToValueAtTime(f0*1.35,t+0.09);
    o.frequency.exponentialRampToValueAtTime(f0*0.9,t+0.2);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(car.onFoot?0.012:0.006,t+0.04);
    g.gain.exponentialRampToValueAtTime(0.0001,t+0.24);
    o.connect(g); g.connect(nodes.master); o.start(t); o.stop(t+0.3);
  }
  if(car.onFoot){ nodes.master.gain.setTargetAtTime(0.55,t,0.1);
    nodes.engGain.gain.setTargetAtTime(0,t,0.08);
    nodes.gains.forEach(g=>g.gain.setTargetAtTime(0,t,0.08));
    nodes.exhaust.g.gain.setTargetAtTime(0,t,0.08); nodes.turbo.g.gain.setTargetAtTime(0,t,0.08);
    nodes.tire.g.gain.setTargetAtTime(0,t,0.08); nodes.wind.g.gain.setTargetAtTime(0,t,0.1);
    return; }
  const pr=soundParamsFor(p,{rpm:car.rpm??0.12,load:car.thr??0,speedFrac:Math.min(1,Math.abs(car.vf||0)/69.4),
    slip:Math.abs(car.slip||0),boosting:!!car.nosOn,braking:!!car.braking});
  nodes.master.gain.setTargetAtTime(0.55,t,0.1);
  nodes.filter.frequency.setTargetAtTime(pr.filterFreq,t,0.05);
  nodes.engGain.gain.setTargetAtTime(pr.engineGain*0.5,t,0.05);
  pr.freqs.forEach((f,i)=>{ nodes.oscs[i].frequency.setTargetAtTime(Math.max(20,f),t,0.03);
    nodes.gains[i].gain.setTargetAtTime((pr.gains[i]||0)*0.16,t,0.05); });
  nodes.exhaust.f.frequency.setTargetAtTime(pr.exhaustFreq,t,0.05);
  nodes.exhaust.g.gain.setTargetAtTime(pr.exhaustGain*0.5,t,0.05);
  nodes.turbo.f.frequency.setTargetAtTime(Math.max(200,pr.turboFreq),t,0.05);
  nodes.turbo.g.gain.setTargetAtTime(pr.turboGain*0.6,t,0.05);
  nodes.tire.f.frequency.setTargetAtTime(pr.tireFreq,t,0.05);
  nodes.tire.g.gain.setTargetAtTime(pr.tireGain*0.35,t,0.05);
  nodes.wind.g.gain.setTargetAtTime((pr.windGain+pr.roadGain)*0.4,t,0.1);
}
export function bmwHorn(){
  if(!ctx||!nodes) return; const t=ctx.currentTime;
  [370,466].forEach(f=>{ const o=ctx.createOscillator(),g=ctx.createGain();
    o.type='square'; o.frequency.value=f; g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(0.08,t+0.02); g.gain.exponentialRampToValueAtTime(0.0001,t+0.45);
    o.connect(g); g.connect(nodes.master); o.start(t); o.stop(t+0.5); });
}

/* ---- Musique douce d'accueil, 100 % synthétisée ici (aucun morceau,
   aucun droit) : nappe d'accords lente + arpège piano doux, progression
   La mineur 7 -> Fa majeur 7 -> Do majeur 7 -> Sol 6, volume bas.
   Écran chargement/accueil/pause seulement : fondu à zéro en conduite. */
const MUSIC_CHORDS=[
  {root:110.00, tones:[220.00,261.63,329.63,392.00]},  // Am7
  {root:87.31,  tones:[174.61,220.00,261.63,329.63]},  // Fmaj7
  {root:130.81, tones:[196.00,261.63,329.63,493.88]},  // Cmaj7
  {root:98.00,  tones:[196.00,246.94,293.66,329.63]},  // G6
];
const MUSIC_ARP=[0,1,2,3,2,1,2,3];
let musicOn=false, musicTimer=null, musicStep=0, musicNextT=0, musicNotes=0;
function musicNote(freq,t,dur,peak,type){
  const o=ctx.createOscillator(), g=ctx.createGain();
  o.type=type; o.frequency.value=freq;
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(peak,t+0.03);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g); g.connect(nodes.musicFilter);
  o.start(t); o.stop(t+dur+0.05); musicNotes++;
}
function musicSchedule(){
  if(!ctx||!nodes) return;
  // En conduite le gain est à zéro : ne pas créer d'oscillateurs pour rien
  // (travail périodique toutes les 0,55 s, nappe toutes les 4,4 s).
  // À la reprise, musicNextT en retard est rattrapé ci-dessous sans rafale.
  if(!musicOn && nodes.musicGain.gain.value < 0.01) return;
  const stepDur=0.55; // lent et calme
  if(musicNextT < ctx.currentTime - 0.3) musicNextT = ctx.currentTime + 0.05; // retard (lag) : on saute, jamais de rafale de notes
  while(musicNextT < ctx.currentTime + 0.8){
    const t=Math.max(musicNextT, ctx.currentTime+0.02);
    const chord=MUSIC_CHORDS[Math.floor(musicStep/8)%4];
    if(musicStep%8===0){ // nappe : fondamentale + tierce/quinte, fondu long
      musicNote(chord.root,t,4.6,0.030,'sine');
      musicNote(chord.tones[0],t,4.6,0.016,'triangle');
      musicNote(chord.tones[2],t+0.02,4.6,0.011,'sine');
    }
    const f=chord.tones[MUSIC_ARP[musicStep%8]]*2; // arpège doux une octave au-dessus
    musicNote(f,t,1.4,0.020,'sine');
    musicNote(f*2,t,0.5,0.004,'sine'); // harmonique piano très discrète
    musicStep++; musicNextT+=stepDur;
  }
  window.__PMD_MUSIC={on:musicOn,notes:musicNotes,chord:Math.floor(musicStep/8)%4,
    gain:nodes.musicGain.gain.value};
}
export function pmdMusicStart(){
  bmwSoundStart(currentId||'m4c'); // crée le contexte au premier geste
  if(!ctx||!nodes||musicTimer) return;
  musicNextT=ctx.currentTime+0.1;
  musicSchedule();
  musicTimer=setInterval(musicSchedule,300);
}
export function pmdMusicSet(on){
  if(!ctx||!nodes) return;
  if(on===musicOn) return;
  musicOn=on;
  nodes.musicGain.gain.setTargetAtTime(on?0.85:0,ctx.currentTime,on?0.8:0.45);
  if(window.__PMD_MUSIC) window.__PMD_MUSIC.on=on;
}
