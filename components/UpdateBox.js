// Actualizar sin salir de la app, igual que en Numilandia y Platilandia. Lo nativo está en Updater.java.
let UP={step:'idle'};
const mb=b=>(b/1048576).toFixed(2);
const upPct=()=>UP.total>0?Math.floor(UP.got/UP.total*100):0;
const upLine=()=>UP.total>0?`Descargando… ${upPct()} % (${mb(UP.got)} de ${mb(UP.total)} MB)`:'Descargando…';
function updateBox(latest,later){const b=(a,t,c='')=>`<button class="${c}" data-a="${a}">${t}</button>`;
  if(UP.step==='idle'&&!latest)return '';let t,p,k;
  if(UP.step==='idle'){t=`Hay una versión nueva (${latest})`;p=NAT?'Se descarga aquí mismo y se instala encima: tus datos se quedan.':'Descárgala e instálala encima: tus datos se quedan.';k=b('getupd',NAT?'Actualizar':'Descargar','p')+(later?b('later','Ahora no'):'')}
  else if(UP.step==='downloading'){t='Actualizando';p=`<span id="ub-l">${upLine()}</span><div class="ub-bar"><i id="ub-i" style="width:${upPct()}%"></i></div>`;k=b('updcancel','Cancelar')}
  else if(UP.step==='ready'){t=`La versión ${UP.version} está lista`;p=UP.blocked?'Falta un paso: Android pide permitir que esta app instale actualizaciones. Toca «Dar permiso», activa la opción y vuelve.':'Ya se descargó y se comprobó. Toca «Instalar» y confirma: tus datos se quedan.';k=b('updinstall',UP.blocked?'Dar permiso':'Instalar','p')}
  else{t='No se pudo actualizar';p=esc(UP.why)+'.';k=b('getupd','Reintentar','p')+b('updweb','Descargar en el navegador')}
  return `<div class="note" role="status"><b>${t}</b><p>${p}</p><div class="row">${k}</div></div>`}
/* Avisos de Updater.java. Devuelve true si hay que volver a dibujar */
function upEvent(x){if(x.step==='progress'){if(UP.step!=='downloading')return false;UP.got=x.got;UP.total=x.total;const l=document.getElementById('ub-l');if(l){l.textContent=upLine();document.getElementById('ub-i').style.width=upPct()+'%'}return false}
  UP=x;return true}
