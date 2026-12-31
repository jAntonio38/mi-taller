// Pantallas y datos de la app.
{
const $=q=>document.querySelector(q),main=$('#main');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9Ñ]/g,'');
const ST=['Recibido','En diagnóstico','Esperando piezas','En reparación','Listo','Entregado'];
const money=n=>'$'+(+n||0).toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=t=>new Date(t).toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'});
const L={st:'off',sim:false,can:true,name:'',txt:'',err:'',devs:[],pids:[],mix:[],pick:['0C'],vin:'',sw:[],mon:null,one:'',hold:false,ph:0,sweep:false};const sleep=ms=>new Promise(r=>setTimeout(r,ms));let wait=null,chain=Promise.resolve(),gen=0,addr='';
/* Un comando a la vez; la app nativa contesta con window.elm(evento,dato) */
function native(c,ms=6000){return new Promise((ok,no)=>{const t=setTimeout(()=>{wait=null;no(Error('timeout'))},ms);wait={ok:x=>{clearTimeout(t);wait=null;ok(x)},no:x=>{clearTimeout(t);wait=null;no(Error(x))}};Dev.send(c)})}
const ask=(c,ms)=>L.sim?Promise.resolve(sim.ask(c)):(chain=chain.catch(()=>{}).then(()=>native(c,ms)));
const fail=(t,voz)=>{if(voz)Voz.di(voz);recStop();gen++;L.st='off';L.err=t;S.clr=false;wait?.no('closed');if(NAT)Dev.close();if(view()[0]==='escaner')draw(true)};
const say=(t,ph)=>{const was=L.st;L.st='busy';L.txt=t;L.ph=ph;if(view()[0]==='escaner'&&!(was==='busy'&&connectStep(t,ph)))draw(true)};
const carReset=()=>{grReset();Object.assign(L,{sen:null,iaErr:'',vin:'',sw:[],mon:null,known:false,vpw:false,esp:null,q:'',vinSt:'',tipo:'',color:'',xray:null,sel:''});S.frz=null};
async function ready4(g){say('¡Conectado!',3);await sleep(700);if(g!==gen)return;L.st='on';L.err='';L.sweep=true;Voz.di('conectado');if(LIVE.mil!=null)Voz.di(LIVE.mil?'checkon':'checkoff');if(view()[0]==='escaner')draw(true);whoIs()}
/* Qué datos tiene este auto; la batería la mide el propio escáner */
async function findPids(){const has=new Set();for(const b of[0,0x20,0x40]){if(b&&!has.has(b.toString(16)))break;decodeMask(await ask('01'+b.toString(16).padStart(2,'0'),6000),L.can,b).forEach(x=>has.add(x))}
  L.pids=PID_ORDER.filter(k=>has.size?has.has(k):['05','04','0D'].includes(k));
  if(decodeVolt(await ask('ATRV'))!=null)L.pids.splice(1,0,'RV');L.mix=mixPids(has);L.sec='auto';let pk=[];try{pk=JSON.parse(Dev.getPref('graf')||'[]')}catch{}L.pick=pk.filter(k=>grAll().includes(k)).slice(0,GR_MAX);if(!L.pick.length)L.pick=['0C',...['11','0B','05'].filter(k=>L.pids.includes(k)).slice(0,1)];await milRead()}
async function milRead(){const r=await ask('0101');L.count=decodeCount(r,L.can);LIVE.mil=decodeMil(r,L.can)??LIVE.mil;L.mon=decodeMon(r,L.can)??L.mon}
/* GM anterior al VIN por OBD2. Va todo en un solo turno porque cambia a quién se le habla, y al final siempre se deja como estaba */
const readGm=()=>(chain=chain.catch(()=>{}).then(async()=>{const out=[];try{if(!/OK/.test(await native('ATSH6C10F1')))return decodeGm([]);await native('ATAL');for(const c of GM_BLOCKS)out.push(await native(c,4000))}finally{await native('ATSH686AF1');await native('ATNL')}return decodeGm(out)}));
/* Número de serie y software: se piden una vez, ya con el tablero a la vista */
async function whoIs(){const g=gen;try{let v=decodeVin(await ask('0902',8000),L.can),sw=decodeText(await ask('0904',8000),L.can,4,16);if(g!==gen)return;
  if(!v&&L.vpw&&!L.sim){const x=await readGm();if(g!==gen)return;v=x.vin;if(!sw.length)sw=x.sw}
  L.vin=v;L.sw=sw;L.known=true;if(L.sim)L.esp=SIM_ESP;else lookVin(v||carOrder()?.vin);
  const o=v&&!L.sim&&!S.scan.oid&&list().find(o=>o.status<5&&norm(o.vin)===v);if(o){pick(o.id);Voz.di('reconocido');toast(cual('Reconocí el auto: ','Reconocí la moto: ')+o.plate+'.')}if(view()[0]==='escaner')draw()}catch{}}
/* Datos que el auto guardó en el momento de la falla */
async function readFreeze(){const c=freezeDtc(await ask('020200',6000),L.can);if(!c)return null;const d=[];
  for(const k of FREEZE){const v=decodePID(await ask('02'+k+'00',4000),L.can,parseInt(k,16),0x42);if(v!=null)d.push([k,v])}return d.length?{c,d,...(L.sim?{sim:true}:{})}:null}
async function boot(){const g=gen;try{say('Hablando con el escáner…',1);liveReset();carReset();L.one='';
  await ask('ATZ',8000);for(const c of['ATE0','ATL0','ATH0','ATSP0'])await ask(c);if(g!==gen)return;
  Voz.di('computadora');say('Buscando la computadora '+cual('del auto…','de la moto…'),2);const r=await ask('0100',20000);if(g!==gen)return;
  if(!/41 ?00/.test(r))return fail('El escáner conectó, pero el auto no contesta. Revisa que esté bien enchufado y que el switch esté abierto.','nocontesta');
  const n=(await ask('ATDPN')).replace(/[^0-9A-Z]/g,'');L.vpw=/2$/.test(n);L.can=/[6-9A-C]$/.test(n);if(L.can)await ask('ATH1');
  // Más rápido: sin espacios, y con un «1» al final para no esperar otras respuestas (si este escáner lo entiende)
  await ask('ATS0');await findPids();if(decodePID(await ask('010C1'),L.can,12)!=null)L.one='1';
  if(g===gen)await ready4(g)}catch(e){if(g===gen)fail('El escáner dejó de contestar. Desenchúfalo, vuelve a enchufarlo e intenta otra vez.','noconecta')}}
async function practice(){const g=++gen;L.sim=true;L.can=true;L.one='1';L.err='';liveReset();carReset();sim.ok=false;Voz.di('practica');Voz.di('buscando');
  say('Buscando el escáner…',0);await sleep(1100);if(g!==gen)return;say('Hablando con el escáner…',1);await sleep(1100);if(g!==gen)return;say('Buscando la computadora '+cual('del auto…','de la moto…'),2);await sleep(1300);if(g!==gen)return;await findPids();await ready4(g)}
/* Avisos por cambios: arranque, paro, temperatura normal y revoluciones muy altas */
function senal(k,v){const e=L.sen||={};if(k==='0C'){const on=v>400?true:v<100?false:e.on;if(e.on!=null&&on!==e.on)Voz.di(on?'encendido':'apagado');e.on=on;if(v>5500)Voz.aviso('altas')}
  if(k==='05'){if(v<70)e.frio=true;else if(v>=82&&e.frio){e.frio=false;Voz.di('tibio')}}}
/* Solo se leen los datos de la sección que se está viendo, para que todo vaya rápido */
const secPids=()=>L.sec==='mezcla'?L.mix:L.sec==='grafica'?L.pick.filter(k=>k!=='0C'):L.sec==='auto'?L.pids.filter(k=>['05','RV','0D'].includes(k)):L.pids;
/* Lectura continua: las revoluciones van en todas las vueltas y los demás datos se turnan */
let living=false;
/* Datos que se pueden graficar en este auto */
const grAll=()=>['0C',...L.pids,...L.mix].filter(k=>!pidDef(k).t);
function grPaint(){const el=$('#graf');if(!el||L.sec!=='grafica')return;el.innerHTML=grHtml(L.pick,grAll(),recList(Object.values(G).sort((a,b)=>b.created-a.created).slice(0,5),'Últimas grabaciones'));grRun(L.pick)}
const recList=(l,t)=>l.length?`<h4>${t}</h4>${l.map(g=>`<p><button data-go="g-${g.id}">${esc(g.name||g.car||'Grabación')} · ${mmss(g.dur)} · ${day(g.created)}</button></p>`).join('')}`:'';
/* Al detener, cambiar de pantalla o perder la conexión, lo grabado se guarda */
async function recStop(){const r=GR.rec;if(!r)return;GR.rec=null;const dur=Math.min(REC_MAX,Date.now()-r.t0);if(!Object.values(r.data).some(d=>d.length>1))return toast('No hubo lecturas para guardar.');
  const o=r.sim?null:O[r.oid],id=Date.now().toString(36)+Math.random().toString(36).slice(2,6),g={id,created:Date.now(),oid:o?o.id:'',car:r.sim?'Práctica':r.car||o?.car||'',name:'',note:'',dur,ks:r.ks,marks:r.marks,data:r.data};
  try{await db.doc('grab/'+id).set(g);G[id]=g;Voz.di('guardada');toast('Grabación guardada'+(o?' en la orden '+o.folio:'')+'.');return id}catch(e){toast(errTxt(e))}}
