// Physique de conduite reprise de BMW Drive 3D (~/workspace/homeforge3d/index.html,
// lignes 2390-2395, 3072-3234, 3824-4465), sans modifier l'ancien jeu.
// Physique refaite le 2027-01-02 (retour Léo-Paul « physique
// inexistante ») : bicyclette + mu*g, puissance/masse/motricite par
// modele, transfert de masse h_cg, roulis/tangage ressort, freinage
// muBrake*g. Mesures Node avant/apres dans le rapport de livraison.
// Adaptations Port Marina Drive uniquement : surfaceAt() lit le relief Gemini
// via params.surfacePlan.getGroundHeight, limite de map 1180 m, suppression
// des couloirs pont/port de l'ancienne map. Aucune amende, aucun dégât.
function surfaceAt(x,z,plan,out){
  const h=plan&&plan.getGroundHeight?plan.getGroundHeight(x,z):0;
  /* Palerme : l'altitude absolue ne dit pas la surface (routes du port
     a 0-5 m). Avant, h<0,4 = « sable » grip 0,72 : les rues basses
     perdaient 28 % d'adherence sans raison visible. La surface ne
     vient que du plan s'il la fournit explicitement. */
  const g=plan&&plan.getSurfaceGrip?plan.getSurfaceGrip(x,z):1;
  out.h=h; out.surface=g<0.85?'loose':'ground';
  out.grip=Math.max(0.25,Math.min(1.1,g));
  return out;
}


function engineBrakingDecel(o){
  if(o&&o.electric)return o.engineOn?(o.regen||1.45):0.25; /* recuperation EV */
  if(!o||!o.engineOn)return 0.16;
  if(o.manual){
    if(o.clutch||o.gear===0)return 0.05;
    if(o.gear<0)return 0.4;
    const maxGear=o.maxGear||8;
    return 0.65+(maxGear-o.gear)*0.38;  /* 1ère ~3,3 m/s², 8e ~0,65 */
  }
  return 0.55; /* auto : frein moteur léger au relâchement */
}
function gearTopFrac(gear,maxGear){
  const base=(maxGear===6)?[0.24,0.38,0.54,0.72,0.90,1.12]
    :[0.20,0.31,0.43,0.56,0.70,0.84,0.96,1.12];
  return base[Math.max(0,Math.min(base.length-1,gear-1))];
}


const WHEEL_SAMPLE_OFFS=[-0.30,-0.24,-0.18,-0.09,0,0.09,0.18,0.24,0.30];
const _wheelSmp={},_wheelGround={};
function wheelGroundHeight(x,z,dirX,dirZ,radius,plan,refY){
  let best=-Infinity,centerSurface=null,centerGrip=1;
  for(const off of WHEEL_SAMPLE_OFFS){
    const smp=surfaceAt(x+dirX*off,z+dirZ*off,plan,_wheelSmp,refY);
    if(off===0){centerSurface=smp.surface;centerGrip=smp.grip;}
    const drop=radius-Math.sqrt(Math.max(0,radius*radius-off*off));
    if(smp.h-drop>best)best=smp.h-drop;
  }
  _wheelGround.h=best;_wheelGround.surface=centerSurface;
  _wheelGround.grip=centerGrip;
  return _wheelGround;
}
function tireOffsets(P){
  if(P.wheelOffsets&&P.wheelOffsets.length===4)return P.wheelOffsets;
  if(P._tireOffs)return P._tireOffs;
  const wb=(P.wheelbase||2.9)/2,tr=(P.carWidth||1.92)*0.41;
  P._tireOffs=[[wb,-tr],[wb,tr],[-wb,-tr],[-wb,tr]];
  return P._tireOffs; /* FL FR RL RR, +Z = droite */
}
function computeTireState(st,P,plan){
  const fx=Math.cos(st.heading),fz=-Math.sin(st.heading);
  const rx=Math.sin(st.heading),rz=Math.cos(st.heading);
  const offs=tireOffsets(P),radius=P.wheelRadius||0.36;
  const steer=st.steer||0;
  /* Transfert de masse reel : dF/F = a*h_cg/(g*empattement ou voie).
     aySmooth est signe comme avant (negatif en virage a gauche,
     charge a droite). SUV haut = transfert nettement plus fort. */
  const cgH=P.cgHeight||0.48, wbLoad=P.wheelbase||2.9;
  const trackLoad=Math.max(1.2,(P.track||((P.carWidth||1.92)*0.82)));
  const frontShare=Math.max(0.24,Math.min(0.80,(P.frontWeight??0.52)
    -(st.axSmooth||0)*cgH/(9.81*wbLoad)));
  const rightShare=Math.max(0.18,Math.min(0.82,0.50
    -(st.aySmooth||0)*cgH/(9.81*trackLoad)));
  /* Objets roues réutilisés d'une image à l'autre (anti micro-lags :
     plus d'allocation par roue et par image dans la physique). */
  if(!st._tirePool)st._tirePool={wheels:[{},{},{},{}],surfaces:['','','','']};
  const wheels=st._tirePool.wheels;
  for(let i=0;i<4;i++){
    const o=offs[i],w=wheels[i];
    const wx=st.x+fx*o[0]+rx*o[1],wz=st.z+fz*o[0]+rz*o[1];
    /* sens de roulement : les roues avant suivent le braquage */
    const a=st.heading+(i<2?steer:0);
    const g=wheelGroundHeight(wx,wz,Math.cos(a),-Math.sin(a),radius,plan,st.bodyY);
    w.x=wx;w.z=wz;w.h=g.h;w.surface=g.surface;w.grip=g.grip;
    w.load=(i<2?frontShare:1-frontShare)*(o[1]>0?rightShare:1-rightShare);
    w.front=i<2;w.right=o[1]>0;w.compression=0.03;
    st._tirePool.surfaces[i]=g.surface;
  }
  const avg=(wheels[0].h+wheels[1].h+wheels[2].h+wheels[3].h)/4;
  const frontAvg=(wheels[0].h+wheels[1].h)/2;
  const rearAvg=(wheels[2].h+wheels[3].h)/2;
  const rightAvg=(wheels[1].h+wheels[3].h)/2;
  const leftAvg=(wheels[0].h+wheels[2].h)/2;
  const wb=P.wheelbase||2.9;
  const track=Math.max(0.8,Math.abs(offs[1][1]-offs[0][1]));
  let gripNum=0,loadSum=0;
  for(const w of wheels){gripNum+=w.grip*w.load;loadSum+=w.load;
    w.compression=Math.max(0.012,Math.min(0.075,
      0.016+w.load*0.055+Math.max(0,w.h-avg)*0.22));}
  const grip=gripNum/Math.max(0.001,loadSum);
  const out=st._tirePool;
  out.wheels=wheels;out.avgH=avg;out.frontAvg=frontAvg;
  out.rearAvg=rearAvg;
  out.pitch=Math.atan2(frontAvg-rearAvg,wb);
  out.roll=-Math.atan2(rightAvg-leftAvg,track);
  out.slope=(frontAvg-rearAvg)/wb;out.grip=grip;
  return out;
}

/* ===== Pneus réalistes (2026.12.13-5) : cinématique par roue =====
   Chaque roue tourne à la vitesse de SON pneu : vitesse au sol du
   point de contact (avance + lacet + braquage avant) divisée par
   SON rayon. Patinage arrière au démarrage/turbo et blocage
   (frein à main, freinage très fort façon ABS) sont des écarts
   explicites, lissés par l'inertie de la roue. Marche arrière :
   signe inversé automatiquement. */
