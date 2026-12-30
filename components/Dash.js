// Tablero en vivo: la aureola de Mi taller se enciende con las revoluciones.
const LIVE={v:{},at:{},shown:0,peak:0,trace:[],mil:null,sweep:0,raf:0};
const RPM_MAX=8000,BARS=48,A0=150,A1=390;   // grados del arco
const liveReset=()=>Object.assign(LIVE,{v:{},at:{},shown:0,peak:0,trace:[],mil:null});
function liveSet(k,v){grPush(k,v);LIVE.v[k]=v;LIVE.at[k]=Date.now();if(k==='0C'&&v>LIVE.peak)LIVE.peak=v;if(k!=='0C')tile(k)}
const num0=(d,v)=>d.t?d.t(v):(d.signo&&v>0?'+':'')+v.toFixed(d.d||0).replace(/^-(0(\.0+)?)$/,'$1');
/* El mismo auto con aureola del ícono */
const carSvg=c=>`<g class="${c}"><path fill="#fff" d="M18,64L24,60L32,42Q34,38 39,38H69Q74,38 76,42L84,60L90,64V80H80V86H70V80H38V86H28V80H18Z"/><path fill="#8f0e13" d="M33,58L39,44H69L75,58Z"/><path class="faro" fill="#ffc21a" d="M26,66H36V72H26ZM72,66H82V72H72Z"/></g>`;
function dashHtml(name,practice,pids,tabs,sec){
  const bars=Array.from({length:BARS},(_,i)=>{const t=i/(BARS-1),a=(A0+t*(A1-A0))*Math.PI/180,h=42-t*42,r0=i%6?84:80,p=r=>(120+r*Math.cos(a)).toFixed(1)+' '+(116+r*Math.sin(a)).toFixed(1);return `<path d="M${p(r0)}L${p(100)}" style="--c:hsl(${h.toFixed(0)} 96% ${(58-t*6).toFixed(0)}%)"/>`}).join('');
  const nums=[0,2,4,6,8].map(k=>{const a=(A0+k/8*(A1-A0))*Math.PI/180;return `<text x="${(120+68*Math.cos(a)).toFixed(1)}" y="${(120+68*Math.sin(a)).toFixed(1)}">${k}</text>`}).join('');
  return `<section class="dash" id="dash" data-sec="${sec}" aria-label="Datos en vivo"><div class="dash-top"><span class="vivo"></span><b>${practice?'Modo de práctica':'Conectado'}</b><span>${practice?'lecturas inventadas':name}</span><em id="mil"></em></div>${tabs}<div class="caja3d"><div class="auto3d" id="auto3d"></div><p class="rpm2"><b id="rpm2">–</b> rpm</p></div><div id="carinfo"></div><div id="graf"></div>
<div class="halo"><svg viewBox="0 0 240 190" role="img" aria-label="Revoluciones del motor"><g id="bars" class="bars">${bars}</g><g class="nums">${nums}</g><g transform="translate(93 134) scale(.5)"><ellipse id="aro" cx="54" cy="24" rx="17" ry="6"/>${carSvg('auto')}</g></svg><div class="rpm"><b id="rpm">0</b><span>rpm</span></div><button type="button" class="peak" data-a="peak" aria-label="Reiniciar el máximo">Máx <b id="peak">0</b></button></div>
<canvas id="trace" class="trace" aria-hidden="true"></canvas><div class="tiles" id="tiles">${pids.map(tileHtml).join('')}</div></section>`}
const pidDef=k=>k==='RV'?RV:PIDS[k];
const tileHtml=k=>{const d=pidDef(k);return `<div class="tile${d.t?' ancho':''}" id="t-${k}" title="${d.l||d.n}"><span>${d.n}</span><p><b>${LIVE.v[k]==null?'–':num0(d,LIVE.v[k])}</b> ${d.u}</p><i><u></u></i><small></small></div>`};
function tile(k){const e=document.getElementById('t-'+k);if(!e)return;const d=pidDef(k),v=LIVE.v[k],t=v==null?'–':num0(d,v),b=e.querySelector('b');if(b.textContent!==t)b.textContent=t;
  const w=v==null||!d.max?0:Math.min(1,Math.abs(v)/d.max),u=e.querySelector('u');u.style.transform=d.signo?`translateX(${v<0?-100:0}%) scaleX(${w})`:`scaleX(${w})`;if(d.signo){u.style.left='50%';u.style.width='50%';u.style.transformOrigin=v<0?'right':'left'}
  const o=v!=null&&d.ojo?d.ojo(v,LIVE.v['0C']??-1):'';e.classList.toggle('mal',!!o);const s=e.querySelector('small'),m=o||(v!=null&&d.nota?d.nota(v):'');if(s.textContent!==m)s.textContent=m}
