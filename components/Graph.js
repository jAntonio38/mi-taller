// Gráficas en vivo de los datos que se elijan, y grabación para ver después fallas que van y vienen.
const GR={buf:{},rec:null,span:30,raf:0};
const GR_MAX=3,REC_MAX=10*60*1000,GR_COL=['#ffb52e','#5cc8ff','#8de07a'];
/* Cada lectura pasa por aquí: se guardan los últimos 2 minutos y, si se está grabando, también en la grabación */
function grPush(k,v){const now=Date.now(),b=GR.buf[k]||=[];b.push([now,v]);while(b.length&&now-b[0][0]>125000)b.shift();
  const r=GR.rec;if(r&&r.ks.includes(k)){(r.data[k]||=[]).push([now-r.t0,+v.toFixed(pidDef(k).d||0)])}}
const grReset=()=>{GR.buf={}};
const mmss=t=>{const s=Math.max(0,Math.round(t/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
/* Escala: deja aire arriba y abajo, y no exagera cambios chiquitos */
const GR_MIN={'0C':400,'05':10,'0D':10,RV:1,'11':10,'49':10,'04':10,'0B':10,'10':4,'0E':8,'06':10,'07':10,'08':10,'09':10,'0F':10,'5C':10,'2F':10,'46':10};
function grScale(k,pts){let a=Infinity,b=-Infinity;for(const p of pts){if(p[1]<a)a=p[1];if(p[1]>b)b=p[1]}if(a>b)return null;const min=a,max=b,need=GR_MIN[k]||.4,mid=(a+b)/2;if(b-a<need){a=mid-need/2;b=mid+need/2;if(min>=0&&a<0){b-=a;a=0}}const m=(b-a)*.08;return{a:a-m,b:b+m,min,max}}
/* pts: [tiempo, valor]; se corta la línea si pasaron más de 2.5 s sin lectura */
function grDraw(cv,k,col,pts,t0,t1,marks=[],cur=null){const W=cv.clientWidth,H=cv.clientHeight;if(!W)return null;const dpr=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
  const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);const s=grScale(k,pts),x=t=>(t-t0)/(t1-t0)*W;g.strokeStyle='rgba(255,255,255,.1)';g.lineWidth=1;for(const q of[.25,.5,.75]){g.beginPath();g.moveTo(0,H*q);g.lineTo(W,H*q);g.stroke()}
  for(const m of marks){g.fillStyle='rgba(255,194,26,.85)';g.fillRect(x(m)-1,0,2,H)}if(!s)return null;const y=v=>H-(v-s.a)/(s.b-s.a)*H;
  if(s.a<0&&s.b>0){g.strokeStyle='rgba(255,255,255,.35)';g.beginPath();g.moveTo(0,y(0));g.lineTo(W,y(0));g.stroke()}
  g.strokeStyle=col;g.lineWidth=2.5;g.lineJoin='round';g.beginPath();let pt=null;for(const[t,v]of pts){pt!=null&&t-pt<2500?g.lineTo(x(t),y(v)):g.moveTo(x(t),y(v));pt=t}g.stroke();
  if(cur!=null){g.fillStyle='#fff';g.fillRect(x(cur)-1,0,2,H)}return s}
const grStrip=(k,i)=>`<div class="tira"><p><span><i style="background:${GR_COL[i]}"></i>${pidDef(k).l||pidDef(k).n}</span><b id="gv-${k}">–</b></p><canvas id="gc-${k}"></canvas><p class="sm"><span id="gm-${k}"></span></p></div>`;
const grText=(k,v)=>v==null?'–':num0(pidDef(k),v)+' '+pidDef(k).u;
const grRange=(k,s)=>s?`Mínimo ${grText(k,s.min)} · Máximo ${grText(k,s.max)}`:'Esperando lecturas…';
const put=(id,t)=>{const e=document.getElementById(id);if(e&&e.textContent!==t)e.textContent=t};
function grHtml(ks,all,recs){const r=GR.rec;return `<div class="row"><button data-a="grec" class="${r?'grabando':''}">${r?'<i></i> Detener <b id="gt">0:00</b>':'Grabar'}</button>${r?'<button data-a="gmark">Marcar momento</button>':`<button data-a="gspan">${GR.span===30?'Ver 2 minutos':'Ver 30 segundos'}</button>`}</div>
${r?`<p class="sm">Toca «Marcar momento» cuando se sienta la falla.${r.marks.length?` Marcas: ${r.marks.length}.`:''}</p>`:''}${ks.map(grStrip).join('')}
${r?'':`<div class="que"><p><span>En la gráfica</span>${ks.map(k=>pidDef(k).n).join(', ')}</p><button data-a="gsheet">Cambiar</button></div>${recs}`}`}
/* Hoja para elegir, ordenada por tema */
const GR_TEMAS=[['Motor',['0C','05','0D','04','11','49','RV']],['Aire y encendido',['0B','10','0E','0F']],['Mezcla y oxígeno',null],['Otros',['2F','5C','46']]];
function grSheet(ks,all){const known=GR_TEMAS.flatMap(t=>t[1]||[]),full=ks.length>=GR_MAX;return `<h3>¿Qué quieres graficar?</h3><p>Hasta ${GR_MAX} datos. Llevas ${ks.length}. Con menos, cada uno se lee más rápido.</p>${GR_TEMAS.map(([t,l])=>{const o=l?l.filter(k=>all.includes(k)):all.filter(k=>!known.includes(k));return o.length?`<h4>${t}</h4><div class="op">${o.map(k=>{const on=ks.includes(k);return `<button data-a="gpick" data-v="${k}" aria-pressed="${on}" ${full&&!on?'disabled':''}>${pidDef(k).n}</button>`}).join('')}</div>`:''}).join('')}<button class="p next" data-a="gclose">Listo</button>`}
function grRun(ks){cancelAnimationFrame(GR.raf);let last=0;const f=now=>{if(!document.getElementById('gc-'+ks[0]))return;GR.raf=requestAnimationFrame(f);if(now-last<45||document.getElementById('gc-'+ks[0]).offsetParent===null)return;last=now;const t1=Date.now(),t0=t1-GR.span*1000,r=GR.rec;
    ks.forEach((k,i)=>{const pts=(GR.buf[k]||[]).filter(p=>p[0]>t0-2500),s=grDraw(document.getElementById('gc-'+k),k,GR_COL[i],pts,t0,t1,r?r.marks.map(m=>m+r.t0):[]),l=pts[pts.length-1];put('gv-'+k,grText(k,l&&t1-l[0]<4000?l[1]:null));put('gm-'+k,grRange(k,s))});if(r)put('gt',mmss(t1-r.t0))};GR.raf=requestAnimationFrame(f)}
/* ---- Ver una grabación ---- */
const recAt=(pts,t)=>{let r=null;for(const p of pts){if(p[0]>t)break;r=p}return r&&t-r[0]<2500?r[1]:null};
const recHtml=(g,esc,extra)=>`<section class="dash graf"><p class="tcur"><b id="rt">0:00</b> de ${mmss(g.dur)}</p>${g.ks.filter(pidDef).map(grStrip).join('')}<input type="range" id="rs" min="0" max="${g.dur}" step="50" value="${g.marks[0]??0}" aria-label="Momento de la grabación">${g.marks.length?`<div class="row">${g.marks.map((m,i)=>`<button data-a="rgo" data-v="${m}">Marca ${i+1} · ${mmss(m)}</button>`).join('')}</div>`:''}<p class="sm">Desliza la barra para ver los valores de cada momento.</p></section>${extra}`;
function recPaint(g){cancelAnimationFrame(GR.raf);const t=+document.getElementById('rs')?.value||0;put('rt',mmss(t));g.ks.filter(pidDef).forEach((k,i)=>{const c=document.getElementById('gc-'+k),pts=g.data[k]||[];if(!c)return;const s=grDraw(c,k,GR_COL[i],pts,0,Math.max(1,g.dur),g.marks,t);put('gv-'+k,grText(k,recAt(pts,t)));put('gm-'+k,grRange(k,s))})}