async function live(){if(living)return;living=true;const g=gen,sec=L.sec,pick=L.pick,pids=secPids(),fast=pids.filter(k=>PIDS[k]?.rapido),slow=pids.filter(k=>!PIDS[k]?.rapido),none={},warn={'05':0,RV:0,'06':0,'07':0};let i=0,f=0,w=0,miss=0;
  const seen=()=>L.st==='on'&&g===gen&&sec===L.sec&&(sec!=='grafica'||pick===L.pick)&&view()[0]==='escaner'&&!document.hidden;
  while(seen()){if(L.hold){await sleep(80);continue}
    try{if(sec!=='grafica'||L.pick.includes('0C')){const v=decodePID(await ask('010C'+L.one,3000),L.can,12);if(g!==gen)break;if(v!=null){if(!L.sim)senal('0C',v);liveSet('0C',v)}}
      if(GR.rec&&Date.now()-GR.rec.t0>=REC_MAX){await recStop();grPaint()}
      const list=(++i%3===0||!fast.length)&&slow.length?slow:fast,k=list.length?list[(list===slow?w++:f++)%list.length]:null;
      if(k&&!L.hold){const raw=await ask(k==='RV'?'ATRV':'01'+k+L.one,3000),x=k==='RV'?decodeVolt(raw):decodePID(raw,L.can,parseInt(k,16));if(g!==gen)break;
        if(x!=null){none[k]=0;liveSet(k,x);if(!L.sim)senal(k,x);if(!L.sim&&(k==='05'||k==='RV'||k==='06'||k==='07')){const o=pidDef(k).ojo(x,LIVE.v['0C']??-1);warn[k]=o?warn[k]+1:0;if(warn[k]>=4)Voz.aviso(k==='05'?'caliente':k==='RV'?'bateria':x>0?'pobre':'rica')}}else if((none[k]=(none[k]||0)+1)>4&&LIVE.v[k]==null)list.splice(list.indexOf(k),1)}
      miss=0;if(L.sim)await sleep(70)}
    catch{if(g===gen&&++miss>2){fail('Se perdió la conexión con el escáner.','perdida');break}}}
  living=false;if(L.st==='on'&&view()[0]==='escaner'&&!document.hidden)setTimeout(live,50)}
document.addEventListener('visibilitychange',()=>{if(L.st==='on'&&view()[0]==='escaner'&&!document.hidden)live()});
function connect(d){gen++;addr=d.addr;L.sim=false;L.name=d.name||'escáner';L.err='';Voz.di('conectando');say('Conectando con '+L.name+'…',0);Dev.connect(d.addr)}
window.elm=(ev,x)=>{
  if(ev==='rx')wait?.ok(x);else if(ev==='open'){if(L.st==='busy'){try{Dev.setPref('dev',JSON.stringify({addr,name:L.name}))}catch{}Voz.di('escaner');boot()}}
  else if(ev==='closed'){if(L.sim||L.st==='off')return;fail(L.st==='on'?'Se perdió la conexión con el escáner.':'No se pudo conectar. Acércate al auto, revisa que el escáner tenga luz y que ninguna otra app lo esté usando.',L.st==='on'?'perdida':'noconecta')}
  else if(ev==='found'){if(!L.devs.some(d=>d.addr===x.addr)){L.devs.push(x);L.devs.sort((a,b)=>like(b)-like(a))}}
  else if(ev==='scanned'){if(L.st!=='busy'||L.sim)return;L.st='off';if(!L.devs.length)Voz.di('noescaner');L.err=L.devs.length?'':'No encontré ningún escáner. Revisa que esté enchufado y con luz. Si tu Android es 11 o anterior, enciende también la ubicación.';if(view()[0]==='escaner')draw(true)}
  else if(ev==='error')fail(x)
  else if(ev==='toast')toast(x);
  else if(ev==='vin')gotVin(x);
  else if(ev==='ia')iaWait[x.id]?.(x);
  else if(ev==='upd'){if(upEvent(x)&&['ordenes','ajustes'].includes(view()[0]))draw()}
  else if(ev==='dictado'){const add=t=>(t?t.trim()+' ':'')+x.text;if(x.field==='sym')S.scan.sym=add(S.scan.sym);else S.draft.complaint=add(S.draft.complaint);draw(true)}
  else if(ev==='restore'){try{const d=JSON.parse(x);if(!d||typeof d.docs!=='object'||!d.docs||Array.isArray(d.docs)||!Object.keys(d.docs).every(k=>/^((?:orders|grab)\/[\w-]+|config\/taller)$/.test(k)&&d.docs[k]&&typeof d.docs[k]==='object'))throw 0;S.rest=null;restore(d.docs);toast('Copia recuperada.')}catch{toast('Ese archivo no es una copia de esta app.')}}};
const like=d=>/obd|elm|v-?link|vgate/i.test(d.name||'')?1:0;
const search=()=>{gen++;L.sim=false;L.devs=[];L.err='';Voz.di('buscando');say('Buscando el escáner…',0);Dev.discover()};

/* En Android los datos se guardan en un archivo del teléfono, con la misma forma que db */
let restore=()=>{};
function localDb(){const lee=n=>{try{return JSON.parse(Dev.load(n)||'{}')}catch{return {}}},base=lee('taller');let D={...base,...lee('grab')};const subs=[],esG=k=>k.startsWith('grab/');
  /* Órdenes y grabaciones van en archivos separados: al cambiar una orden no se reescriben las grabaciones, que pesan más */
  const guarda=(N,g)=>{if(!Dev.save(g?'grab':'taller',JSON.stringify(Object.fromEntries(Object.entries(N).filter(([k])=>esG(k)===g)))))throw{code:'unavailable'}};
  const write=(N,k)=>{if(!k||esG(k))guarda(N,true);if(!k||!esG(k))guarda(N,false);D=N;subs.forEach(f=>f())};
  if(Object.keys(base).some(esG))try{guarda(D,true);guarda(D,false)}catch{}
  const one=k=>({id:k.split('/').pop(),exists:k in D,data:()=>D[k],metadata:{fromCache:false}});
  restore=d=>{write({...D,...d})};
  return{doc:k=>({set:async v=>write({...D,[k]:v},k),update:async v=>{if(!(k in D))throw{code:'invalid_argument'};write({...D,[k]:{...D[k],...v}},k)},delete:async()=>{const N={...D};delete N[k];write(N,k)},onSnapshot:f=>{const g=()=>f(one(k));subs.push(g);g()}}),
    collection:c=>({onSnapshot:f=>{const g=()=>f({docs:Object.keys(D).filter(k=>k.startsWith(c+'/')).map(one),metadata:{fromCache:false}});subs.push(g);g()}}),dump:()=>JSON.stringify({docs:D})}}

let O={},G={},cfg={name:'',prefix:'52',iva:''},db=null,ready=false,msg='',upd=null,updMsg='La app avisa sola cuando hay una nueva.';
const pend={},fly={},blank=()=>({plate:'',car:'',km:'',client:'',phone:'',complaint:'',vin:''});
let S={chat:[],draft:blank(),scan:{oid:'',car:'',sym:'',codes:[]},q:'',hq:'',f:'activas',typ:null};
let tt;const toast=t=>{$('#toast').textContent=t;clearTimeout(tt);tt=setTimeout(()=>$('#toast').textContent='',3500)};
const list=()=>Object.values(O).sort((a,b)=>b.created-a.created);
const sum=o=>{const s=(o.items||[]).reduce((t,i)=>t+(+i.q||0)*(+i.p||0),0),iva=s*(+o.iva||0)/100;return{s,iva,t:s+iva}};
const errTxt=e=>e?.code==='quota_exceeded'?'El espacio de datos está lleno.':e?.code==='invalid_argument'?'Esta cuenta no tiene permiso para guardar.':'No se pudo guardar. Revisa tu conexión.';

function patch(id,p){if(!O[id])return;O[id]={...O[id],...p};pend[id]={...pend[id],...p};flush(id)}
async function flush(id){if(fly[id]||!db){if(!db)delete pend[id];return}
  while(pend[id]){fly[id]=pend[id];delete pend[id];
    try{await db.doc('orders/'+id).update(fly[id])}catch(e){toast(errTxt(e))}}
  delete fly[id]}
async function create(o){const id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  o={status:0,items:[],codes:[],notes:'',paid:'',iva:cfg.iva||'',created:Date.now(),folio:Math.max(0,...list().map(x=>x.folio||0))+1,...o,id};
  if(db)await db.doc('orders/'+id).set(o);O[id]=o;return id}

const inp=(k,l,v,x='')=>`<label>${l}<input id="${k}" ${x} value="${esc(v)}"></label>`;
const card=o=>`<button class="card" data-go="o-${o.id}"><div class="plate">${esc(o.plate)}</div><div><div class="top"><span class="st s${o.status}">${ST[o.status]}</span>${brandBadge(o.car,esc)}</div><b>${esc(o.car)}</b><br>${esc(o.complaint)}<br><span class="mut sm">Orden ${o.folio} · ${esc(o.client)} · ${day(o.created)}${o.demo?' · Ejemplo':''}</span></div></button>`;
const wa=o=>{let d=String(o.phone||'').replace(/\D/g,'');if(d&&d.length<=10)d=cfg.prefix?String(cfg.prefix).replace(/\D/g,'')+d:'';return d};
const quote=o=>{const t=sum(o);return[`Hola${o.client?' '+o.client:''}, te comparto la cotización de tu ${o.car||'auto'} (placas ${o.plate}):`,'',...(o.items||[]).filter(i=>i.d||+i.p).map(i=>`• ${i.d||'Concepto'}${+i.q!==1?' x'+i.q:''}: ${money(i.q*i.p)}`),'',...(t.iva?[`Subtotal: ${money(t.s)}`,`IVA (${o.iva}%): ${money(t.iva)}`]:[]),`Total: ${money(t.t)}`,'','¿Nos autorizas el trabajo?',cfg.name||''].join('\n').trim()};

