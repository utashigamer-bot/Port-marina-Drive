// Port Marina Drive — vue cockpit BMW (demandée le 2027-01-02).
// Habitacle générique BMW dessiné par Jarvis : les modèles 3D des 11 BMW
// n'ont pas d'intérieur exploitable proprement, donc on ne bricole rien sur
// les carrosseries et on ne présente pas ceci comme l'intérieur exact d'un
// modèle. Volant qui tourne avec le braquage réel, tableau de bord sombre,
// combiné intégré (vitesse, compte-tours, rapport), écran central, montants
// qui ne cachent pas la route. Les rétroviseurs vivants viennent du moteur
// (src/player/vehicle.js, vue intérieure), à 8 images/s pour la fluidité.

const SVG = `
<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs>
  <linearGradient id="cpDash" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#232830"/><stop offset=".18" stop-color="#14181f"/>
    <stop offset=".55" stop-color="#0b0e13"/><stop offset="1" stop-color="#05070a"/>
  </linearGradient>
  <linearGradient id="cpDashTop" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#31363f"/><stop offset="1" stop-color="#171b22"/>
  </linearGradient>
  <linearGradient id="cpScreen" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#0d2138"/><stop offset=".55" stop-color="#081426"/>
    <stop offset="1" stop-color="#050b16"/>
  </linearGradient>
  <linearGradient id="cpPillar" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#05070a"/><stop offset=".75" stop-color="#161a21"/>
    <stop offset="1" stop-color="#232830"/>
  </linearGradient>
  <linearGradient id="cpPillarR" x1="1" y1="0" x2="0" y2="0">
    <stop offset="0" stop-color="#05070a"/><stop offset=".75" stop-color="#161a21"/>
    <stop offset="1" stop-color="#232830"/>
  </linearGradient>
  <radialGradient id="cpHub" cx=".5" cy=".38" r=".75">
    <stop offset="0" stop-color="#2b3038"/><stop offset=".7" stop-color="#14181f"/>
    <stop offset="1" stop-color="#090c10"/>
  </radialGradient>
  <pattern id="cpCarbon" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="14" height="14" fill="#101318"/>
    <rect width="7" height="7" fill="#1a1f27"/><rect x="7" y="7" width="7" height="7" fill="#1a1f27"/>
  </pattern>
</defs>

<!-- toit et montants : fins, aux bords, la route reste dégagée -->
<path d="M0 0 H1600 V26 Q800 62 0 26 Z" fill="#0a0d12"/>
<path d="M0 0 L105 0 L235 560 L165 900 L0 900 Z" fill="url(#cpPillar)"/>
<path d="M1600 0 L1495 0 L1365 560 L1435 900 L1600 900 Z" fill="url(#cpPillarR)"/>
<path d="M105 0 L235 560" stroke="rgba(255,255,255,.10)" stroke-width="3"/>
<path d="M1495 0 L1365 560" stroke="rgba(255,255,255,.10)" stroke-width="3"/>

<!-- planche de bord -->
<path d="M0 900 L0 640 Q260 560 560 548 L1040 548 Q1340 560 1600 640 L1600 900 Z" fill="url(#cpDash)"/>
<path d="M0 640 Q260 560 560 548 L1040 548 Q1340 560 1600 640 L1600 668 Q1340 590 1040 578 L560 578 Q260 590 0 668 Z" fill="url(#cpDashTop)"/>
<path d="M0 668 Q260 590 560 578 L1040 578 Q1340 590 1600 668" fill="none" stroke="rgba(143,195,242,.55)" stroke-width="3"/>
<path d="M40 700 Q800 618 1560 700" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2" stroke-dasharray="7 6"/>
<!-- bande carbone et éclairage d'ambiance -->
<path d="M120 716 Q800 640 1480 716 L1480 756 Q800 682 120 756 Z" fill="url(#cpCarbon)" opacity=".85"/>
<path d="M120 760 Q800 686 1480 760" fill="none" stroke="#1c69d4" stroke-width="4" opacity=".8"/>

<!-- aérateurs -->
<g fill="#05070a" stroke="rgba(255,255,255,.22)" stroke-width="2">
  <rect x="300" y="612" width="150" height="42" rx="12"/>
  <rect x="1150" y="612" width="150" height="42" rx="12"/>
  <rect x="1330" y="628" width="120" height="40" rx="12"/>
</g>
<g stroke="rgba(255,255,255,.30)" stroke-width="3">
  <path d="M312 626 H438 M312 640 H438"/><path d="M1162 626 H1288 M1162 640 H1288"/>
  <path d="M1342 642 H1438 M1342 655 H1438"/>
</g>

<!-- combiné intégré, derrière le volant -->
<g>
  <rect x="372" y="428" width="416" height="196" rx="42" fill="#04070c" stroke="rgba(143,195,242,.4)" stroke-width="2"/>
  <path d="M428 570 A58 58 0 1 1 526 570" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="8" stroke-linecap="round"/>
  <path id="cp-spd-arc" d="M428 570 A58 58 0 1 1 526 570" fill="none" stroke="#8fc3f2" stroke-width="8" stroke-linecap="round" stroke-dasharray="0 400"/>
  <path d="M634 570 A58 58 0 1 1 732 570" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="8" stroke-linecap="round"/>
  <path d="M736 524 A58 58 0 0 1 732 570" fill="none" stroke="#e22739" stroke-width="8" stroke-linecap="round" opacity=".9"/>
  <path id="cp-rpm-arc" d="M634 570 A58 58 0 1 1 732 570" fill="none" stroke="#ffb02e" stroke-width="8" stroke-linecap="round" stroke-dasharray="0 400"/>
  <text x="580" y="492" text-anchor="middle" font-family="Barlow Condensed,system-ui" font-size="30" font-weight="800" fill="#8fc3f2" id="cp-gear">D1</text>
  <text x="580" y="558" text-anchor="middle" font-family="Barlow Condensed,system-ui" font-size="64" font-weight="800" fill="#ffffff" id="cp-speed">0</text>
  <text x="580" y="606" text-anchor="middle" font-family="Barlow,system-ui" font-size="17" letter-spacing="3" fill="rgba(255,255,255,.75)">km/h</text>
  <text x="477" y="606" text-anchor="middle" font-family="Barlow,system-ui" font-size="14" fill="rgba(255,255,255,.6)">0 — 300</text>
  <text x="683" y="606" text-anchor="middle" font-family="Barlow,system-ui" font-size="14" fill="rgba(255,255,255,.6)">tr/min ×1000</text>
</g>

<!-- écran central -->
<g>
  <rect x="896" y="486" width="400" height="190" rx="20" fill="url(#cpScreen)" stroke="rgba(143,195,242,.45)" stroke-width="2"/>
  <path d="M896 540 H1296" stroke="rgba(143,195,242,.35)" stroke-width="2"/>
  <text x="922" y="526" font-family="Barlow Condensed,system-ui" font-size="27" font-weight="800" letter-spacing="2" fill="#ffffff" id="cp-car">BMW</text>
  
  <path d="M940 650 Q1020 580 1090 622 T1240 566" fill="none" stroke="#1c69d4" stroke-width="7" stroke-linecap="round"/>
  <circle cx="1090" cy="622" r="11" fill="#ffffff" stroke="#1c69d4" stroke-width="5"/>
  <text x="922" y="656" font-family="Barlow,system-ui" font-size="19" fill="rgba(255,255,255,.85)">Palerme · conduite libre</text>
  <g><rect x="922" y="570" width="86" height="8" rx="4" fill="#8fc3f2"/><rect x="1016" y="570" width="86" height="8" rx="4" fill="#0b3d91"/><rect x="1110" y="570" width="86" height="8" rx="4" fill="#e22739"/></g>
</g>

<!-- commandes de console -->
<g font-family="Barlow,system-ui" font-size="16" fill="rgba(255,255,255,.8)" text-anchor="middle">
  <rect x="900" y="706" width="392" height="58" rx="16" fill="#0a0e14" stroke="rgba(255,255,255,.16)"/>
  <text x="962" y="742">CLIM 21°</text><text x="1096" y="742">AUTO</text><text x="1230" y="742">MODE M</text>
  <circle cx="1096" cy="800" r="34" fill="url(#cpHub)" stroke="rgba(255,255,255,.3)" stroke-width="2"/>
  <circle cx="1096" cy="800" r="13" fill="#1c69d4"/>
</g>

<!-- panneaux de porte -->
<path d="M0 900 L0 700 Q120 680 210 720 L240 900 Z" fill="#0d1016"/>
<path d="M1600 900 L1600 700 Q1480 680 1390 720 L1360 900 Z" fill="#0d1016"/>
<rect x="52" y="748" width="120" height="20" rx="10" fill="#1c212a" stroke="rgba(255,255,255,.2)"/>
<rect x="1428" y="748" width="120" height="20" rx="10" fill="#1c212a" stroke="rgba(255,255,255,.2)"/>

<!-- volant BMW : tourne avec le braquage réel -->
<g id="cp-wheel">
  <circle cx="580" cy="742" r="178" fill="none" stroke="#0a0c10" stroke-width="44"/>
  <circle cx="580" cy="742" r="178" fill="none" stroke="#232830" stroke-width="32"/>
  <circle cx="580" cy="742" r="178" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="3"/>
  <path d="M580 742 L420 690 Q580 742 740 690 L580 742 L580 908" fill="none" stroke="#14181f" stroke-width="50" stroke-linecap="round"/>
  <path d="M580 742 L420 690 Q580 742 740 690 L580 742 L580 908" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="3"/>
  <g fill="#0b0e13" stroke="rgba(255,255,255,.25)" stroke-width="2">
    <rect x="438" y="682" width="72" height="42" rx="12"/>
    <rect x="650" y="682" width="72" height="42" rx="12"/>
  </g>
  <circle cx="580" cy="742" r="82" fill="url(#cpHub)" stroke="rgba(255,255,255,.22)" stroke-width="2"/>
  <circle cx="580" cy="726" r="32" fill="#05070a" stroke="#dfe7ef" stroke-width="5"/>
  <path d="M580 694 A32 32 0 0 1 612 726 L580 726 Z" fill="#1c69d4"/>
  <path d="M580 758 A32 32 0 0 1 548 726 L580 726 Z" fill="#1c69d4"/>
  <path d="M548 726 A32 32 0 0 1 580 694 L580 726 Z" fill="#ffffff"/>
  <path d="M612 726 A32 32 0 0 1 580 758 L580 726 Z" fill="#ffffff"/>
  <g><rect x="548" y="888" width="20" height="10" fill="#8fc3f2"/><rect x="570" y="888" width="20" height="10" fill="#0b3d91"/><rect x="592" y="888" width="20" height="10" fill="#e22739"/></g>
</g>
</svg>`;