function ackermannSteer(steer,wheelbase,track,side){
  /* side : -1 gauche, +1 droite. Braquage positif = gauche :
     la roue intérieure braque plus que l'extérieure. */
  if(!steer||Math.abs(steer)<0.001)return steer||0;
  const wb=wheelbase||2.9,tr=track||1.6;
  const R=wb/Math.tan(Math.abs(steer));
  const inner=Math.atan(wb/Math.max(0.4,R-tr/2));
  const outer=Math.atan(wb/(R+tr/2));
  const isInner=(steer>0&&side<0)||(steer<0&&side>0);
  return Math.sign(steer)*(isInner?inner:outer);
}
function tireKinematics(o){
  /* o={vf,vr,yawRate,steer,offsets,radii,wheelRadius,wheelbase,
     gas,brake,hand,longSlip,boosting,surfaceGrip} */
  const offs=o.offsets||[[1.45,-0.79],[1.45,0.79],[-1.45,-0.79],[-1.45,0.79]];
  const track=Math.max(0.8,Math.abs(offs[1][1]-offs[0][1]));
  const grip=o.surfaceGrip===undefined?1:o.surfaceGrip;
  const pool=o._pool||(o._pool=[{},{},{},{}]);
  return offs.map((off,i)=>{
    const front=i<2,side=off[1]>0?1:-1;
    const steerI=front?ackermannSteer(o.steer||0,o.wheelbase,track,side):0;
    /* vitesse du centre de roue dans le repère voiture (+X avant,
       +Z droite) : avance + effet du lacet au point de la roue */
    const long=(o.vf||0)+(o.yawRate||0)*off[1];
    const lat=(o.vr||0)-(o.yawRate||0)*off[0];
    /* projetée dans le plan de la roue braquée */
    const ground=long*Math.cos(steerI)-lat*Math.sin(steerI);
    const radius=(o.radii&&o.radii[i])||o.wheelRadius||0.36;
    let target=ground/radius,slipRatio=0;
    if(!front){
      /* patinage moteur : surface du pneu plus vite que le sol */
      const excess=Math.max(0,(o.longSlip||0))*(o.gas||0)*
        (o.boosting?7.5:5.5)*(1.25-0.45*grip)*(o.driveFactor??1);
      if((o.gas||0)>0.05&&excess>0.02){
        target+=(ground>=0?1:-1)*excess/radius;
        slipRatio=excess/Math.max(2,Math.abs(ground));
      }
      if(o.hand){
        /* Frein à main : arrière quasi bloqué en roulant (drift),
           complètement bloqué à l'arrêt même gaz à fond. */
        target*=Math.abs(o.vf||0)>2?0.12:0;
        slipRatio=Math.max(slipRatio,(o.gas||0)>0.05?1:0.85);
      }
    }
    /* Freinage très fort : début de blocage contenu par l'ABS,
       la roue ralentit visiblement sous la vitesse au sol sans
       jamais s'arrêter net tant que la voiture roule. */
    const brake=o.brake||0;
    if(brake>0.82&&Math.abs(ground)>4&&!(o.hand&&!front)){
      const lock=Math.min(0.45,(brake-0.82)*2.2)*(1.15-0.35*grip);
      target*=1-lock;
      slipRatio=Math.max(slipRatio,lock);
    }
    const r=pool[i];r.groundSpeed=ground;r.radius=radius;r.steer=steerI;
    r.targetSpin=target;r.slipRatio=Math.min(1.5,slipRatio);r.front=front;r.side=side;
    return r;
  });
}
/* Hauteur locale exacte du pivot de roue pour que le pneu touche
   SON sol, caisse inclinée (tangage/roulis, ordre YXZ) comprise :
   on résout la transformée au lieu de l'approcher, donc plus de
   roue qui se lève ou se désaligne dans les collines. */
function wheelLocalYForGround(o){
  const pitch=o.pitch||0,roll=o.roll||0;
  const targetY=o.tireH+o.radius*(1-(o.comp||0));
  const y=((targetY-o.carY+o.z*Math.sin(roll))/Math.cos(roll)
    -o.x*Math.sin(pitch))/Math.cos(pitch);
  return Math.max(o.baseY-0.75,Math.min(o.baseY+0.85,y));
}
/* Fumée pneus LÉGÈRE (2026.12.13-5) : seulement freinage très
   fort/blocage, patinage fort ou drift franc. Rien en conduite
   normale, débit et opacité plafonnés pour ne jamais boucher
   la vue (la grosse fumée avait été rejetée comme injouable). */
function lightTireSmokePlan(o){
  const speed=Math.abs(o.vf||0);
  let rate=0,strength=0,front=false;
  if((o.brake||0)>0.86&&speed>9){ /* freinage très fort / ABS */
    rate=Math.min(7,2+(o.brake-0.86)*36);strength=0.55;front=true;
  }
  if((o.longSlip||0)>0.30&&(o.gas||0)>0.4&&speed<22){
    rate=Math.max(rate,Math.min(8,3+o.longSlip*9));
    strength=Math.max(strength,0.65);front=false;
  }
  if(o.hand&&speed>8){
    rate=Math.max(rate,6);strength=Math.max(strength,0.6);front=false;
  }
  if(Math.abs(o.vr||0)>4.2&&speed>8){
    rate=Math.max(rate,5);strength=Math.max(strength,0.55);
  }
  return{rate:Math.min(8,rate),strength:Math.min(0.7,strength),
    front,maxActive:14,maxOpacity:0.07};
}
/* Manette (2026.12.13-5), mapping standard Gamepad API, fonction
   pure testable : boutons = valeurs 0..1 (ou {value,pressed}),
   axes = [-1..1]. Stick gauche direction analogique (zone morte
   + courbe douce), RT/LT gaz/frein analogiques. */