const BIG=()=>updateBox(upd,true)+'<div class="two"><a class="btn" href="#nueva"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Recibir auto o moto</a><a class="btn" href="#escaner"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 17a9 9 0 1 1 15.6 0M12 14l4-5"/><circle cx="12" cy="14.5" r="1.4"/></svg>Escanear auto o moto</a></div>';
const freezeHtml=z=>z?`<details class="sec"><summary>Cómo iba al fallar</summary><p>Datos que el auto guardó cuando se registró ${esc(z.c)}${z.sim?' (práctica)':''}:</p><dl class="cong">${z.d.filter(([k])=>PIDS[k]).map(([k,v])=>`<div><dt>${pidDef(k).l||pidDef(k).n}</dt><dd>${esc(num0(pidDef(k),+v))} ${pidDef(k).u}</dd></div>`).join('')}</dl></details>`:'';
function carHtml(){const m=L.mon,f=m?m.filter(x=>x.falta).length:0,old=L.vin&&!L.sim?list().filter(o=>norm(o.vin)===L.vin):[];
  return (m?`<details class="sec"><summary>Verificación: ${f?`${f===1?'1 prueba pendiente':f+' pruebas pendientes'}`:'pruebas completas'}</summary><p>Son revisiones que el auto se hace solo mientras se maneja. <b>Pendiente no es una falla:</b> solo no la ha terminado desde que se borraron los códigos o se desconectó la batería.</p><ul class="mon">${m.map(x=>`<li class="${x.falta?'falta':''}"><span>${x.n}</span><b>${x.falta?'Pendiente':'Terminada'}</b></li>`).join('')}</ul><p class="mut sm">${f?'Las termina al manejarlo normalmente unos días, en frío y en caliente. Una falla sin reparar puede impedir que alguna termine. ':''}${LIVE.mil?'Con el check engine encendido lo normal es que no pase. ':''}Los requisitos cambian según el estado: confírmalos en tu verificentro.</p></details>`:'')
  +(L.vin||L.sw.length||L.known?`<details class="sec"><summary>Datos de la computadora</summary>${L.vin?`<p>Número de serie (VIN)<br><b style="overflow-wrap:anywhere">${esc(L.vin)}</b></p>`:'<p>Este auto no entrega su número de serie por el escáner. Es normal en muchos de antes de 2005; puedes escribirlo en los datos de la orden.</p>'}${L.sw.length?`<p>Software<br><b style="overflow-wrap:anywhere">${L.sw.map(esc).join('<br>')}</b></p>`:''}${old.length?`<p>Este auto ya ha venido:</p>${old.slice(0,3).map(o=>`<p><button data-go="o-${o.id}">${esc(o.plate)} · ${day(o.created)}</button></p>`).join('')}`:''}</details>`:'')}
/* ---- Consulta con la IA, dentro de la app ---- */
const IDEAS=['¿Es seguro manejarlo así?','¿Cómo hago la primera prueba?','Explícalo más fácil','¿Qué herramienta necesito?'];
const iaHtml=()=>{const c=S.chat;return c.length?c.map(m=>m.r==='yo'?(m.oculto?'':`<div class="yo">${esc(m.t)}</div>`):`<div class="el">${iaFmt(m.t,esc)}</div>`).join('')+(L.piensa===c?`<div id="iavivo">${iaVivoHtml()}</div>`:(L.iaErr?`<p class="err" role="alert">${L.iaErr}</p>${L.iaTipo==='clave'?'<button data-a="iakey">Cambiar la clave</button>':'<button data-a="iaotra">Intentar otra vez</button>'}`:`<div class="ideas">${IDEAS.map(t=>`<button data-a="iapre" data-v="${t}">${t}</button>`).join('')}</div><form id="fia"><input id="iaq" aria-label="Tu pregunta" placeholder="Pregunta algo más" autocomplete="off" value="${esc(L.iaDraft||'')}"><button class="p">Enviar</button></form><p class="mut sm">La IA puede equivocarse: confirma con pruebas antes de cambiar piezas.</p><button data-a="ianew">Empezar de nuevo</button>`))
  :'<button class="p next" data-a="ask">Preguntar a la IA</button><p class="mut sm">Se mandan los códigos, las lecturas y el modelo del auto. Nunca las placas, el VIN ni los datos del cliente.</p>'};
/* Mientras contesta: el texto conforme llega. Solo se repinta esa burbuja, una vez por cuadro */
const iaVivoHtml=()=>L.iaTxt?`<div class="el">${iaFmt(L.iaTxt,esc)}</div>`:`<div class="el pensando" role="status"><i></i><i></i><i></i><span>${L.iaMsg||'Revisando la falla…'}</span></div>`;
let iaRaf=0;const iaVivo=()=>{iaRaf||=requestAnimationFrame(()=>{iaRaf=0;const e=$('#iavivo');if(e&&L.piensa===S.chat)e.innerHTML=iaVivoHtml()})};
const iaPaint=()=>{const e=$('#ia');if(e)e.innerHTML=iaHtml()};
async function iaSend(t,oculto){if(L.piensa&&L.piensa===S.chat)return;if(!Dev.iaHas()){L.iaPend=[t,oculto];return iaSheet()}
  if(t)S.chat.push({r:'yo',t,oculto});const mio=L.piensa=S.chat;L.iaErr='';L.iaDraft='';Voz.di('pensando');iaPaint();
  const hist=mio.slice(-9),txt='DATOS DEL AUTO\n'+carFacts()+'\n\nCONVERSACIÓN\n'+hist.map(m=>(m.r==='yo'?'Mecánico: '+secreto(m.t):'Técnico: '+m.t)).join('\n\n')+'\n\nContesta lo último que dijo el mecánico.';
  L.iaTxt='';L.iaMsg='';const a=await iaAsk(txt,{seguir:()=>S.chat===mio,parcial:t=>{if(S.chat===mio){L.iaTxt=t;iaVivo()}},cambio:()=>{if(S.chat===mio&&!L.iaTxt){L.iaMsg='Está tardando, probando otra vía…';iaVivo()}}});if(L.piensa===mio)L.piensa=null;if(S.chat!==mio)return;L.iaTxt='';
  if(a.text){mio.push({r:'ia',t:a.text});Voz.di('respuesta')}else{L.iaErr=IA_MSG[a.error];L.iaTipo=a.error;Voz.di('iaerror')}iaPaint()}
const iaSheet=()=>sheet(`<h3>Conectar la IA</h3><p>Se hace una sola vez, con una cuenta de Google. El plan gratuito tiene un límite de consultas al día.</p><ol><li>Abre <b>Google AI Studio</b> y entra con tu cuenta.</li><li>Toca <b>Create API key</b> y copia la clave.</li><li>Regresa y pégala aquí.</li></ol><button data-a="iaweb">Abrir Google AI Studio</button><form id="fkey"><label style="margin-top:14px">Clave<input id="iak" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Pega la clave"></label><button class="p next">Guardar clave</button></form><p style="font-size:15px;margin-top:14px">La clave se guarda solo en este teléfono. En el plan gratuito, Google puede usar las preguntas para mejorar sus servicios: no escribas datos de tus clientes.</p>`);
/* ---- El auto en 3D y sus datos ---- */
const SIM_ESP={ok:true,name:L.moto?'Moto de práctica 2015':'Auto de práctica 2015',motor:'1.6 L 4 cilindros',body:'sedan',rows:[['Marca','Práctica'],['Modelo','Sedán'],['Año','2015'],['Motor','1.6 L 4 cilindros'],['Combustible','Gasolina'],['Transmisión','Manual, 5 velocidades'],['Tracción','Delantera'],['Armado en','México']]};
const carOrder=()=>O[S.scan.oid];
/* Lo que ya se consultó queda guardado: solo se pide una vez por modelo */
function lookVin(v){v=norm(v);if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(v))return;const q=v.slice(0,11);if(L.q===q&&(L.esp?.ok||L.vinSt==='busca'))return;L.q=q;L.vinSt='busca';let t='';try{t=localStorage.getItem('mitaller-vin-'+q)||''}catch{}if(t)gotVin({q,t});else Dev.vin(q)}
function gotVin({q,t}){if(q!==L.q)return;let j=null;try{j=JSON.parse(t)}catch{}L.vinSt=j?'':'error';L.esp=vinSpecs(q,j);if(L.esp.ok&&L.st==='on')Voz.di('datos');if(L.esp.ok)try{localStorage.setItem('mitaller-vin-'+q,t)}catch{}
  if(L.esp.ok&&!S.scan.car.trim()){S.scan.car=[L.esp.name,L.esp.motor].filter(Boolean).join(' ');const e=$('#scar');if(e)e.value=S.scan.car}carPaint()}