const CSS = `
#pmd-cockpit{position:fixed;inset:0;z-index:44;pointer-events:none;display:none}
body.pmd-cockpit #pmd-cockpit{display:block}
#pmd-cockpit svg{width:100%;height:100%;display:block}
#cp-wheel{will-change:transform;transform-origin:580px 742px}
body.pmd-cockpit #pmd-cluster,body.pmd-cockpit #pmd-hud .objectif{display:none !important}
body.pmd-cockpit .hz-map{z-index:9998 !important}
body.pmd-cockpit #pmd-hud .pausebtn{top:14px !important}
body.pmd-cockpit #pmd-cambtn{top:68px !important}
body.pmd-cockpit #pmd-cmdbtn{top:122px !important}
html.pmd-phone body.pmd-cockpit #pmd-hud .pausebtn{top:64px !important}
html.pmd-phone body.pmd-cockpit #pmd-cambtn{top:64px !important}
html.pmd-phone body.pmd-cockpit #pmd-cmdbtn{top:64px !important}
html.pmd-phone body.pmd-cockpit .hz-map{left:14px !important;right:auto !important;top:116px !important;transform:none !important}
`;

export function initCockpit({ isActive, carName, gearLabel }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const root = document.createElement('div');
  root.id = 'pmd-cockpit';
  root.innerHTML = SVG;
  document.body.append(root);
  const wheel = root.querySelector('#cp-wheel');
  const speedEl = root.querySelector('#cp-speed');
  const gearEl = root.querySelector('#cp-gear');
  const carEl = root.querySelector('#cp-car');
  const spdArc = root.querySelector('#cp-spd-arc');
  const rpmArc = root.querySelector('#cp-rpm-arc');
  let shown = false, dispSteer = 0, lastTxt = '', raf = 0;

  function frame() {
    raf = 0;
    if (!shown) return;
    const car = window.__PMD?.car;
    if (car) {
      // braquage réel : positif = gauche, le volant tourne dans le même sens
      const target = Math.max(-0.62, Math.min(0.62, car.steer || 0));
      dispSteer += (target - dispSteer) * 0.35;
      wheel.style.transform = `rotate(${(-dispSteer * 230).toFixed(1)}deg)`;
      const kmh = Math.abs(car.vf || 0) * 3.6;
      const rpmRaw = car._bmwRpm || 0;
      const rpm = rpmRaw <= 1.2 ? rpmRaw * 8000 : rpmRaw;
      spdArc.style.strokeDasharray = (Math.min(1, kmh / 300) * 245).toFixed(1) + ' 400';
      rpmArc.style.strokeDasharray = (Math.max(0, Math.min(1, (rpm - 700) / 7300)) * 245).toFixed(1) + ' 400';
      const txt = Math.round(kmh) + '|' + gearLabel();
      if (txt !== lastTxt) {
        lastTxt = txt;
        speedEl.textContent = String(Math.round(kmh));
        gearEl.textContent = gearLabel();
      }
    }
    raf = requestAnimationFrame(frame);
  }

  setInterval(() => {
    const on = !!isActive();
    if (on === shown) return;
    shown = on;
    document.body.classList.toggle('pmd-cockpit', on);
    if (on) {
      carEl.textContent = carName();
      lastTxt = '';
      if (!raf) raf = requestAnimationFrame(frame);
    }
  }, 200);

  return { root, get shown() { return shown; } };
}
