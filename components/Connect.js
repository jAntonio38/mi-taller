// Mientras se conecta: el auto aparece como holograma y una luz lo recorre hasta materializarlo. Al terminar sigue
// en el mismo lugar del tablero, sin cambio brusco.
const steps=()=>['Bluetooth','Escáner',Voz.moto()?'Moto':'Auto'];
const connectHtml=(txt,ph)=>`<section class="con" id="con" data-ph="${ph}"><div class="auto3d" id="con3d"></div><p class="con-t" id="con-t" role="status">${txt}</p><ol>${steps().map(s=>`<li>${s}</li>`).join('')}</ol></section>`;
/* Cambia de paso sin volver a empezar la animación */
function connectStep(txt,ph){const e=document.getElementById('con');if(!e)return false;e.dataset.ph=ph;const t=document.getElementById('con-t');if(t.textContent!==txt){t.textContent=txt;t.style.animation='none';void t.offsetWidth;t.style.animation=''}Car3D.phase(ph);return true}