/* Autos y motos comparten todo; solo cambian los textos: cual('auto','moto') */
const esM=()=>esMoto(carType()),cual=(a,m)=>esM()?m:a,ordenMoto=o=>esMoto(o.tipo||guessType(o.car));
const carType=()=>L.tipo||carOrder()?.tipo||L.esp?.body||guessType(S.scan.car)||(L.moto?'m-trabajo':'sedan');
Voz.moto=esM;
function carZones(){const z={};for(const c of S.scan.codes)if(!c.borrado){const n=zoneOf(c.c);if(n)(z[n]||=[]).push(c.c)}return z}
function carPaint(){const el=$('#auto3d'),box=$('#carinfo');if(!el||L.sec!=='auto')return;const o=carOrder(),tipo=carType(),z=carZones(),hot=Object.keys(z),xray=L.xray??hot.length>0,color=L.color||o?.color||CAR_COLORS.Rojo,e=L.esp;if(L.sel&&!z[L.sel])L.sel='';
  Car3D.show(el,{tipo,color,placas:o?.plate||'',zones:z,xray,sel:L.sel,tras:e?.tras||undefined,rpm:()=>LIVE.v['0C']||0}).then(k=>{if(k&&L.sel)Car3D.face(L.sel)});
  const full=e?.ok?[e.name,e.motor].filter(Boolean).join(' '):'',open=box.querySelector('details')?.open,typed=$('#vinman')?.value||'',sinZona=S.scan.codes.filter(c=>!zoneOf(c.c)).map(c=>c.c);
  box.innerHTML=`<div class="quien">${brandBadge(e?.rows.find(x=>x[0]==='Marca')?.[1]||S.scan.car,esc)}<h3>${esc(e?.name||S.scan.car||cual('Tu auto','Tu moto'))}</h3></div><p class="sm">${L.sel?'':hot.length?'Toca una zona iluminada para ver la falla.':'Gíralo con el dedo.'} Modelo de tipo ${CARS[tipo].t.toLowerCase()}, no es ${cual('el auto exacto','la moto exacta')}.</p>
${L.sel?`<div class="zinfo"><b>${zonaTxt(L.sel,tipo)}</b>${z[L.sel].map(c=>`<p><b>${esc(c)}</b> ${esc(dtc(c))}</p>`).join('')}<p class="sm">Zona aproximada: confirma con pruebas dónde está la falla.</p></div>`:''}${sinZona.length&&hot.length?`<p class="sm">Sin zona definida: ${sinZona.map(esc).join(', ')}.</p>`:''}
<div class="btns"><button data-a="xray" aria-pressed="${xray}">Ver por dentro</button>${e?.ok?'':`<button data-a="tipo" data-v="${cual('m-trabajo','sedan')}">${cual('Es una moto','Es un auto')}</button>`}${o&&full&&norm(o.car)!==norm(full)&&!L.sim?'<button data-a="usecar">Usar estos datos en la orden</button>':''}${!o&&!L.sim&&(e?.ok||L.vin)?'<button data-a="newcar">'+cual('Recibir este auto','Recibir esta moto')+'</button>':''}</div>
${L.vinSt==='busca'?'<p>Buscando los datos…</p>':''}${L.vinSt==='error'?'<p>No se pudieron buscar los datos. Revisa tu internet.</p><div class="row"><button data-a="revin">Intentar otra vez</button></div>':''}${e&&!e.ok&&!L.vinSt?'<p>La base de datos no conoce este modelo; pasa con autos vendidos solo en México. Elige abajo el tipo.</p>':''}
${e?.rows.length?`<dl>${e.rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}
${L.known&&!L.vin&&!norm(o?.vin)&&!L.sim?`<p style="margin-top:12px">Este auto no entregó su VIN. Si lo escribes, busco sus datos:</p><form id="fvin"><input id="vinman" aria-label="VIN" placeholder="17 letras y números" maxlength="17" autocapitalize="characters" autocomplete="off" value="${esc(typed)}"><button>Buscar</button></form>`:''}
<details ${open?'open':''}><summary>Cambiar tipo y color</summary>${[['Autos',false],['Motos',true]].map(([n,m])=>`<p class="sm"><b>${n}</b></p><div class="row">${Object.entries(CARS).filter(([k])=>esMoto(k)===m).map(([k,c])=>`<button data-a="tipo" data-v="${k}" aria-pressed="${k===tipo}">${c.t}</button>`).join('')}</div>`).join('')}<div class="tintas">${Object.entries(CAR_COLORS).map(([n,c])=>`<button data-a="tinta" data-v="${c}" aria-label="${n}" aria-pressed="${c===color}" style="background:${c}"></button>`).join('')}</div></details>`}
const V={
grabacion(id){const g=G[id];if(!g)return '<h2>No encontré esa grabación</h2><a class="btn" href="#historial">Ver historial</a>';const o=O[g.oid];return `<h2>${esc(g.name||'Grabación')}</h2><p class="mut">${esc(g.car)}${g.car?' · ':''}${day(g.created)}</p>${recHtml(g,esc,`<div class="g" style="margin-top:20px">${inp('g-name','Nombre',g.name,'data-g="name" placeholder="Ej. Tirón al acelerar"')}<label class="full">Notas<textarea id="g-note" data-g="note" rows="3">${esc(g.note)}</textarea></label></div><div class="row" style="margin-top:14px">${o?`<button data-go="o-${o.id}">Ver la orden ${o.folio}</button>`:''}<button data-a="gdel">${S.del===id?'Confirmar: borrar para siempre':'Borrar grabación'}</button></div>`)}`},
ordenes(){const all=list();if(!all.length)return BIG()+`<div class="empty"><div class="plate">MI TALLER</div><h2>Aquí van los autos que entren</h2><p>Registra el primero, o carga tres ejemplos para conocer la app.</p><div class="row" style="justify-content:center;margin-top:16px"><button data-a="demo">Cargar ejemplos</button></div></div>`;
  const n=f=>all.filter(o=>f==='activas'?o.status<5:o.status===+f).length;
  return BIG()+`<div style="margin-top:18px"><input id="q" type="search" class="busca" aria-label="Buscar" placeholder="Buscar placas, cliente o vehículo" value="${esc(S.q)}"></div><div class="chips" style="margin-top:10px">${['activas',0,1,2,3,4,5].map(f=>`<button data-a="f" data-v="${f}" aria-pressed="${String(f)===S.f}">${f==='activas'?'En el taller':ST[f]} ${n(f)}</button>`).join('')}</div><div id="res">${resO()}</div>${all.some(o=>o.demo)?'<p style="margin-top:20px"><button data-a="undemo">Quitar los ejemplos</button></p>':''}`},
nueva(){const d=S.draft;return `<h2>Recibir auto o moto</h2><form id="fn" class="g">${inp('plate','Placas',d.plate,'required autocapitalize="characters" autocomplete="off"')}${inp('car','Auto o moto (marca, modelo, año, motor)',d.car,'required placeholder="Nissan Versa 2015 1.6"')}${inp('km','Kilometraje',d.km,'inputmode="numeric"')}${inp('client','Cliente',d.client,'autocomplete="off"')}${inp('phone','WhatsApp',d.phone,'type="tel" autocomplete="off"')}<label class="full">¿Qué falla reporta?<textarea id="complaint" rows="3" required>${esc(d.complaint)}</textarea></label><div class="full">${NAT?'<button type="button" data-a="mic" data-v="complaint" style="margin-top:8px">Dictar</button>':''}</div><div class="row full"><button class="p" ${ready?'':'disabled'}>Guardar</button><a class="btn" href="#ordenes">Cancelar</a></div></form>`},
historial(){const own=list().filter(o=>o.status>=4&&owe(o)>0);return `${own.length?`<h2>Te deben ${money(own.reduce((t,o)=>t+owe(o),0))}</h2>${own.map(o=>`<div class="code"><b>${esc(o.plate)}</b><span>${esc(o.client||o.car)}<br><b style="font-size:20px">${money(owe(o))}</b></span><button data-go="o-${o.id}">Ver</button></div>`).join('')}`:''}${Object.keys(G).length?`<details class="sec"><summary>Grabaciones: ${Object.keys(G).length}</summary>${recList(Object.values(G).sort((a,b)=>b.created-a.created),'')}</details>`:''}<h2>Historial</h2><input id="hq" type="search" aria-label="Buscar auto" placeholder="Escribe las placas, el cliente o el auto" value="${esc(S.hq)}"><div id="res">${resH()}</div>`},
escaner(){const s=S.scan,os=list().filter(o=>o.status<5);return `${L.st==='on'?'':'<h2 style="margin-top:14px">Escanear auto o moto</h2>'}
${L.st==='on'?`${dashHtml(esc(L.name),L.sim,secPids(),`<div class="secs">${[['auto',cual('Auto','Moto')],['motor','Motor'],...(L.mix.length?[['mezcla','Mezcla']]:[]),['grafica','Gráfica']].map(([k,t])=>`<button data-a="sec" data-v="${k}" aria-pressed="${L.sec===k}">${t}</button>`).join('')}</div>`,L.sec)}
<button class="p next" data-a="read" ${L.hold?'disabled':''}>${L.hold||cual('Leer fallas del auto','Leer fallas de la moto')}</button><div class="row" style="margin-top:12px"><button data-a="clear" ${L.hold?'disabled':''}>${S.clr?'Sí, borrar las fallas':'Borrar fallas'}</button><button data-a="off">Desconectar</button></div>${S.clr?'<p>Hazlo con el switch abierto y el motor apagado. Si el problema sigue, el código volverá a salir. También se borra el cuadro congelado y se reinician las pruebas de verificación.</p>':''}`
:L.st==='busy'?`${connectHtml(esc(L.txt),L.ph)}<p style="margin-top:12px"><button data-a="off">Cancelar</button></p>`
:NAT?`${carOrder()?'':`<div class="secs">${[['','Auto'],['1','Moto']].map(([v,t])=>`<button data-a="vehi" data-v="${v}" aria-pressed="${esM()===!!v}">${t}</button>`).join('')}</div>`}<ol><li>${cual('Enchufa el escáner debajo del volante.','Conecta el adaptador de la moto y luego el escáner. El conector suele estar bajo el asiento.')}</li><li>${cual('Abre el switch del auto.','Abre el switch y deja el corte de motor en RUN.')}</li><li>Toca Conectar.</li></ol>${L.err?`<p class="err" role="alert">${esc(L.err)}</p>`:''}<button class="p next" data-a="conn">Conectar</button>${L.devs.length?`<h3 style="margin-top:18px">Elige tu escáner</h3><p class="mut sm">Casi siempre se llama OBDII, OBD2 o V-LINK. Si pide un PIN, prueba 1234 o 0000.</p>${L.devs.map((d,i)=>`<p><button data-a="dev" data-v="${i}">${esc(d.name||d.addr)}</button></p>`).join('')}`:''}<div class="row" style="margin-top:12px"><button data-a="find">Buscar otro escáner</button><button data-a="on">Practicar sin conectar</button></div>`
:`<div class="note">Para conectar el escáner Bluetooth usa la app de Android. Aquí puedes practicar, o escribir un código que ya tengas.</div><button class="p next" data-a="on">Practicar sin conectar</button>`}
<h2>Códigos de falla</h2><form id="fc" class="row"><input id="code" aria-label="Código" placeholder="Ej. P0301" autocapitalize="characters" autocomplete="off" style="flex:1"><button>Agregar</button></form>
${s.codes.map((c,i)=>`<div class="code"><b>${esc(c.c)}</b><span>${esc(dtc(c.c))}${c.sim?' <span class="mut sm">(práctica)</span>':''}${c.pen?' <span class="mut sm">(pendiente)</span>':''}${c.perm?' <span class="mut sm">(permanente)</span>':''}${c.borrado?' <span class="mut sm">(ya no aparece)</span>':''}</span><button data-a="delc" data-v="${i}" aria-label="Quitar ${esc(c.c)}" class="x">✕</button></div>`).join('')||(S.ok?'<div class="libre" style="margin-top:12px"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 21l9 9 17-20"/></svg>'+cual('El auto','La moto')+' no tiene fallas guardadas.</div>':'<p class="mut">Todavía no hay códigos.</p>')}
${s.codes.some(c=>c.perm)?'<p class="mut sm">Los permanentes no se borran con el escáner: el auto los quita solo cuando comprueba que ya quedó.</p>':''}${freezeHtml(S.frz)}${L.st==='on'?carHtml():''}
${s.codes.length||s.oid?'<p><button data-a="reset">Empezar con otro</button></p>':''}<h2>¿Cómo lo reparo?</h2><div class="g"><label>Orden<select id="oid"><option value="">Sin orden</option>${os.map(o=>`<option value="${o.id}" ${o.id===s.oid?'selected':''}>${esc(o.plate+' · '+o.car)}</option>`).join('')}</select></label>${inp('scar','Auto o moto (marca, modelo, año, motor)',s.car)}<label class="full">Síntomas y pruebas que ya hiciste<textarea id="sym" rows="3">${esc(s.sym)}</textarea></label><div class="full">${NAT?'<button type="button" data-a="mic" data-v="sym" style="margin-top:8px">Dictar</button>':''}</div></div>
<div class="ia" id="ia">${iaHtml()}</div><div class="row" style="margin-top:12px"><button data-a="google">Buscar en internet</button><button data-a="claude">Abrir en Claude</button>${s.oid&&O[s.oid]?'<button data-a="save">Guardar en la orden</button>':''}</div>`},
ajustes(){return `<h2>Ajustes del taller</h2><form id="fs" class="g">${inp('cname','Nombre del taller',cfg.name)}${inp('prefix','Prefijo del país para WhatsApp',cfg.prefix,'inputmode="tel" placeholder="Ej. 52 para México"')}${inp('iva','IVA en órdenes nuevas (%)',cfg.iva,'inputmode="decimal" placeholder="Vacío si no cobras IVA"')}<div class="full"><button class="p" ${ready?'':'disabled'}>Guardar ajustes</button></div></form><h2>Voz</h2><p>Avisa lo que va pasando con el escáner.</p><div class="row">${Object.entries(VOCES).map(([k,t])=>`<button data-a="voz" data-v="${k}" aria-pressed="${Voz.quien===k}">${t}</button>`).join('')}</div><h2>Inteligencia artificial</h2><p>${Dev.iaHas()?'Conectada. La clave está solo en este teléfono.':'Conéctala una vez para preguntar cómo reparar una falla sin salir de la app.'}</p><div class="row"><button data-a="iakey">${Dev.iaHas()?'Cambiar la clave':'Conectar la IA'}</button>${Dev.iaHas()?'<button data-a="iaoff">Quitar la clave</button>':''}</div><h2>Copia de seguridad</h2><p>Los datos viven solo en este teléfono. Guarda una copia de vez en cuando, por ejemplo en Google Drive.</p><div class="row"><button data-a="bak">Guardar copia</button><button data-a="rest">Recuperar copia</button></div><h2>Versión ${PRUEBA?'de prueba '+PRUEBA:APP_VERSION||'de prueba'}</h2>${updateBox(upd)||`<p>${updMsg}</p><button data-a="upd">Buscar actualizaciones</button>`}<details style="margin-top:14px"><summary>Novedades</summary>${CHANGELOG.map(([v,d,n])=>`<p><b>Versión ${v}</b> <span class="mut sm">${d}</span></p><ul>${n.map(x=>`<li>${x}</li>`).join('')}</ul>`).join('')}</details><p class="mut sm" style="margin-top:18px">Los nombres y logos de los autos son marcas de sus dueños. Aquí solo sirven para reconocer cada auto.</p><details><summary>Licencias</summary>${LICENCIAS.map(([n,q,l,u])=>`<p><b>${n}</b><br>${q}<br><button data-a="liga" data-v="${u}">${l}</button></p>`).join('')}</details>${jjCard()}`},
orden(id){const o=O[id];if(!o)return '<h2>No encontré esa orden</h2><a class="btn" href="#ordenes">Ver órdenes</a>';const t=sum(o),n=wa(o),F=(k,l,x)=>inp('f-'+k,l,o[k]??'',`data-f="${k}" ${x||''}`);
return `<div class="row" style="margin-top:20px;gap:16px"><div class="plate" style="font-size:36px">${esc(o.plate)}</div><div><h2 style="margin:0;display:flex;gap:10px;align-items:center">${brandBadge(o.car,esc)}${esc(o.car)}</h2><span class="mut">Orden ${o.folio} · ${day(o.created)}${o.demo?' · Ejemplo':''}</span></div></div>
<p style="margin-top:14px"><span class="st s${o.status}">${ST[o.status]}</span> ${esc(o.complaint)}</p>${o.status<5?`<button class="p next" data-a="st" data-v="${o.status+1}">Pasar a: ${ST[o.status+1]}</button>`:''}<details class="sec" style="margin-top:6px;border:0"><summary style="font:inherit;padding:10px 0">Elegir otro estado</summary><div class="chips" aria-label="Estado">${ST.map((s,i)=>`<button data-a="st" data-v="${i}" aria-pressed="${o.status===i}">${s}</button>`).join('')}</div></details>
<details class="sec"><summary>Datos y notas</summary><div class="g">${F('client','Cliente')}${F('phone','WhatsApp','type="tel"')}${F('km','Kilometraje','inputmode="numeric"')}${F('car','Auto')}${F('vin','Número de serie (VIN)','autocapitalize="characters" autocomplete="off"')}<label class="full">Falla reportada<textarea id="f-complaint" data-f="complaint" rows="2">${esc(o.complaint)}</textarea></label><label class="full">Trabajo realizado y notas<textarea id="f-notes" data-f="notes" rows="3">${esc(o.notes)}</textarea></label></div></details>
<h2>Diagnóstico</h2>${(o.codes||[]).map(c=>`<p><b>${esc(c.c)}</b> ${esc(dtc(c.c))}${c.sim?' <span class="mut sm">(práctica)</span>':''}${c.pen?' <span class="mut sm">(pendiente)</span>':''}${c.perm?' <span class="mut sm">(permanente)</span>':''}${c.borrado?' <span class="mut sm">(ya no aparece)</span>':''}</p>`).join('')||'<p class="mut">Sin códigos guardados.</p>'}${freezeHtml(o.freeze)}${o.ia?.length?`<details class="sec"><summary>Consulta con la IA</summary>${o.ia.map(m=>m.r==='yo'?`<p><b>${esc(m.t)}</b></p>`:`<div class="el">${iaFmt(m.t,esc)}</div>`).join('')}</details>`:''}${recList(Object.values(G).filter(g=>g.oid===id).sort((a,b)=>b.created-a.created),'Grabaciones')}<p style="margin-top:10px"><button data-a="toscan">Escanear</button></p>
<h2>Cotización</h2>${(o.items||[]).map((x,i)=>`<div class="it"><input id="i${i}d" data-f="item:${i}:d" aria-label="Concepto" placeholder="Pieza o mano de obra" value="${esc(x.d)}"><input id="i${i}q" data-f="item:${i}:q" aria-label="Cantidad" inputmode="decimal" value="${esc(x.q)}"><input id="i${i}p" data-f="item:${i}:p" aria-label="Precio unitario" placeholder="Precio" inputmode="decimal" value="${esc(x.p)}"><button data-a="deli" data-v="${i}" aria-label="Quitar concepto">✕</button></div>`).join('')}
<div class="row"><button data-a="addi" data-v="">Agregar pieza</button><button data-a="addi" data-v="Mano de obra">Agregar mano de obra</button></div>
<div class="g" style="margin-top:14px;align-items:end">${F('iva','IVA (%)','inputmode="decimal"')}${F('paid','Ya pagó','inputmode="decimal"')}<div><span class="mut">Total</span><div class="tot" id="tot">${money(t.t)}</div><span id="due">${due(o)}</span></div></div>
${t.s?`<h3 style="margin-top:20px">Mensaje para el cliente</h3><div class="note"><pre id="msg">${esc(quote(o))}</pre></div><div class="row">${n?`<a class="btn p" id="wa" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent(quote(o))}">Abrir en WhatsApp</a>`:''}<button data-a="copy">Copiar mensaje</button></div>${n?'':'<p class="mut sm">Para abrir WhatsApp directo, agrega el teléfono del cliente y el prefijo del país en Ajustes.</p>'}`:'<p class="mut">Agrega piezas o mano de obra para armar el mensaje al cliente.</p>'}
<p style="margin-top:36px"><button data-a="del">${S.del===id?'Confirmar: borrar para siempre':'Borrar orden'}</button></p>`}};
const owe=o=>{const d=sum(o).t-(+o.paid||0);return d>0.004?d:0};
const due=o=>{const d=sum(o).t-(+o.paid||0);return d>0.004?'Debe '+money(d):sum(o).t?'Pagado':''};
const hit=(o,q)=>!q||[o.plate,o.client,o.car,o.vin].some(x=>norm(x).includes(norm(q)));
function resO(){const r=list().filter(o=>(S.q||(S.f==='activas'?o.status<5:o.status===+S.f))&&hit(o,S.q));return r.length?`<div class="cards">${r.slice(0,200).map(card).join('')}</div>`:'<p class="mut">No hay nada aquí.</p>'}
function resH(){const m={};list().forEach(o=>(m[norm(o.plate)]??=[]).push(o));const g=Object.values(m).filter(a=>a.some(o=>hit(o,S.hq)));
  return g.slice(0,60).map(a=>`<h3 style="margin-top:26px">${esc(a[0].plate)} · ${esc(a[0].car)}</h3><p class="mut">${esc(a[0].client)} · ${a.length} ${a.length===1?'visita':'visitas'}</p><div class="cards" style="margin-top:8px">${a.map(card).join('')}</div>`).join('')||'<p class="mut" style="margin-top:16px">No hay nada que coincida.</p>'}


const view=()=>{const h=location.hash.slice(1);return h.startsWith('o-')?['orden',h.slice(2)]:h.startsWith('g-')?['grabacion',h.slice(2)]:[V[h]&&h!=='orden'&&h!=='grabacion'?h:'ordenes']};
let awake=false,shown='',down=false,dirty=false;
// Sin force espera un momento: al pasar de un campo a otro no debe borrarse el que se está tocando.
function draw(force){if(force)return paint(true);dirty=true;settle()}
function paint(force){const a=document.activeElement;
  if(!force&&(down||(main.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)))){dirty=true;return}dirty=false;
  const[v,id]=view(),dk=d=>d.querySelector('summary').textContent.split(':')[0],open=new Set([...main.querySelectorAll('details')].filter(d=>d.open).map(dk)),same=shown===v+id;
  const dash=$('#dash');
  main.innerHTML=(msg?`<div class="note err" role="alert">${esc(msg)}</div>`:'')+(!ready&&v!=='escaner'&&v!=='nueva'&&!msg?'<p>Cargando el taller…</p>':V[v](id));
  if(same)main.querySelectorAll('details').forEach(d=>d.open=open.has(dk(d)));else scrollTo(0,0);shown=v+id;
  const nd=$('#dash');if(nd){if(dash&&same&&!L.sweep)nd.replaceWith(dash);else dashRun(L.sweep);L.sweep=false;milShow();carPaint();if(dash!==$('#dash')||!GR.rec||!$('#gt'))grPaint();live()}
  if(v!=='escaner'&&GR.rec)recStop();if(v==='grabacion'&&G[id])recPaint(G[id])
  if($('#con3d'))Car3D.show($('#con3d'),{tipo:carType(),color:L.color||carOrder()?.color||CAR_COLORS.Rojo,placas:carOrder()?.plate||'',zones:{},con:L.ph+1});
  const aw=!!nd&&!L.sim;if(aw!==awake){awake=aw;Dev.awake(aw)}
  const night=v==='escaner'||v==='grabacion';if(night!==document.documentElement.classList.contains('noche')||!paint.bar){paint.bar=1;document.documentElement.classList.toggle('noche',night);Dev.bar(night)}
  $('#name').textContent=PRUEBA?'Mi taller · Prueba '+PRUEBA:cfg.name||'Mi taller';
  document.querySelectorAll('nav a').forEach(x=>x.hash==='#'+(v==='orden'||v==='nueva'?'ordenes':v)?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current'))}
const settle=()=>setTimeout(()=>dirty&&paint(),60);
addEventListener('pointerdown',()=>down=true,true);for(const e of['pointerup','pointercancel'])addEventListener(e,()=>{setTimeout(()=>{down=false;settle()},30)},true);
addEventListener('focusout',settle);addEventListener('hashchange',()=>{S.del=null;S.clr=false;draw(true)});
const go=h=>{if(location.hash==='#'+h)draw(true);else location.hash=h};

function setField(id,f,v){const o=O[id];if(!o)return;if(f.startsWith('item:')){const[,i,k]=f.split(':'),it=(o.items||[]).map(x=>({...x}));if(!it[i])return;it[i][k]=k==='d'?v:num(v);patch(id,{items:it})}else patch(id,{[f]:f==='iva'||f==='paid'?num(v):v})}
const num=v=>{const n=parseFloat(String(v).replace(/[$,\s]/g,''));return isFinite(n)?Math.max(0,n):''};
function totals(id){const o=O[id];if(!$('#tot')||!o)return;$('#due').textContent=due(o);$('#tot').textContent=money(sum(o).t);if(!$('#msg')){dirty=true;return}$('#tot').textContent=money(sum(o).t);$('#due').textContent=due(o);$('#msg').textContent=quote(o);if($('#wa'))$('#wa').href=`https://wa.me/${wa(o)}?text=${encodeURIComponent(quote(o))}`}
main.addEventListener('input',e=>{const t=e.target,k=t.id;
  if(k==='iaq'){L.iaDraft=t.value;return}
  if(k==='rs'){recPaint(G[view()[1]]);return}
  if(t.dataset.f){S.typ={id:view()[1],f:t.dataset.f,v:t.value}}
  else if(k==='q'){S.q=t.value;$('#res').innerHTML=resO()}else if(k==='hq'){S.hq=t.value;$('#res').innerHTML=resH()}
  else if(k==='scar')S.scan.car=t.value;else if(k==='sym')S.scan.sym=t.value;
  else if(t.form?.id==='fn')S.draft[k]=t.value});
main.addEventListener('change',e=>{const t=e.target;
  if(t.dataset.g){const id=view()[1];db.doc('grab/'+id).update({[t.dataset.g]:t.value.trim()}).catch(e=>toast(errTxt(e)));return}
  if(t.dataset.f){const id=view()[1];setField(id,t.dataset.f,t.value);S.typ=null;totals(id);dirty=true}
  else if(t.id==='oid'){pick(t.value);draw(true)}
  else if(t.id==='plate'){const o=list().find(x=>norm(x.plate)===norm(t.value));if(o&&norm(t.value)){for(const k of['car','client','phone'])if(!S.draft[k]){S.draft[k]=o[k]||'';$('#'+k).value=S.draft[k]}S.draft.vin=o.vin||'';toast('Este auto ya ha venido: llené sus datos.')}}});
function pick(id,fresh){if(id!==S.scan.oid&&(S.scan.oid||fresh)){S.chat=[];L.iaErr=''}L.tipo='';L.color='';L.sel='';const o=O[id],s=S.scan,had=fresh||s.oid?[]:s.codes;s.oid=o?id:'';if(o){s.car=o.car;if(fresh||had.length===0||!s.sym.trim())s.sym=o.complaint;s.codes=[...had];addCodes((o.codes||[]).filter(c=>!c.borrado).map(c=>({...c})));S.ok=false;if(fresh||!had.length)S.frz=o.freeze||null;if(L.st==='on'&&!L.sim&&!L.vin)lookVin(o.vin)}}
const onSubmit=async e=>{e.preventDefault();const f=e.target.id,b=e.target.querySelector('button');
  if(f==='fkey'){const k=$('#iak').value.trim();if(!/^[\w.-]{20,200}$/.test(k))return toast('Esa clave no parece completa. Cópiala otra vez.');Dev.iaKey(k);const p=L.iaPend;L.iaPend=null;L.iaErr='';history.back();toast('Clave guardada.');setTimeout(()=>{if(p)iaSend(...p);else if(S.chat.length&&S.chat[S.chat.length-1].r==='yo')iaSend('');else draw(true)},250);return}
  if(f==='fia'){const t=$('#iaq').value.trim();if(t){$('#iaq').blur();iaSend(t)}return}
  if(f==='fvin'){const v=norm($('#vinman').value);if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(v))return toast('El VIN lleva 17 letras y números, sin I, O ni Q.');L.typed=v;if(carOrder()){patch(S.scan.oid,{vin:v})}else S.draft.vin=v;$('#vinman').blur();lookVin(v);carPaint();return}
  if(f==='fc'){const c=$('#code').value.trim().toUpperCase();if(!/^[PCBU][0-3][0-9A-F]{3}$/.test(c))return toast('Escribe un código como P0301.');addCodes([{c,man:true}]);S.ok=false;draw(true);$('#code').focus();return}
  b.disabled=true;try{
    if(f==='fn'){const d=S.draft;if(!norm(d.plate)){toast('Faltan las placas.');return}const id=await create({...d,...(d.tipo?{}:{tipo:guessType(d.car)}),plate:d.plate.trim().toUpperCase()});S.draft=blank();Voz.di('registrado',ordenMoto(d));go('o-'+id)}
    if(f==='fs'){const n={name:$('#cname').value.trim(),prefix:$('#prefix').value.replace(/\D/g,''),iva:num($('#iva').value)};if(db)await db.doc('config/taller').set(n);cfg=n;toast('Ajustes guardados.');draw(true)}
  }catch(x){toast(errTxt(x))}finally{b.disabled=false}};