function milShow(){const e=document.getElementById('mil');if(e){e.textContent=LIVE.mil?'Check engine encendido':LIVE.mil===false?'Check engine apagado':'';e.className=LIVE.mil?'on':''}}
/* Dibuja a la velocidad de la pantalla: entre una lectura y otra, el medidor se desliza */
function dashRun(sweep){cancelAnimationFrame(LIVE.raf);const bars=document.getElementById('bars');if(!bars)return;
  const B=[...bars.children],R=document.getElementById('rpm'),R2=document.getElementById('rpm2'),P=document.getElementById('peak'),aro=document.getElementById('aro'),cv=document.getElementById('trace'),g=cv.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1);
  let W=0,H=0,lit=-1,last=0,prev=performance.now(),t0=sweep&&!calm()?prev:0;Object.keys(LIVE.v).forEach(k=>k!=='0C'&&tile(k));milShow();
  const size=()=>{W=cv.clientWidth;H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0)};size();
  const frame=now=>{if(!bars.isConnected)return;LIVE.raf=requestAnimationFrame(frame);const dt=Math.min(100,now-prev);prev=now;
    const v=LIVE.v['0C'],old=Date.now()-(LIVE.at['0C']||0)>3000;let show;
    LIVE.shown+=((old?0:v||0)-LIVE.shown)*(1-Math.exp(-dt/90));show=LIVE.shown;
    if(t0){const k=(now-t0)/1100;if(k>=1)t0=0;else show=RPM_MAX*Math.sin(k*Math.PI)}   // como los relojes al abrir el switch
    const n=Math.round(Math.max(0,Math.min(1,show/RPM_MAX))*BARS);if(n!==lit){const a=Math.min(n,lit<0?0:lit),b=lit<0?BARS:Math.max(n,lit);for(let i=a;i<b;i++)B[i].classList.toggle('on',i<n);lit=n;aro.style.opacity=.35+.65*n/BARS}
    const txt=t0?'':v==null||old?'–':String(Math.round(show/10)*10);if(R.textContent!==txt)R.textContent=R2.textContent=txt;const pk=String(Math.round(LIVE.peak));if(P.textContent!==pk)P.textContent=pk;
    if(now-last>50){last=now;const T=LIVE.trace,N=300;T.push(old?null:LIVE.shown);if(T.length>N)T.splice(0,T.length-N);
      if(cv.clientWidth!==W)size();const top=Math.max(2000,...T)*1.1,x=i=>W-(T.length-1-i)*W/(N-1),y=r=>H-3-r/top*(H-8);
      g.clearRect(0,0,W,H);const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'rgba(255,120,60,.55)');gr.addColorStop(1,'rgba(255,194,26,0)');
      g.beginPath();let on=false,x0=0;T.forEach((r,i)=>{if(r==null)return;if(!on){x0=x(i);g.moveTo(x0,y(r));on=true}else g.lineTo(x(i),y(r))});
      if(on){g.lineWidth=2.5;g.lineJoin='round';g.strokeStyle='#ffb52e';g.stroke();g.lineTo(W,H);g.lineTo(x0,H);g.fillStyle=gr;g.fill()}}};
  LIVE.raf=requestAnimationFrame(frame)}
