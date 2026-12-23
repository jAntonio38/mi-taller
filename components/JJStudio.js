/* Sello de JJ Studio: el mismo dibujo y la misma animación que en JJMusik, Numilandia y Platilandia */
let sealN=0;const jjSeal=(mode,cls)=>{const u='jjs'+(++sealN),C={mono:['#3b2a7a','#12224f'],cinta:['#12224f','#3b2a7a'],linea:'#12224f',oro:'#ffc21a'};return `<svg class="jjs-seal jjs-${mode} ${cls}" viewBox="0 0 200 200" role="img" aria-label="JJ Studio">
      <defs>
        <linearGradient id="${u}m" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${C.mono[0]}" /><stop offset="1" stop-color="${C.mono[1]}" />
        </linearGradient>
        <linearGradient id="${u}c" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="${C.cinta[0]}" /><stop offset="1" stop-color="${C.cinta[1]}" />
        </linearGradient>
        <linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffd84d" /><stop offset="1" stop-color="#ffb000" />
        </linearGradient>
      </defs>
      <rect class="jjs-fondo" x="14" y="14" width="172" height="172" rx="52" fill="url(#${u}m)" stroke="${C.oro}" stroke-opacity=".55" stroke-width="3" />
      <g class="jjs-chispa">
        <path d="M100 14 l22 46 50 7 -36 35 9 50 -45 -24 -45 24 9 -50 -36 -35 50 -7z" fill="url(#${u}b)" stroke="#e59a00" stroke-width="6" stroke-linejoin="round" />
        <path d="M44 94 q0 -62 56 -62 q56 0 56 62" fill="none" stroke="${C.linea}" stroke-width="8" stroke-linecap="round" />
        <ellipse cx="86" cy="96" rx="7" ry="10" fill="${C.linea}" /><ellipse cx="114" cy="96" rx="7" ry="10" fill="${C.linea}" />
        <circle cx="88" cy="92" r="2.6" fill="#fff" /><circle cx="116" cy="92" r="2.6" fill="#fff" />
        <circle cx="74" cy="112" r="7" fill="#ff7aa8" opacity=".7" /><circle cx="126" cy="112" r="7" fill="#ff7aa8" opacity=".7" />
        <path d="M90 114 q10 10 20 0" fill="none" stroke="${C.linea}" stroke-width="5" stroke-linecap="round" />
      </g>
      <rect class="jjs-copa" x="24" y="78" width="36" height="48" rx="14" fill="url(#${u}m)" stroke="${C.oro}" stroke-width="4" />
      <rect class="jjs-copa" x="140" y="78" width="36" height="48" rx="14" fill="url(#${u}m)" stroke="${C.oro}" stroke-width="4" />
      <path class="jjs-sonrisa" d="M58 150 q42 22 84 0" fill="none" stroke="${C.oro}" stroke-width="7" stroke-linecap="round" />
      <text class="jjs-j jjs-jI" x="78" y="140" text-anchor="middle" fill="${C.oro}">J</text>
      <text class="jjs-j jjs-jD" x="116" y="140" text-anchor="middle" fill="${C.oro}">J</text>
      <path class="jjs-brillo" d="M150 38 l6 15 15 6 -15 6 -6 15 -6 -15 -15 -6 15 -6z" fill="${C.oro}" stroke="#fff" stroke-width="3" stroke-linejoin="round" />
      <g class="jjs-cinta">
        <path d="M16 163 h168 l-11 14 11 14 h-168 l11 -14z" fill="url(#${u}c)" stroke="${C.oro}" stroke-opacity=".6" stroke-width="1.5" />
        <text x="100" y="184" text-anchor="middle" fill="${C.oro}" font-size="18" letter-spacing=".5">JJ Studio</text>
      </g>
    </svg>`};
const jjSky='<svg class="jjs-sky" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+[
  [8, 12, 0.5, 0], [22, 30, 0.35, 0.8], [35, 8, 0.4, 1.6], [62, 14, 0.55, 0.4], [80, 26, 0.35, 1.2], [92, 9, 0.45, 2],
  [12, 70, 0.4, 1.4], [26, 88, 0.5, 0.2], [74, 80, 0.4, 1.8], [90, 64, 0.5, 0.6], [55, 92, 0.35, 1], [45, 22, 0.3, 2.2],
].map(([x,y,r,d])=>`<circle cx="${x}" cy="${y}" r="${r}" style="animation-delay:${d}s"/>`).join('')+'</svg><div class="jjs-glow" aria-hidden="true"></div>';
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function jjIntro(){const d=document.createElement('div');d.className='jjs-splash';d.innerHTML=jjSky+jjSeal(calm()?'still':'intro','jjs-splash-seal');
  const leave=()=>{d.classList.add('jjs-leaving');setTimeout(()=>d.remove(),420)};d.onclick=leave;setTimeout(leave,calm()?1300:3100);document.body.append(d)}
const jjCard=()=>`<button type="button" class="jjs-card" id="jjc" data-a="jj" style="margin-top:28px" aria-label="Mi taller está hecha por JJ Studio. Toca para ver la animación.">${jjSky}${jjSeal('still','jjs-card-seal')}<span class="jjs-card-text"><strong>Hecho con cariño por JJ Studio</strong><span>Mi taller es una app de JJ Studio.</span></span></button>`;