main.addEventListener('submit',onSubmit);
/* Une los códigos de la orden con los de ahora; los que ya no salen quedan marcados */
const mergeCodes=(old,now)=>[...now.map(c=>({...c})),...(old||[]).filter(c=>!now.some(x=>x.c===c.c)).map(c=>({...c,borrado:true}))];
const s0=()=>S.scan;
const addCodes=a=>{for(const c of a)if(!S.scan.codes.some(x=>x.c===c.c))S.scan.codes.push(c)};

const readTxt=(k,v)=>(pidDef(k).l||pidDef(k).n)+' '+num0(pidDef(k),v)+' '+pidDef(k).u;
const carFacts=()=>{const s=S.scan;return `${esM()?'Es una motocicleta. Moto':'Auto'}: ${secreto(s.car)||'no indicado'}${L.st==='on'&&!L.sim&&L.esp?.ok?' ('+L.esp.rows.filter(x=>x[0]!=='Armado en').map(x=>x.join(': ')).join(', ')+')':''}
Códigos OBD2: ${s.codes.map(c=>c.c+' ('+dtc(c.c)+')').join('; ')||'ninguno'}
Síntomas y pruebas hechas: ${secreto(s.sym)||'no indicados'}${!L.sim&&L.st==='on'&&LIVE.v['0C']!=null?'\nLecturas de ahora: '+['0C',...L.pids,...L.mix].filter(k=>LIVE.v[k]!=null).map(k=>readTxt(k,LIVE.v[k])).join(', '):''}${S.frz&&!S.frz.sim?'\nCuadro congelado de '+S.frz.c+': '+S.frz.d.filter(([k])=>PIDS[k]).map(([k,v])=>readTxt(k,v)).join(', '):''}`};
/* Para abrir la app de Claude, como antes */
const mkPrompt=()=>IA_RULES+'\n\n'+carFacts();
/* Solo se limpia lo que escribe la persona: los códigos y lecturas no traen datos del cliente */
const secreto=t=>{const o=carOrder();return iaClean(t,[L.vin,o?.vin,o?.plate,o?.phone,S.draft.vin],[o?.client])};
const A={
voz(v){Voz.pon(v);muteShow()},
async upd(){await lookUpdate()},getupd(){Dev.updDownload()},updcancel(){Dev.updCancel()},updinstall(){Dev.updInstall()},updweb(){Dev.open(APK_URL)},later(){snooze(upd);upd=null},mic(v){Dev.dictate(v)},
jj(){const o=$('#jjc .jjs-seal');if(o&&!calm())o.outerHTML=jjSeal('intro','jjs-card-seal')},
f(v){S.f=v;S.q=''},st(v,id){patch(id,{status:+v});if(+v===4)Voz.di('listo',ordenMoto(O[id]))},addi(v,id){patch(id,{items:[...(O[id].items||[]),{d:v,q:1,p:''}]})},deli(v,id){patch(id,{items:O[id].items.filter((_,i)=>i!=v)})},
gpick(v){const p=L.pick;if(p.includes(v)){if(p.length>1)L.pick=p.filter(k=>k!==v);else toast('Deja al menos un dato.')}else if(p.length>=GR_MAX)toast('Son hasta '+GR_MAX+'. Quita uno primero.');else L.pick=[...p,v];Dev.setPref('graf',JSON.stringify(L.pick));grPaint();if(hoja)sheet(grSheet(L.pick,grAll()))},
gsheet(){sheet(grSheet(L.pick,grAll()))},gclose(){history.back()},
gspan(){GR.span=GR.span===30?120:30;grPaint()},
async grec(){if(GR.rec){const id=await recStop();if(id)go('g-'+id);else grPaint();return}if(Object.keys(G).length>=40){toast('Ya hay 40 grabaciones. Borra alguna en Historial.');return}GR.rec={t0:Date.now(),ks:[...L.pick],marks:[],data:{},oid:S.scan.oid,car:S.scan.car,sim:L.sim};Voz.di('grabando');grPaint()},
gmark(){if(GR.rec){GR.rec.marks.push(Date.now()-GR.rec.t0);Voz.di('marca');toast('Momento marcado.');grPaint()}},
rgo(v){$('#rs').value=v;recPaint(G[view()[1]])},
async gdel(v,id){if(S.del!==id){S.del=id;return}await db.doc('grab/'+id).delete();delete G[id];go('historial')},
xray(){const h=Object.keys(carZones()).length>0;L.xray=!(L.xray??h);if(!L.xray)L.sel=''},zona(v){L.sel=L.sel===v?'':v;L.xray=true},
vehi(v){L.moto=!!v;L.tipo='';if(!S.scan.oid&&esM()!==!!v)S.scan.car='';draw()},
tipo(v){L.tipo=v;L.moto=esMoto(v);L.sel='';if(carOrder()&&!L.sim)patch(S.scan.oid,{tipo:v})},tinta(v){L.color=v;if(carOrder()&&!L.sim)patch(S.scan.oid,{color:v})},
revin(){const q=L.vin||carOrder()?.vin||L.typed;L.q='';lookVin(q)},usecar(){const t=[L.esp.name,L.esp.motor].filter(Boolean).join(' ');patch(S.scan.oid,{car:t,...(L.vin?{vin:L.vin}:{})});S.scan.car=t;toast('Listo, la orden dice '+t+'.')},
newcar(){S.draft={...S.draft,car:S.draft.car||[L.esp?.name,L.esp?.motor].filter(Boolean).join(' '),vin:L.vin||'',tipo:carType(),color:L.color||''};go('nueva')},
async copy(v,id){try{await (Dev.copy(quote(O[id])));toast('Mensaje copiado.')}catch{toast('No se pudo copiar. Mantén presionado el texto para seleccionarlo.')}},
async del(v,id){if(S.del!==id){S.del=id;return}try{if(db)await db.doc('orders/'+id).delete();delete O[id];go('ordenes')}catch(e){toast(errTxt(e))}},
toscan(v,id){pick(id,true);go('escaner')},on(){practice()},off(){Voz.calla();if(L.st==='on')Voz.di('desconectado');recStop();gen++;L.st='off';L.hold=false;S.ok=false;L.err='';S.clr=false;wait?.no('closed');if(NAT)Dev.close()},
conn(){let d=null;try{d=JSON.parse(Dev.getPref('dev')||'null')}catch{}if(d)return connect(d);let p=[];try{p=JSON.parse(Dev.paired()).filter(like)}catch{}if(p.length===1)connect(p[0]);else search()},
find(){search()},dev(v){const d=L.devs[+v];if(d)connect(d)},
sec(v){L.sec=v;$('#dash').dataset.sec=v;if(v!=='grafica'&&GR.rec)recStop();carPaint();grPaint();$('#tiles').innerHTML=secPids().map(tileHtml).join('');secPids().forEach(tile);document.querySelectorAll('.secs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v))},
async scan(){const get=async(c,m)=>decodeDTC(await ask(c,15000),L.can,m),a0=await get('03'),b=await get('07',0x47),p=L.can?await get('0A',0x4A):{codes:[]},x=L.sim?{sim:true}:{};await milRead();const a=!a0.ok&&L.count===0?{ok:true,codes:[]}:a0;if(!a.ok)return null;
  const out=a.codes.map(c=>({c,...x})),add=(l,k)=>{for(const c of l){const y=out.find(o=>o.c===c);if(!y)out.push({c,[k]:true,...x});else if(k==='perm')y.perm=true}};add(b.codes,'pen');add(p.codes,'perm');
  // Guardados por ahora, sin contar los que solo quedan como permanentes
  out.now=[...new Set([...a.codes,...b.codes])].length;S.frz=out.now?await readFreeze().catch(()=>null):null;return out},
async read(){const g=gen;S.clr=false;L.hold='Leyendo fallas…';Voz.di('leyendo');draw(true);try{const n=await A.scan();if(g!==gen)return;
  Voz.di(!n?'noleyo':!n.length?'sinfallas':n.length>10?'muchos':'n'+n.length);
  if(n?.length){[...new Set(n.map(c=>zoneOf(c.c)).filter(Boolean))].slice(0,2).forEach(z=>Voz.di('z-'+z));if(S.frz)Voz.di('cuadro');Voz.di('pantalla')}else if(n&&L.mon)Voz.di(L.mon.some(m=>m.falta)?'verifalta':'verilista');
  if(!n)return toast('El auto no dio una respuesta clara. Con el switch abierto, intenta otra vez.');
  S.scan.codes=[...n,...S.scan.codes.filter(c=>c.man&&!n.some(x=>x.c===c.c))];L.xray=null;L.sel='';S.ok=!n.length;if(O[s0().oid]&&!L.sim&&L.vin&&!O[s0().oid].vin)patch(s0().oid,{vin:L.vin});toast(n.length?`Encontré ${n.length} ${n.length===1?'falla':'fallas'}.`:cual('El auto','La moto')+' no tiene fallas guardadas.')}catch{if(g===gen){Voz.di('noleyo');toast('No se pudo leer. Intenta otra vez.')}}finally{if(g===gen){L.hold=false;milShow()}}},
async clear(){if(!S.clr){S.clr=true;Voz.di('seguro');return}const g=gen,s=S.scan;S.clr=false;L.hold='Borrando fallas…';Voz.di('borrando');draw(true);
  try{const r=await ask('04',15000);if(g!==gen)return;if(!payloads(r,L.can).some(p=>p[0]===0x44))return Voz.di('noborro'),toast(cual('El auto','La moto')+' no aceptó borrar. Prueba con el switch abierto y el motor apagado.');
    // En la orden queda anotado lo que tenía; aquí se quita y se vuelve a leer el auto
    if(!L.sim&&O[s.oid])patch(s.oid,{codes:mergeCodes(O[s.oid].codes,s.codes).map(c=>({...c,borrado:true})),...(S.frz?{freeze:S.frz}:{}),...(L.vin?{vin:L.vin}:{})});
    s.codes=[];S.ok=false;S.frz=null;L.xray=null;L.sel='';L.hold='Comprobando…';Voz.di('comprobando');draw(true);await sleep(L.sim?400:1500);let n=null;for(let i=0;i<3&&!n&&g===gen;i++){if(i)await sleep(1500);n=await A.scan().catch(()=>null)}if(g!==gen)return;
    Voz.di(!n?'borradas':n.now?'volvieron':n.length?'permanentes':'limpio');
    if(!n)return toast('Fallas borradas. Toca «Leer fallas» para confirmar.');
    s.codes=n;S.ok=!n.length;if(n.length&&!L.sim&&O[s.oid])patch(s.oid,{codes:mergeCodes(O[s.oid].codes,n)});toast(n.now?`Se borraron, pero ${n.now===1?'1 volvió':n.now+' volvieron'} a salir: el problema sigue.`:n.length?'Fallas borradas. Solo quedan códigos permanentes, que el auto quita solo.':cual('Listo, el auto quedó sin fallas.','Listo, la moto quedó sin fallas.'))}
  catch{if(g===gen)toast('No se pudo borrar. Intenta otra vez.')}finally{if(g===gen){L.hold=false;milShow()}}},
peak(){LIVE.peak=LIVE.v['0C']||0},
ask(){const s=S.scan;if(!s.codes.length&&!s.sym.trim())return toast('Lee las fallas o escribe los síntomas primero.');S.chat=[];iaSend(cual('¿Qué tiene el auto y cómo lo reparo?','¿Qué tiene la moto y cómo la reparo?'),true)},
iapre(v){iaSend(v)},iaotra(){iaSend('')},liga(v){if(LICENCIAS.some(x=>x[3]===v))Dev.open(v)},ianew(){S.chat=[];L.iaErr='';L.piensa=null;iaPaint()},iakey(){iaSheet()},iaweb(){Dev.open('https://aistudio.google.com/apikey')},iaoff(){Dev.iaKey('');toast('Clave quitada de este teléfono.')},
claude(){const s=S.scan;if(!s.codes.length&&!s.sym.trim())return toast('Lee las fallas o escribe los síntomas primero.');const q=mkPrompt();Dev.copy(q);Dev.open('https://claude.ai/new?q='+encodeURIComponent(q))},
google(){const s=S.scan;if(!s.codes.length&&!s.sym.trim())return toast('Lee las fallas o escribe los síntomas primero.');Dev.open('https://www.google.com/search?q='+encodeURIComponent([secreto(s.car),...s.codes.map(c=>c.c),s.codes.length?'':secreto(s.sym),'causas solución'].join(' ')))},
bak(){Dev.backup(db.dump())},rest(){Dev.restore()},
reset(){S.chat=[];L.iaErr='';S.scan={...S.scan,oid:'',car:'',sym:'',codes:[]};S.ok=false;S.frz=null},
delc(v){S.scan.codes.splice(+v,1)},save(){const s=S.scan;if(!O[s.oid])return;patch(s.oid,{codes:mergeCodes(O[s.oid].codes,s.codes),...(S.frz?{freeze:S.frz}:{}),...(L.vin&&!L.sim&&L.st==='on'?{vin:L.vin}:{}),...(S.chat.some(m=>m.r==='ia')?{ia:S.chat.filter(m=>!m.oculto).map(({r,t})=>({r,t}))}:{})});Voz.di('guardado');toast('Guardado en la orden '+O[s.oid].folio+'.')},
async demo(){const d=86400000,n=Date.now();try{
  await create({demo:true,plate:'ABC-12-34',car:'Nissan Versa 2015 1.6',km:'128000',client:'Laura Méndez',phone:'',complaint:'Tiembla en alto y prendió el check engine',status:1,codes:[{c:'P0301'}],created:n-d});
  await create({demo:true,plate:'XYZ-98-76',car:'Chevrolet Aveo 2012 1.6',km:'164500',client:'Jorge Ruiz',phone:'',complaint:'Rechinan los frenos',status:4,items:[{d:'Balatas delanteras',q:1,p:650},{d:'Mano de obra',q:1,p:400}],created:n-2*d});
  await create({demo:true,plate:'ABC-12-34',car:'Nissan Versa 2015 1.6',km:'119000',client:'Laura Méndez',phone:'',complaint:'Servicio de aceite',notes:'Cambio de aceite y filtro.',status:5,items:[{d:'Aceite y filtro',q:1,p:750},{d:'Mano de obra',q:1,p:200}],paid:950,created:n-180*d})}catch(e){toast(errTxt(e))}},
async undemo(){for(const o of list().filter(o=>o.demo))try{if(db)await db.doc('orders/'+o.id).delete();delete O[o.id]}catch(e){toast(errTxt(e));break}}};
/* Hoja que sube desde abajo; el botón Atrás del teléfono la cierra */
let hoja=null;
function sheet(html){if(!hoja){hoja=document.createElement('div');hoja.className='hoja';hoja.innerHTML='<div role="dialog" aria-modal="true"></div>';hoja.addEventListener('click',e=>{if(e.target===hoja)history.back();else tap(e)});hoja.addEventListener('submit',onSubmit);document.body.append(hoja);history.pushState({hoja:1},'')}hoja.firstChild.innerHTML=html}
const shut=()=>{hoja?.remove();hoja=null};addEventListener('popstate',shut);addEventListener('hashchange',shut);
const tap=async e=>{const b=e.target.closest('button[data-a],button[data-go]');if(!b)return;if(b.dataset.go)return go(b.dataset.go);
  const a=b.dataset.a;b.disabled=true;try{await A[a](b.dataset.v,view()[1])}catch{toast('Algo falló. Intenta otra vez.')}b.disabled=false;if(a!=='jj'&&a!=='peak'&&a!=='sec'&&a!=='newcar'&&!['gpick','gsheet','gclose','ask','iapre','iaotra','ianew','iakey','iaweb','gspan','grec','gmark','rgo'].includes(a))draw(true);
  if(a==='addi')$(`#i${O[view()[1]].items.length-1}${b.dataset.v?'p':'d'}`)?.focus()};
main.addEventListener('click',tap);
/* La bocina de arriba apaga y prende la voz */
const muteShow=()=>{const m=$('#mute'),no=Voz.quien==='no';m.classList.toggle('no',no);m.setAttribute('aria-label',no?'Prender la voz':'Apagar la voz')};
let vozAntes='leticia';$('#mute').addEventListener('click',()=>{if(Voz.quien==='no')Voz.pon(vozAntes);else{vozAntes=Voz.quien;Voz.pon('no');toast('Voz apagada.')}muteShow()});muteShow();
/* Aviso de versión nueva, como en las otras apps de JJ Studio */
async function lookUpdate(){updMsg='Buscando…';const r=await checkForUpdate();upd=r.status==='new'?r.latest:null;
  updMsg=r.status==='new'?'Hay una versión nueva.':r.status==='current'?'Tienes la última versión.':'No se pudo revisar. Comprueba tu internet e inténtalo de nuevo.'}
db=localDb();jjIntro();setTimeout(()=>Car3D.load().catch(()=>{}),3600);
db.collection('orders').onSnapshot(s=>{const n={};s.docs.forEach(x=>n[x.id]={...x.data(),...fly[x.id],...pend[x.id],id:x.id});O=n;ready=true;draw()});
db.collection('grab').onSnapshot(s=>{G={};s.docs.forEach(x=>G[x.id]={...x.data(),id:x.id})});
db.doc('config/taller').onSnapshot(s=>{if(s.exists)cfg={...cfg,...s.data()};draw()});
Dev.updState();
autoCheckForUpdate(n=>{if(!snoozed(n)){upd=n;if(view()[0]==='ordenes'||view()[0]==='ajustes')draw()}});
}

