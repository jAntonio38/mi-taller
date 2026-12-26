// Animación mientras se conecta: la señal viaja del escáner al auto y la aureola gira hasta cerrarse.
const STEPS=['Bluetooth','Escáner','Auto'];
const connectHtml=(txt,ph)=>`<section class="con" id="con" data-ph="${ph}"><svg viewBox="0 0 320 180" aria-hidden="true">
<g class="ondas"><circle cx="56" cy="104" r="26"/><circle cx="56" cy="104" r="26"/><circle cx="56" cy="104" r="26"/></g>
<g class="obd"><path d="M34 88h44l-5 34H39z"/><path class="pin" d="M43 97h26M45 106h22"/><circle class="luz" cx="56" cy="115" r="2.6"/></g>
<path class="cable" d="M80 106C120 106 118 150 156 150S182 132 196 126"/><path class="pulso" pathLength="100" d="M80 106C120 106 118 150 156 150S182 132 196 126"/>
<g transform="translate(170 18) scale(1.35)"><ellipse class="aro0" cx="54" cy="22" rx="19" ry="7"/><ellipse class="aro1" pathLength="100" cx="54" cy="22" rx="19" ry="7"/>${carSvg('auto')}<path class="barrido" d="M14 36h80"/></g></svg>
<p class="con-t" id="con-t" role="status">${txt}</p><ol>${STEPS.map(s=>`<li>${s}</li>`).join('')}</ol></section>`;
/* Cambia de paso sin volver a empezar la animación */
function connectStep(txt,ph){const e=document.getElementById('con');if(!e)return false;e.dataset.ph=ph;document.getElementById('con-t').textContent=txt;return true}