function physicsStep(st,input,dt,params,colliders){
  /* Paramètres fusionnés une fois puis réutilisés (anti micro-lags) ;
     seuls weatherGrip/surfacePlan, qui changent en cours de partie,
     sont rafraîchis à chaque appel. */
  let P=params&&params._merged;
  if(!P){
    P=Object.assign({wheelbase:2.9,wheelRadius:0.36,accel:10.5,
      vmax:69.4,brakeDecel:15.8,latAccel:22,yawScale:1,mapLimit:424,
      carLength:4.8,carWidth:1.92,gearCount:8,
      /* Physique par modele (2027-01-02) : masse, puissance, motricite,
         centre de gravite, mu pneu. Defauts = coupe M moyen. */
      mass:1800,powerKw:390,drive:'awd',electric:false,frontWeight:0.52,
      cgHeight:0.47,mu:1.10,muBrake:1.08,launchAccel:10.2,cdA:0.63,
      steerLock:0.56,understeerV:27,yawTau:0.14,rollGain:0.0040,
      pitchGain:0.0033,rollOmega:7.2,pitchOmega:7.8,regen:1.45,
      track:1.60},params||{});
    if(params)params._merged=P;
  }else if(params){
    P.weatherGrip=params.weatherGrip;P.surfacePlan=params.surfacePlan;
  }
  dt=Math.min(Math.max(dt,0),0.05);
  if(st.boost===undefined)st.boost=1;
  if(st.yawRate===undefined)st.yawRate=0;
  if(st.brakeHold===undefined)st.brakeHold=0;
  if(st.steerInput===undefined)st.steerInput=0;
  if(st.gasSmooth===undefined){st.gasSmooth=0;st.brakeSmooth=0;}
  if(st.drift===undefined)st.drift=0;
  if(st.contactTimer===undefined)st.contactTimer=0;
  if(st.axSmooth===undefined){st.axSmooth=0;st.aySmooth=0;}
  if(st.manualGear===undefined)st.manualGear=1;
  if(st.manualRpm===undefined)st.manualRpm=0.11;
  if(st.clutchEngage===undefined)st.clutchEngage=1;
  if(st.lugTimer===undefined)st.lugTimer=0;
  if(st.stalled===undefined)st.stalled=false;
  if(st.clutchTime===undefined)st.clutchTime=0;
  if(st.biteTime===undefined)st.biteTime=0;
  if(st.startGrace===undefined)st.startGrace=0;
  if(st.launchJudder===undefined)st.launchJudder=0;
  if(st.handStallTimer===undefined)st.handStallTimer=0;
  if(st.prevEngageFactor===undefined)st.prevEngageFactor=1;
  let vf,vr;
  if(st.vf===undefined||st.vr===undefined){
    const fx0=Math.cos(st.heading),fz0=-Math.sin(st.heading);
    const rx0=Math.sin(st.heading),rz0=Math.cos(st.heading);
    vf=st.vx*fx0+st.vz*fz0;vr=st.vx*rx0+st.vz*rz0;
  }else{vf=st.vf;vr=st.vr;}
  const engineInput=input.engineOn!==false;
  if(!engineInput){st.stalled=false;st.lugTimer=0;}
  const engineOn=engineInput&&!st.stalled;
  const powerFactor=input.powerFactor===undefined?1
    :Math.max(0,Math.min(1,input.powerFactor));
  const manual=!!input.manual;
  const semi=manual&&!!input.semi;
  const clutch=manual&&!semi&&!!input.clutch;
  const realisticClutch=manual&&!semi&&!!input.realisticClutch;
  let clutchEngage=st.clutchEngage,engageFactor=1,lugging=false;
  const maxGear=Math.max(1,P.gearCount||8);
  st.manualGear=Math.max(-1,Math.min(maxGear,st.manualGear));
  const gasRaw=engineOn?Math.max(0,Math.min(1,input.gas||0))*powerFactor:0;
  const brakeRaw=Math.max(0,Math.min(1,input.brake||0));
  const hand=!!input.hand;
  const steerRaw=Math.max(-1,Math.min(1,input.steer||0));
  let hit=false,boosting=false,ax=0,ay=0;
  let longSlip=0;
  /* Pneus : sol sous chaque roue, adhérence de surface, bordures */
  const tirePlan=P.surfacePlan||null;
  let tire=computeTireState(st,P,tirePlan);
  if(st.bodyY===undefined||!Number.isFinite(st.bodyY)){
    st.bodyY=tire.avgH;st.bodyVY=0;st.tirePitch=tire.pitch;st.tireRoll=tire.roll;
    st.tirePrevH=st.tirePrevH||[0,0,0,0];
    for(let wi=0;wi<4;wi++)st.tirePrevH[wi]=tire.wheels[wi].h;
  }
  if(!st.wheelAngles)st.wheelAngles=[st.wheelAngle||0,st.wheelAngle||0,
    st.wheelAngle||0,st.wheelAngle||0];
  if(!st.wheelSpins)st.wheelSpins=[0,0,0,0];
  if(!st.wheelSteers)st.wheelSteers=[0,0,0,0];
  const surfGrip=tire.grip*(P.weatherGrip===undefined?1:P.weatherGrip);
  const brakeFactor=0.35+0.65*surfGrip;   /* pelouse : freinage plus long */
  let curbDrag=0;
  if(dt>0&&st.tirePrevH){
    /* Montée ATTENDUE sur une pente régulière (pont de la mer,
       rampe du dôme, collines) : pente sous la voiture x vitesse
       d'avance. Seul l'EXCÈS brutal par rapport à cette montée
       est une bordure. Avant, la pente du pont (~12 %) à vitesse
       normale faisait monter les roues de plus de 0,35 m/s : la
       pente était prise pour une bordure en permanence, ça
       secouait, freinait et soulevait la caisse (bug pneus pont
       signalé par Léo-Paul le 14 décembre 2026). */
    const expectedRise=(tire.slope||0)*vf;
    let maxExcess=0;
    tire.wheels.forEach((w,i)=>{
      maxExcess=Math.max(maxExcess,
        (w.h-st.tirePrevH[i])/dt-expectedRise);});
    const spd=Math.hypot(st.vx||0,st.vz||0);
    if(maxExcess>0.35&&spd>0.5){
      /* Bordure prise vite : ça secoue et ça freine un peu, sans bloquer */
      curbDrag=Math.min(1.7,(maxExcess-0.35)*0.42*Math.min(1,spd/9));
      st.bodyVY+=Math.min(0.42,maxExcess*0.08);
    }
  }
  const steps=Math.max(1,Math.round(dt*120)),h=dt/steps;
  for(let i=0;i<steps;i++){
    /* --- Entrées progressives (clavier = tout-ou-rien, on lisse) --- */
    const sRate=steerRaw===0?20:(Math.sign(steerRaw)!==Math.sign(st.steerInput||steerRaw)?22:15);
    st.steerInput+=(steerRaw-st.steerInput)*(1-Math.exp(-h*sRate));
    if(Math.abs(steerRaw)<0.01&&Math.abs(st.steerInput)<0.02)st.steerInput=0;
    /* EV : couple quasi immediat ; thermique : montee en charge breve */
    const gasRate=gasRaw>st.gasSmooth?(P.electric?17:9.5):15;
    st.gasSmooth+=(gasRaw-st.gasSmooth)*(1-Math.exp(-h*gasRate));
    st.brakeSmooth+=(brakeRaw-st.brakeSmooth)*(1-Math.exp(-h*22));
    const gas=st.gasSmooth,brake=st.brakeSmooth;
    st.clutchTime+=h;
    if(st.startGrace>0)st.startGrace-=h;
    /* --- Embrayage : engagement 0 (pédale appuyée) -> 1 (relâchée).
       Réaliste : la pédale s'enfonce vite, se relâche en ~0,4 s, avec
       un point de patinage entre les deux (traction partielle, régime
       qui chute). En 1ère/marche arrière, relâcher d'un coup sans gaz
       = petit à-coup puis départ au ralenti, sans caler (clavier
       tout-ou-rien, 2026.12.12-12) ; les rapports supérieurs restent
       stricts (voir plus bas).
       Désactivé : engagement instantané, comportement tolérant. --- */
    if(!manual||semi)st.clutchEngage=1;
    else if(!realisticClutch)st.clutchEngage=clutch?0:1;
    else{
      const target=clutch?0:1,rate=clutch?2.6:1.7;
      st.clutchEngage+=Math.max(-rate*h,Math.min(rate*h,target-st.clutchEngage));
    }
    clutchEngage=st.clutchEngage;
    engageFactor=semi
      /* Semi-auto : embrayage géré par la boîte, engagement doux au
         départ, coupé à l'arrêt frein appuyé, jamais de calage. */
      ?(st.manualGear===0?0
        :(brakeRaw>0.05&&Math.abs(vf)<0.5)?0
        :Math.min(1,0.45+Math.abs(vf)/5))
      :realisticClutch
      ?(()=>{const t=Math.max(0,Math.min(1,(clutchEngage-0.15)/0.62));
          return t*t*(3-2*t);})()
      :(clutch?0:1);
    /* Semi-auto à l'arrêt : la boîte redescend toute seule en 1ère,
       comme une vraie boîte à double embrayage. */
    if(semi&&engineOn&&Math.abs(vf)<0.4&&st.manualGear>1)st.manualGear=1;
    /* Départ sec en 1ère/marche arrière (2026.12.12-12) : au clavier
       on ne peut pas relâcher doucement en accélérant, donc plus de
       calage ici — juste un bref à-coup/broutage quand l'engagement
       franchit le point de friction trop vite sans gaz, puis la
       voiture part au ralenti ou avec un peu de gaz. */
    if(st.launchJudder>0)st.launchJudder=Math.max(0,st.launchJudder-h);
    if(realisticClutch&&engineOn&&(st.manualGear===1||st.manualGear===-1)&&
       st.prevEngageFactor<0.82&&engageFactor>=0.82&&Math.abs(vf)<0.85&&
       gasRaw<0.16&&brakeRaw<0.05&&st.biteTime<0.52&&st.startGrace<=0)
      st.launchJudder=0.38;
    st.prevEngageFactor=engageFactor;
    /* Temps passé au point de patinage : relâcher d'un coup le
       traverse trop vite (calage sans gaz), relâcher par petits
       coups y reste assez longtemps pour démarrer en douceur. */
    if(realisticClutch&&st.manualGear!==0&&
       clutchEngage>0.18&&clutchEngage<0.88)st.biteTime+=h;
    /* Le temps de patinage s'accumule pendant la tentative de
       démarrage (petits coups d'embrayage) ; il ne se réinitialise
       qu'au point mort ou une fois lancé. */
    else if(st.manualGear===0||Math.abs(vf)>5)st.biteTime=0;
    if(realisticClutch&&engineOn&&st.manualGear!==0){
      const gearNow=st.manualGear;
      const topNow=gearNow>0?P.vmax*gearTopFrac(gearNow,maxGear):6.5;
      const ratioNow=Math.abs(vf)/Math.max(topNow,1);
      /* Rapport trop haut à basse vitesse : le moteur broute, puis
         cale si on insiste sans embrayer ni rétrograder. */
      const luggingNow=brakeRaw<0.05&&engageFactor>0.7&&Math.abs(vf)>0.5&&
        ((gearNow>=4&&ratioNow<0.20)||(gearNow===3&&ratioNow<0.16)||
         (gearNow===2&&ratioNow<0.10));
      if(luggingNow)st.lugTimer+=h*(gasRaw>0.05?1.15:1.5);
      else st.lugTimer=Math.max(0,st.lugTimer-h*2.2);
      lugging=st.lugTimer>0.12;
      /* Embrayage réaliste STRICT (2026.12.12-11) : l'effet doit se
         sentir vraiment. Démarrer en 8e (ou 4e et +) = calage direct,
         impossible même gaz à fond. En 3e : très compliqué. En 2e :
         faisable seulement avec du gaz ET un patinage soigné (temps
         au point de friction). En 1ère/marche arrière : jamais de
         calage au démarrage (à-coup seulement, voir launchJudder).
         Et freiner jusqu'à l'arrêt en prise sans embrayer = calage,
         comme en vrai. */
      if(Math.abs(vf)>3.2)st.wasMoving=true;
      else if(Math.abs(vf)<0.3&&(clutch||gearNow===0))st.wasMoving=false;
      const stallGear2=!st.wasMoving&&clutchEngage>0.90&&gearNow===2&&Math.abs(vf)<2.2&&
        (gasRaw<0.42||st.biteTime<0.55);
      const stallGear3=!st.wasMoving&&clutchEngage>0.88&&gearNow===3&&Math.abs(vf)<2.8&&
        (gasRaw<0.72||st.biteTime<0.95);
      const stallGearHigh=!st.wasMoving&&engageFactor>0.55&&gearNow>=4&&Math.abs(vf)<3.5;
      const stallStopInGear=st.wasMoving&&st.startGrace<=0&&
        clutchEngage>0.85&&Math.abs(vf)<0.75&&gearNow!==0;
      if(stallGear2||stallGear3||stallGearHigh||
         stallStopInGear||st.lugTimer>0.9){
        st.stalled=true;st.lugTimer=0;st.wasMoving=false;
      }
    }else st.lugTimer=Math.max(0,st.lugTimer-h*2.2);

    /* --- État de drift : monte vite au frein à main, redescend en douceur --- */
    const driftTarget=(hand&&Math.abs(vf)>6)?1:0;
    st.drift+=(driftTarget-st.drift)*(1-Math.exp(-h*(driftTarget>st.drift?7:3.2)));

    /* --- Turbo : coup de pouce net, pas de fusée. Il ne se vide
       pas au freinage (pédale de frein = pas de boost) et ne se
       recharge pas moteur éteint. --- */
    boosting=(!manual||semi)&&engineOn&&!!input.boost&&gasRaw>0.1&&
      brakeRaw<0.05&&st.boost>0.01&&vf>1;
    if(boosting)st.boost=Math.max(0,st.boost-h/5);
    else if(engineOn&&brakeRaw<0.05)
      st.boost=Math.min(1,st.boost+h/8);
    const vmaxEff=P.vmax*(boosting?1.12:1);

    /* --- Longitudinal : puissance/masse, motricite, limiteur doux ---
       a(v) = min(lancement/motricite, eta*P/(m*v)), trainee aero
       1/2*rho*CdA*v^2/m, roulement. Le freinage est plafonne par
       muBrake*g (pneu), plus par une constante identique pour tous. */
    let aLong=0;
    const muEff=(P.mu||1.1)*surfGrip;
    const eta=P.electric?0.88:0.80;
    const powerAccel=(boosting?1.18:1)*eta*(P.powerKw||390)*1000/
      Math.max(900,P.mass||1800);
    const muLong=muEff*1.18; /* pic longitudinal pneu sport + launch */
    const rearShareDyn=Math.max(0.30,Math.min(0.78,(1-(P.frontWeight??0.52))
      +(st.axSmooth||0)*(P.cgHeight||0.47)/(9.81*(P.wheelbase||2.9))));
    const tractionCap=P.drive==='rwd'
      ?muLong*9.81*rearShareDyn
      :muLong*9.81*0.94; /* AWD/EV : presque toute la charge utile */
    const launchCap=Math.min((P.launchAccel||10.2)*(boosting?1.08:1),tractionCap);
    const limiter=Math.max(0,Math.min(1,(vmaxEff*1.015-vf)/(0.055*vmaxEff)));
    const engineCap=Math.min(launchCap,
      powerAccel/Math.max(4.5,Math.abs(vf)))*limiter;
    const brakeCap=(P.muBrake||1.08)*9.81;
    if(manual){
      /* Manuel : embrayage ou point mort = aucune traction, le régime
         monte dans le vide au gaz (long bruit, voiture immobile).
         Rapport engagé sans embrayage : couple selon le rapport,
         rupteur à la vitesse max du rapport. */
      const gear=st.manualGear;
      if(engineOn&&gear!==0&&engageFactor>0.01&&brakeRaw<0.05&&
         (gas>0.02||realisticClutch)){
        if(gear>0){
          const top=P.vmax*gearTopFrac(gear,maxGear);
          const ratio=Math.max(0,vf)/Math.max(top,1);
          const torque=[1.25,1.12,1.0,0.9,0.82,0.75,0.69,0.64][gear-1]||0.64;
          const taper=vf<top?Math.max(0.10,1-0.72*Math.pow(ratio,2.2)):0;
          /* Rapport long à basse vitesse : presque pas de couple au
             démarrage (la 8e ne peut pas lancer la voiture). */
          const launch=realisticClutch&&vf<9
            ?[1,0.72,0.42,0.22,0.13,0.09,0.06,0.04][gear-1]||0.04
            :semi&&vf<9
            ?[1,0.85,0.65,0.50,0.40,0.32,0.26,0.22][gear-1]||0.22:1;
          aLong+=Math.min(gas*P.accel*torque*taper*engageFactor*launch,
            gas*Math.max(engineCap,0.4)*1.06);
          /* Ralenti au point de patinage : la voiture avance doucement
             toute seule en 1ère si on relâche progressivement. */
          if(realisticClutch&&gear===1&&gasRaw<0.05&&vf<2.6)
            aLong+=engageFactor*2.5*Math.max(0,1-Math.max(0,vf)/2.6);
          if(vf<12&&gear===1)longSlip=Math.max(longSlip,Math.max(0,(gas*P.accel*torque-8.5)/7));
          if(vf>top)aLong-=(vf-top)*1.6; /* rupteur */
        }else{ /* marche arrière au gaz, rapport R */
          if(vf>-6.5)aLong-=gas*4.6*(1-Math.abs(Math.min(0,vf))/8)*engageFactor;
          if(realisticClutch&&gasRaw<0.05&&vf>-2.2)
            aLong-=engageFactor*2.2*Math.max(0,1-Math.abs(Math.min(0,vf))/2.2);
        }
      }
      if(lugging)aLong*=0.42; /* rapport trop haut : presque pas de couple */
      if(st.launchJudder>0) /* à-coup de départ sec en 1ère/R, sans caler */
        aLong*=0.62+0.28*Math.sin(st.clutchTime*42);
      if(brakeRaw>0){ /* en manuel, le frein ne fait que freiner */
        if(Math.abs(vf)>0.25)aLong-=Math.sign(vf)*brake*brakeCap;
        st.brakeHold=0;
      }
      /* Régime manuel : à vide (embrayage/N) il suit le gaz jusqu'au
         rupteur ; en prise il suit la vitesse dans le rapport. */
      let rpmTarget=0.11;
      if(engineOn){
        const freeRpm=0.11+gasRaw*0.89;
        let engagedRpm=freeRpm;
        if(gear>0){
          const top=P.vmax*gearTopFrac(gear,maxGear);
          engagedRpm=Math.max(0.13,Math.min(1,0.16+0.84*Math.abs(vf)/Math.max(top,1)));
          if(gasRaw<0.05)engagedRpm=Math.max(0.12,engagedRpm*0.94); /* frein moteur : régime tenu */
        }else if(gear<0)
          engagedRpm=Math.max(0.14,Math.min(0.85,0.16+Math.abs(vf)/9+gasRaw*0.25));
        if(realisticClutch&&gear!==0){
          /* Au point de patinage, le régime chute sous la charge. */
          rpmTarget=freeRpm*(1-engageFactor)+engagedRpm*engageFactor;
          const bite=engageFactor>0.05&&engageFactor<0.95?1:0;
          rpmTarget-=bite*0.07*(1-gasRaw);
          if(lugging)rpmTarget*=1+Math.sin(st.clutchTime*38)*0.16*
            Math.min(1,st.lugTimer+0.3); /* broutage audible/visible */
          if(st.launchJudder>0)rpmTarget*=1+Math.sin(st.clutchTime*42)*0.18*
            Math.min(1,st.launchJudder/0.38); /* à-coup de départ 1ère/R */
          rpmTarget=Math.max(0.08,Math.min(1,rpmTarget));
        }else if(semi)rpmTarget=gear===0?freeRpm
          :freeRpm*(1-engageFactor)+engagedRpm*engageFactor;
        else rpmTarget=(clutch||gear===0)?freeRpm:engagedRpm;
      }
      if(hand&&engineOn&&gasRaw>0.05&&Math.abs(vf)<1.35&&st.manualGear!==0)
        rpmTarget=Math.max(rpmTarget,0.30+gasRaw*0.52); /* moteur qui force */
      st.manualRpm+=(rpmTarget-st.manualRpm)*(1-Math.exp(-h*
        (st.stalled?7:rpmTarget>st.manualRpm?5.5:3.2)));
      if(st.stalled&&st.manualRpm<0.02)st.manualRpm=0;
    }else{
      if(gas>0.02&&brakeRaw<0.05){
        /* coupure breve aux changements de rapport (auto thermique) */
        let shiftDip=1;
        if(!P.electric){
          const gNow=gearForSpeed(Math.max(0,vf),P.vmax,false,
            {gears:maxGear}).gear;
          if(st._gearPrev!==undefined&&gNow!==st._gearPrev&&vf>3)
            st._shiftT=0.13;
          st._gearPrev=gNow;
          if(st._shiftT>0){st._shiftT-=h;shiftDip=0.45;}
        }
        const aDemand=gas*Math.min(P.accel,launchCap*1.25);
        aLong+=gas*engineCap*shiftDip;
        /* patinage : demande > motricite, surtout propulsion */
        if(vf<16)longSlip=Math.max(longSlip,Math.max(0,
          (aDemand-tractionCap)/6)*(P.drive==='rwd'?1:0.45));
      }
      if(brakeRaw>0){
        if(vf>0.25){aLong-=brake*brakeCap;st.brakeHold=0;}
        else if(engineOn){
          st.brakeHold+=h;
          if(st.brakeHold>0.35&&vf>-6.5)aLong-=brake*4.4;
        }
      }else st.brakeHold=0;
    }
    /* Frein à main réaliste (2026.12.13-9) : plus fort que
       l'accélération au départ. À l'arrêt ou quasi, il tient la
       voiture même gaz à fond (moteur qui force, arrière bloqué,
       aucun avancement) ; en roulant, il reste l'outil du drift. */
    const handHold=hand&&Math.abs(vf)<1.35&&Math.abs(vr)<1.6;
    if(handHold){
      aLong=-vf*9; /* annule traction, pente et rampage */
      longSlip=Math.max(longSlip,gasRaw>0.05?0.9:0);
      if(realisticClutch&&engineOn&&st.manualGear!==0&&
         engageFactor>0.85&&gasRaw<0.30){
        /* Relâcher l'embrayage frein à main serré sans assez de
           gaz : le moteur cale, comme en vrai. */
        st.handStallTimer+=h;
        if(st.handStallTimer>0.55){st.stalled=true;st.handStallTimer=0;}
      }else st.handStallTimer=0;
    }else{
      st.handStallTimer=0;
      if(hand&&Math.abs(vf)>0.2)aLong-=Math.sign(vf)*6.4;
    }
    /* Surface : la motricite est deja dans tractionCap/muEff ;
       le freinage garde son facteur (surface meuble = plus long). */
    if(brakeRaw>0.05)aLong*=brakeFactor;
    /* Pente de bordure (avant sur le trottoir, arrière sur la route),
       résistance de la pelouse et choc de bordure à vitesse. */
    if(Math.abs(vf)>0.3||gasRaw>0.05)aLong-=9.81*tire.slope*0.55;
    aLong-=Math.tanh(vf/2)*(1-surfGrip)*2.4;
    if(curbDrag>0&&Math.abs(vf)>0.3)aLong-=Math.sign(vf)*curbDrag;
    /* Trainee aero reelle (CdA/masse : un SUV freine plus a haute
       vitesse qu'un coupe) + resistance au roulement. */
    aLong-=0.5*1.225*(P.cdA||0.63)/Math.max(900,P.mass||1800)*vf*Math.abs(vf);
    aLong-=(P.electric?0.10:0.13)*Math.tanh(vf/0.4);
    /* Frein moteur : en manuel rapport engagé, rétrograder ralentit
       franchement (plus fort sur les rapports courts, régime qui
       monte avec la vitesse dans le rapport) ; embrayage/N = roue
       libre ; en auto, frein moteur léger au relâchement. */
    if(gasRaw<0.05&&brakeRaw<0.05&&vf>0.2){
      const eb=st._eb||(st._eb={});eb.engineOn=engineOn;eb.manual=manual;
      eb.clutch=clutch;eb.gear=st.manualGear;eb.maxGear=maxGear;
      eb.electric=!!P.electric;eb.regen=P.regen;
      aLong-=engineBrakingDecel(eb)*(manual?engageFactor:1)*Math.tanh(vf/3);
    }
    if(vf>vmaxEff*1.02)aLong-=(vf-vmaxEff*1.02)*1.2;
    if(vf<-6.5)aLong+=(-6.5-vf)*2;
    ax=aLong;
    vf+=aLong*h;

    /* --- Braquage + lacet : modele bicyclette + limite d'adherence ---
       Angle roue reel (delta), borne selon la vitesse : plein
       braquage a l'arret (~32 deg), quelques degres a haute vitesse.
       Lacet = v*tan(delta)/(empattement*(1+(v/v_sous-virage)^2)),
       plafonne par mu*g/v : au-dela, la voiture sous-vire et
       frotte au lieu de tourner a 3-4 g comme avant. Inertie de
       lacet par modele (tau) : un XM repond plus lentement qu'une M2. */
    const speedAbs=Math.abs(vf);
    if(st.steerAngle===undefined)st.steerAngle=0;
    const wb=P.wheelbase||2.9;
    const gripDelta=Math.atan2(muEff*9.81*wb*(1+Math.pow(speedAbs/(P.understeerV||27),2)),Math.max(9,speedAbs*speedAbs))*1.15;
    let deltaMax=Math.min(P.steerLock||0.56,Math.max(gripDelta,
      (P.steerLock||0.56)/(1+Math.pow(speedAbs/7.5,2))));
    deltaMax*=1+0.55*st.drift; /* contre-braquage en drift */
    const deltaTarget=st.steerInput*deltaMax;
    const steerRate=(Math.sign(deltaTarget)!==Math.sign(st.steerAngle||deltaTarget)
      ||Math.abs(deltaTarget)<Math.abs(st.steerAngle))?2.7:2.0; /* rad/s roue */
    st.steerAngle+=Math.max(-steerRate*h,Math.min(steerRate*h,
      deltaTarget-st.steerAngle));
    st.steer=st.steerAngle;
    const vch=P.understeerV||27;
    let yawTarget=speedAbs*Math.tan(st.steerAngle)/
      (wb*(1+Math.pow(speedAbs/vch,2)))*P.yawScale;
    if(vf<0)yawTarget=-yawTarget; /* marche arriere : sens inverse */
    const ayCap=muEff*9.81*(st.contactTimer>0?0.45:1);
    const yawCap=ayCap/Math.max(2.2,speedAbs)*(1+0.50*st.drift);
    const ayDemand=Math.abs(yawTarget)*speedAbs;
    yawTarget=Math.max(-yawCap,Math.min(yawCap,yawTarget));
    /* Survirage de puissance (propulsion surtout) : gaz + braquage
       a basse vitesse = l'arriere pousse le nez dans le virage. */
    const oversteer=(P.drive==='rwd'?0.30:P.electric?0.06:0.12);
    if(gasRaw>0.65&&speedAbs>4&&speedAbs<26&&Math.abs(st.steerAngle)>0.04&&vf>0){
      yawTarget*=1+oversteer*(gasRaw-0.65)/0.35*(1-speedAbs/26);
      if(P.drive==='rwd')longSlip=Math.max(longSlip,0.22*gasRaw);
    }
    if(st.drift>0.3&&Math.sign(st.steerInput)!==0&&
       Math.sign(st.steerInput)!==Math.sign(st.yawRate)&&Math.abs(st.yawRate)>0.15)
      yawTarget*=0.30; /* contre-braquer calme la rotation */
    const yawTau=(P.yawTau||0.14)*(1+0.7*st.drift);
    st.yawRate+=(yawTarget-st.yawRate)*(1-Math.exp(-h/Math.max(0.05,yawTau)));
    st.heading+=st.yawRate*h;
    if(st.heading>Math.PI)st.heading-=2*Math.PI;
    else if(st.heading<-Math.PI)st.heading+=2*Math.PI;
    /* Frottement de sous-virage : demander plus que mu*g coute de
       la vitesse (pneus qui raclent), sans bloquer la voiture. */
    if(ayDemand>ayCap&&speedAbs>3&&st.drift<0.3)
      vf-=Math.sign(vf)*Math.min(2.0,(ayDemand-ayCap)*0.10)*h;

    /* --- Lateral : angle de derive de caisse, drift controle ---
       En virage stable, vr ~ lacet * distance CG-essieu arriere.
       En drift (frein a main), vr vise un angle de derive franc
       borne, recupere au contre-braquage. Contact mur : glissement
       conserve brièvement au lieu d'etre tue net. */
    if(st.contactTimer>0)st.contactTimer-=h;
    const bRear=wb*(P.frontWeight??0.52); /* CG -> essieu arriere approx */
    let vrTarget=st.yawRate*bRear*0.72;
    if(st.drift>0.02){
      const driftVr=Math.sign(st.yawRate||st.steerInput||1)*
        Math.min(speedAbs*0.40,7.0);
      vrTarget=vrTarget*(1-st.drift)+driftVr*st.drift;
    }
    const latRate=st.contactTimer>0?1.1:(st.drift>0.3?3.2:7.5);
    vr+=(vrTarget-vr)*(1-Math.exp(-h*latRate));
    if(hand&&Math.abs(vf)<1.35&&Math.abs(vr)<1.6){
      vr*=Math.exp(-h*10);st.yawRate*=Math.exp(-h*10);
      if(Math.abs(vf)<0.05)vf=0;
    }
    ay=-st.yawRate*vf; /* accélération latérale pour roulis/sons */
    vf-=st.yawRate*vr*h*0.30;

    const speedTot=Math.hypot(vf,vr);
    /* Raclage de mur : pendant le contact, le nez s'aligne sur la
       direction réelle de déplacement (le long du mur). */
    if(st.contactTimer>0&&speedTot>3){
      const want=st.heading-Math.atan2(vr,vf);
      let diff=want-st.heading;
      diff=Math.atan2(Math.sin(diff),Math.cos(diff));
      if(Math.abs(diff)<1.45)st.heading+=diff*(1-Math.exp(-h*2.2));
    }

    /* --- Immobilité parfaite (sauf rampage au ralenti, embrayage
       réaliste au point de patinage) --- */
    const idleCreep=realisticClutch&&engineOn&&st.manualGear!==0&&
      engageFactor>0.05&&brakeRaw<0.05;
    if(!idleCreep&&Math.abs(vf)<0.22&&Math.abs(vr)<0.22&&(gasRaw<0.05||clutch||(manual&&st.manualGear===0))&&
       (brakeRaw>0.05||!engineOn||Math.abs(vf)<0.08||clutch||(manual&&st.manualGear===0))){
      if(brakeRaw<0.05||st.brakeHold<=0.35||!engineOn){vf=0;vr=0;st.yawRate=0;}
    }
    if(!idleCreep&&Math.abs(vf)<0.03&&(gasRaw<0.05||clutch||(manual&&st.manualGear===0))&&brakeRaw<0.05)vf=0;

    /* --- Position monde --- */
    const fx=Math.cos(st.heading),fz=-Math.sin(st.heading);
    const rx=Math.sin(st.heading),rz=Math.cos(st.heading);
    st.vx=fx*vf+rx*vr;st.vz=fz*vf+rz*vr;
    st.x+=st.vx*h;st.z+=st.vz*h;
    st.wheelAngle=((st.wheelAngle+(vf/P.wheelRadius)*h+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
    /* Pneus : chaque roue tourne à SA vitesse au sol / SON rayon
       (lacet et braquage compris), avec patinage/blocage explicites
       et inertie de roue : pas de vitesse bizarre, sens correct en
       marche arrière, avant braquées en Ackermann. */
    const ko=st._kinIn||(st._kinIn={});
    ko.vf=vf;ko.vr=vr;ko.yawRate=st.yawRate;ko.steer=st.steer;
    ko.offsets=tireOffsets(P);ko.radii=P.wheelRadii;
    ko.wheelRadius=P.wheelRadius;ko.wheelbase=P.wheelbase;
    ko.gas=gasRaw;ko.brake=brakeRaw;ko.hand=hand;ko.longSlip=longSlip;
    ko.boosting=boosting;ko.surfaceGrip=surfGrip;
    ko.driveFactor=P.drive==='rwd'?1:(P.electric?0.35:0.5);
    const kin=tireKinematics(ko);
    st.tireKin=kin;
    for(let wi=0;wi<4;wi++){
      const target=kin[wi].targetSpin;
      /* adhérence : la roue se recale vite sur le sol ; patinage et
         blocage montent un peu moins vite, comme une vraie inertie */
      const rate=Math.abs(target)>Math.abs(st.wheelSpins[wi])&&
        Math.sign(target)===Math.sign(st.wheelSpins[wi]||target)?10:16;
      st.wheelSpins[wi]+=(target-st.wheelSpins[wi])*(1-Math.exp(-h*rate));
      if(Math.abs(vf)<0.02&&Math.abs(st.wheelSpins[wi])<0.05)
        st.wheelSpins[wi]=0;
      st.wheelAngles[wi]+=st.wheelSpins[wi]*h;
      if(st.wheelAngles[wi]>Math.PI)st.wheelAngles[wi]-=2*Math.PI;
      else if(st.wheelAngles[wi]<-Math.PI)st.wheelAngles[wi]+=2*Math.PI;
      st.wheelSteers[wi]=kin[wi].steer;
    }

    /* --- Collisions : 2 cercles, glissement le long des murs --- */
    const lim=P.mapLimit,limSBase=P.mapLimitSouth||lim;
    /* Limite sud dynamique (2026.12.14-7) : la limite fixe à
       z=452 fermait l'accès au Pont de la Mer, dont le tablier
       monte jusqu'à z≈602 au-dessus de l'eau — barrière
       invisible dès l'entrée du pont. Dans le couloir du pont,
       la limite suit le tablier (comme à pied) ; ailleurs, la
       limite du front de mer reste inchangée. */
    let limS=limSBase; /* Port Marina Drive : pas de couloir pont/port */
    if(st.x<-lim||st.x>lim||st.z<-lim||st.z>limS){
      if(st.x<-lim){st.x=-lim;if(st.vx<0)st.vx=0;}
      if(st.x>lim){st.x=lim;if(st.vx>0)st.vx=0;}
      if(st.z<-lim){st.z=-lim;if(st.vz<0)st.vz=0;}
      if(st.z>limS){st.z=limS;if(st.vz>0)st.vz=0;}
      hit=true;
      vf=st.vx*fx+st.vz*fz;vr=st.vx*rx+st.vz*rz;
    }
    if(colliders&&(colliders.grid||colliders.length!==undefined)){
      const rad=P.carWidth*0.50,off=Math.max(0.6,P.carLength/2-rad*0.92);
      for(const sgn of[1,-1]){
        const cx=st.x+fx*off*sgn,cz=st.z+fz*off*sgn;
        let boxes;
        if(colliders.grid){
          /* La grille spatiale stocke des INDICES dans colliders.list,
             pas les boîtes elles-mêmes (bug écran bleu corrigé en -4). */
          boxes=st._boxes||(st._boxes=[]);boxes.length=0;
          const cs=colliders.cell,reach=rad+2;
          const gx0=Math.floor((cx-reach)/cs),gx1=Math.floor((cx+reach)/cs);
          const gz0=Math.floor((cz-reach)/cs),gz1=Math.floor((cz+reach)/cs);
          for(let gx=gx0;gx<=gx1;gx++)for(let gz=gz0;gz<=gz1;gz++){
            const cell=colliders.grid.get(gx+','+gz);
            if(cell)for(const idx of cell){
              const b=colliders.list[idx];
              if(b)boxes.push(b);
            }
          }
        }else boxes=colliders;
        for(const b of boxes){
          /* Port Marina Drive (2027-01-02) : un segment de mur n'a pas de
             minX/maxX ; l'ancien contrôle écartait donc TOUS les murs de
             Palerme (bâtiments traversables). On valide selon le type. */
          if(!b||b.disabled)continue;
          if(b.seg){if(![b.x1,b.z1,b.x2,b.z2].every(Number.isFinite))continue;}
          else if(b.circle){if(![b.x,b.z,b.r].every(Number.isFinite))continue;}
          else if(!Number.isFinite(b.minX)||!Number.isFinite(b.maxX)||
             !Number.isFinite(b.minZ)||!Number.isFinite(b.maxZ))continue;
          /* Hauteur (2026.12.14-17) : la voiture occupe environ
             [bodyY-0,2 ; bodyY+1,6]. Un collider daté en y (voiture
             garée d'un autre niveau du parking, voiture suspendue
             de la grue de casse) ne bloque que s'il recoupe cette
             tranche. Sans y : pleine hauteur, comme avant. */
          if(b.y!==undefined){
            const carBase=(Number.isFinite(st.bodyY)?st.bodyY:0)-0.2;
            if(carBase+1.8<=b.y||carBase>=b.y+(b.h||1.9))continue;
          }
          let dx,dz;
          if(b.seg){
            /* Barrière / mur du circuit : segment contre cercle,
               sortie le long de la normale puis glissement. */
            const vx=b.x2-b.x1,vz=b.z2-b.z1;
            const tt=Math.max(0,Math.min(1,
              ((cx-b.x1)*vx+(cz-b.z1)*vz)/Math.max(1e-9,vx*vx+vz*vz)));
            const qx=b.x1+vx*tt,qz=b.z1+vz*tt;
            dx=cx-qx;dz=cz-qz;
            const rr=rad+(b.r??0.3),d2=dx*dx+dz*dz; /* r:0 = mur fin, pas +0,3 m invisible */
            if(!(d2<rr*rr))continue;
            hit=true;
            let d=Math.sqrt(d2);
            if(d<1e-6){dx=-fx;dz=-fz;d=1;}
            else{dx/=d;dz/=d;}
            st.x+=dx*(rr-d);st.z+=dz*(rr-d);
          }else if(b.circle){
            /* Tronc d'arbre : cercle contre cercle, sortie le long
               de la normale puis glissement (code commun ci-dessous). */
            if(!Number.isFinite(b.x)||!Number.isFinite(b.z)||
               !Number.isFinite(b.r))continue;
            dx=cx-b.x;dz=cz-b.z;
            const rr=rad+b.r,d2=dx*dx+dz*dz;
            if(!(d2<rr*rr))continue; /* exclut aussi NaN */
            hit=true;
            let d=Math.sqrt(d2);
            if(d<1e-6){dx=-fx;dz=-fz;d=1;}
            else{dx/=d;dz/=d;}
            st.x+=dx*(rr-d);st.z+=dz*(rr-d);
          }else{
          const nx=Math.max(b.minX,Math.min(b.maxX,cx));
          const nz=Math.max(b.minZ,Math.min(b.maxZ,cz));
          dx=cx-nx;dz=cz-nz;
          const d2=dx*dx+dz*dz;
          if(!(d2<rad*rad))continue; /* exclut aussi NaN */
          hit=true;
          let d=Math.sqrt(d2);
          if(d<1e-6){
            /* Centre dans la boîte : sortir par le côté le plus proche. */
            const left=cx-b.minX,right=b.maxX-cx,top=cz-b.minZ,bottom=b.maxZ-cz;
            const mn=Math.min(left,right,top,bottom);
            if(mn===left){dx=-1;dz=0;st.x-=left+rad;}
            else if(mn===right){dx=1;dz=0;st.x+=right+rad;}
            else if(mn===top){dx=0;dz=-1;st.z-=top+rad;}
            else{dx=0;dz=1;st.z+=bottom+rad;}
            d=1;
          }else{
            dx/=d;dz/=d;
            st.x+=dx*(rad-d);st.z+=dz*(rad-d);
          }
          }
          /* Glisser le long du mur : on annule la vitesse vers
             l'obstacle (petit rebond seulement si choc violent),
             on garde presque toute la vitesse le long du mur. */
          const vn=st.vx*dx+st.vz*dz;
          if(vn<0){
            const fresh=st.contactTimer<=0;
            st.contactTimer=0.25;
            /* pas de rebond elastique : une voiture ne ricoche pas
               en arriere apres un choc frontal (avant : vf=-1,3) */
            const rest=vn<-14?0.05:0;
            st.vx-=vn*(1+rest)*dx;st.vz-=vn*(1+rest)*dz;
            /* impulsion de lacet : choc decale (avant/arriere) fait
               pivoter la caisse, borne, une fois par contact */
            if(fresh&&vn<-2.5){
              const lever=sgn*off*(fx*dz-fz*dx);
              st.yawRate+=Math.max(-0.38,Math.min(0.38,
                lever*(-vn)*0.055/(1+(P.mass||1800)/2200)));
            }
            const tx=st.vx-(st.vx*dx+st.vz*dz)*dx;
            const tz=st.vz-(st.vx*dx+st.vz*dz)*dz;
            const fric=Math.exp(-h*1.15); /* raclage qui ralentit */
            st.vx-=tx*(1-fric);st.vz-=tz*(1-fric);
            st.yawRate*=Math.exp(-h*1.2);
            /* Raclage : le nez s'aligne progressivement le long du mur,
               comme dans les jeux arcade, au lieu de rester planté
               en biais contre l'obstacle. */
            const tSpeed=Math.hypot(tx,tz);
            if(tSpeed>3){
              const want=Math.atan2(-tz,tx);
              let diff=want-st.heading;
              diff=Math.atan2(Math.sin(diff),Math.cos(diff));
              if(Math.abs(diff)<1.45)st.heading+=diff*(1-Math.exp(-h*2.5));
            }
          }
          vf=st.vx*fx+st.vz*fz;vr=st.vx*rx+st.vz*rz;
        }
      }
    }
  }
  const fx=Math.cos(st.heading),fz=-Math.sin(st.heading);
  const rx=Math.sin(st.heading),rz=Math.cos(st.heading);
  /* Suspension : la caisse suit la moyenne des 4 roues sur
     ressorts/amortisseurs (montée de trottoir absorbée, pas de saut) */
  tire=computeTireState(st,P,tirePlan);
  if(dt>0){
    const suspOmega=P.rollOmega?P.rollOmega*1.05:7.5;
    const springK=suspOmega*suspOmega,dampC=2*0.62*suspOmega;
    /* Amortissement relatif à la montée régulière de la pente
       (pont, rampe, collines) : sans ça la caisse prenait du
       retard sur le tablier en montée et flottait en descente
       (bug pneus pont). Au plat et sur bordure, inchangé. */
    const expectedRise=(tire.slope||0)*vf;
    st.bodyVY+=((tire.avgH-st.bodyY)*springK-
      (st.bodyVY-expectedRise)*dampC)*dt;
    st.bodyVY=Math.max(-3.0,Math.min(3.0,st.bodyVY));
    st.bodyY+=st.bodyVY*dt;
    /* Suivi direct du relief moyen : à vitesse élevée sur une
       colline, le ressort seul prend du retard et les roues
       devaient s'étirer loin des arches pour toucher le sol
       (bug « pneus qui se lèvent / désalignés »). La caisse colle
       au relief, la dynamique reste dans tangage/roulis. */
    st.bodyY+=(tire.avgH-st.bodyY)*(1-Math.exp(-dt*5));
    if(Math.abs(tire.avgH-st.bodyY)<0.0015&&Math.abs(st.bodyVY)<0.02){
      st.bodyY=tire.avgH;st.bodyVY=0;
    }
    const pk=1-Math.exp(-dt*16); /* terrain suivi de près, dynamique lissée à part */
    st.tirePitch+=(tire.pitch-st.tirePitch)*pk;
    st.tireRoll+=(tire.roll-st.tireRoll)*pk;
  }else{st.bodyY=tire.avgH;st.tirePitch=tire.pitch;st.tireRoll=tire.roll;}
  st.tirePrevH=st.tirePrevH||[0,0,0,0];
    for(let wi=0;wi<4;wi++)st.tirePrevH[wi]=tire.wheels[wi].h;
  st.tire=tire;
  st.vf=vf;st.vr=vr;
  st.vx=fx*vf+rx*vr;st.vz=fz*vf+rz*vr;
  const smK=1-Math.exp(-Math.max(dt,0.001)*9);
  st.axSmooth+=(ax-st.axSmooth)*smK;
  st.aySmooth+=(ay-st.aySmooth)*smK;
  /* Roulis/tangage de caisse sur ressorts (2e ordre, par modele) :
     signes visuels rig (avant +Z, gauche +X) : virage a gauche =
     caisse penchee a droite (roll>0), acceleration = nez leve
     (pitch<0), freinage = plongee (pitch>0). */
  if(st.bodyRoll===undefined){st.bodyRoll=0;st.bodyRollV=0;st.bodyPitch=0;st.bodyPitchV=0;}
  if(dt>0){
    const rollT=Math.max(-0.115,Math.min(0.115,-st.aySmooth*(P.rollGain||0.004)));
    const pitchT=Math.max(-0.075,Math.min(0.075,-st.axSmooth*(P.pitchGain||0.0033)));
    const ro=P.rollOmega||7.2,po=P.pitchOmega||7.8;
    st.bodyRollV+=((rollT-st.bodyRoll)*ro*ro-2*0.55*ro*st.bodyRollV)*dt;
    st.bodyRoll+=st.bodyRollV*dt;
    st.bodyPitchV+=((pitchT-st.bodyPitch)*po*po-2*0.60*po*st.bodyPitchV)*dt;
    st.bodyPitch+=st.bodyPitchV*dt;
  }
  const latSlip=Math.atan2(Math.abs(vr),Math.abs(vf)+1);
  const slip=Math.max(0,Math.min(1,Math.max((latSlip-0.07)*3.2,longSlip,
    hand&&Math.abs(vf)>4?0.55:0)));
  const muUse=Math.min(1.2,Math.hypot(ax,ay)/Math.max(4,(P.mu||1.1)*9.81));
  return{vf,vr,accel:ax,headingRate:st.yawRate,hit,boosting,slip,
    longSlip:Math.min(1,longSlip),latSlip,muUse,
    drifting:st.drift>0.3&&Math.abs(vr)>2.5,
    loadFront:Math.max(0.24,Math.min(0.80,(P.frontWeight??0.52)
      -ax*(P.cgHeight||0.47)/(9.81*(P.wheelbase||2.9)))),
    bodyRoll:st.bodyRoll||0,bodyPitch:st.bodyPitch||0,
    alphaFront:st.steer-Math.atan2(vr,Math.abs(vf)+2),
    alphaRear:-Math.atan2(vr,Math.abs(vf)+2),
    ax,ay,engineOn,manual,semi,clutch,clutchEngage,engageFactor,
    realisticClutch,lugging,launchJudder:st.launchJudder>0,stalled:st.stalled,
    tire,bodyY:st.bodyY,tirePitch:st.tirePitch,tireRoll:st.tireRoll,
    surfaceGrip:tire.grip,surfaces:tire.surfaces,
    handHold:hand&&Math.abs(vf)<1.35,
    gear:manual?(st.manualGear<0?'R':st.manualGear===0?'N':String(st.manualGear)):null,
    rpm:manual?st.manualRpm:null};
}
const GEAR_TOPS=[0.20,0.31,0.43,0.56,0.70,0.84,0.96,1.12];
const GEAR_TOPS_6=[0.24,0.38,0.54,0.72,0.90,1.12];
function gearForSpeed(vf,vmax,electric,profile){
  if(vf<-0.4)return{gear:'R',rpm:Math.min(1,0.16+Math.abs(vf)/13)};
  if(electric)return{gear:'D',rpm:Math.min(1,Math.abs(vf)/vmax)};
  const f=Math.abs(vf)/vmax;
  if(f<0.008)return{gear:'N',rpm:0.11};
  const base=(profile&&profile.gears===6)?GEAR_TOPS_6:GEAR_TOPS;
  const scale=(profile&&profile.gearScale)||1;
  if(gearForSpeed._base!==base||gearForSpeed._scale!==scale){
    gearForSpeed._base=base;gearForSpeed._scale=scale;
    gearForSpeed._tops=base.map((v,i)=>i===base.length-1?v:v*scale);
  }
  const tops=gearForSpeed._tops;
  let g=0;while(g<tops.length-1&&f>tops[g])g++;
  const lo=g===0?0:tops[g-1]*0.80,hi=tops[g];
  const t=Math.max(0,Math.min(1,(f-lo)/(hi-lo)));
  const rpm=g===0?0.15+0.85*t:0.34+0.66*t;
  return{gear:String(g+1),rpm};
}
/* ================= Ville downtown (plan pur, testable) =================
   Ville originale inspirée de l'ambiance d'un centre-ville type GTA
   (downtown, avenues, quartier d'affaires) : aucun asset ni carte copiée.
   Échelle réaliste : 880 m de côté, îlots d'environ 85 m, boulevard central
   de 28 m, avenues de 22 m (4 voies + stationnement), rues de 14 m,
   rocade périphérique. Le plan est généré en données pures (aucun THREE)
   pour pouvoir être testé en Node ; buildCity() ne fait que le rendre. */


export { physicsStep, gearForSpeed, gearTopFrac, tireKinematics, ackermannSteer, wheelLocalYForGround };

