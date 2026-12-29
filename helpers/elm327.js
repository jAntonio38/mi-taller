// Lee las respuestas del escáner ELM327 y trae un simulador para practicar sin auto.
/* ---- ELM327 ---- */
/* Devuelve los bytes de datos de cada computadora del auto. En CAN se piden encabezados (ATH1) para no mezclar respuestas. */
function payloads(raw,can){const out=[],m={};
  for(const l0 of String(raw).toUpperCase().split(/[\r\n>]+/)){const l=l0.replace(/\s/g,'');if(!/^([0-9A-F]{2})+$/.test(can&&/^7E/.test(l)?'0'+l:l))continue;
    if(!can){out.push(l.match(/../g).map(x=>parseInt(x,16)));continue}
    const h=l.match(/^(7E[89A-F]|18DAF1[0-9A-F]{2})(.+)$/);if(!h)continue;const b=h[2].match(/../g).map(x=>parseInt(x,16)),t=b[0]>>4;
    if(t===0)out.push(b.slice(1,1+b[0]));
    else if(t===1)m[h[1]]={n:((b[0]&15)<<8)+b[1],d:b.slice(2),k:1};
    else if(t===2&&m[h[1]]){const x=m[h[1]];if((b[0]&15)!==(x.k&15)){delete m[h[1]];continue}x.k++;x.d.push(...b.slice(1));if(x.d.length>=x.n){out.push(x.d.slice(0,x.n));delete m[h[1]]}}}
  if(Object.keys(m).length)out.bad=true;return out}
const codeOf=v=>'PCBU'[v>>14]+((v>>12)&3)+(v&0xfff).toString(16).toUpperCase().padStart(3,'0');
function decodeDTC(raw,can,mode=0x43){const ps=payloads(raw,can),out=[];let ok=false;
  for(const p of ps){if(p[0]!==mode)continue;ok=true;const h=can?p.slice(2,2+2*p[1]):p.slice(1);
    for(let i=0;i+1<h.length;i+=2){const v=h[i]*256+h[i+1];if(v)out.push(codeOf(v))}}
  return{ok:ok&&!ps.bad,codes:[...new Set(out)]}}
/* mode 0x41: dato en vivo; 0x42: el mismo dato en el cuadro congelado, que trae un byte más */
function decodePID(raw,can,pid,mode=0x41){const o=mode===0x42?3:2,p=payloads(raw,can).find(b=>b[0]===mode&&b[1]===pid&&b.length>o),d=PIDS[pid.toString(16).toUpperCase().padStart(2,'0')];
  if(!p||!d||p.length<o+d.f.length)return null;const v=d.f(p[o],p[o+1]);return Number.isFinite(v)?v:null}
/* Auto de práctica: marcha mínima y un acelerón cada pocos segundos */
const sim={ok:false,rpm(){const t=Date.now()/1000%9;return 780+Math.sin(t*9)*15+(t>4&&t<7?3600*Math.sin((t-4)/3*Math.PI):0)},
  /* Arma la respuesta como la mandaría un auto CAN, también si va en varias partes */
  can(b){const h=x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).toUpperCase().padStart(2,'0');if(b.length<8)return '7E8 '+[b.length,...b].map(h).join(' ');
    const l=['7E8 1'+(b.length>>8).toString(16)+' '+[b.length&255,...b.slice(0,6)].map(h).join(' ')];for(let i=6,k=1;i<b.length;i+=7,k++)l.push('7E8 2'+(k&15).toString(16).toUpperCase()+' '+b.slice(i,i+7).map(h).join(' '));return l.join('\r')},
  live(k,t){const r=t?2300:this.rpm(),g=(r-780)/3600,w=v=>[v>>8,v&255];
    return{'0C':w(Math.round(r*4)),'10':w(Math.round((3+g*60)*100)),'05':[t?96:131],'04':[50+g*130],'0D':[t?48:0],'11':[38+g*150],'49':[40+g*160],'0B':[34+g*60],'0E':[148+g*30],'06':[t?158:130],'07':[t?152:126],'0F':[74],'2F':[150],'03':[t?1:2,0],
      '14':[90+70*Math.sin(Date.now()/350),128],'15':[128+6*Math.sin(Date.now()/2500),255]}[k]},
  ask(c0){const c=/^01..1$/.test(c0)?c0.slice(0,4):c0,k=c.slice(2,4),txt=s=>[...s].map(x=>x.charCodeAt(0));
    if(c==='ATRV')return '14.1V';if(c==='04'){this.ok=true;return this.can([0x44])}
    if(c==='03')return this.can(this.ok?[0x43,0]:[0x43,2,3,1,1,0x71]);if(c==='07')return this.can([0x47,0]);if(c==='0A')return this.can([0x4A,0]);
    if(c==='0101')return this.can([0x41,1,this.ok?0:0x82,this.ok?0x77:7,0x65,this.ok?0x65:4]);
    if(c==='0100')return this.can([0x41,0,0x3E,0x3F,0x98,3]);if(c==='0120')return this.can([0x41,0x20,0,2,0,1]);if(c==='0140')return this.can([0x41,0x40,0,0x80,0,0]);
    if(c==='0902')return this.can([0x49,2,1,...txt('PRACTCA0000000000')]);if(c==='0904')return this.can([0x49,4,1,...txt('PRACTICA-V1'),0,0,0,0,0]);
    if(c.startsWith('02')){if(this.ok)return 'NO DATA';if(k==='00')return this.can([0x42,0,0,0x7E,0x3F,0x80,0]);if(k==='02')return this.can([0x42,2,0,3,1]);const v=this.live(k,true);return v?this.can([0x42,parseInt(k,16),0,...v]):'NO DATA'}
    const v=this.live(k);return c.startsWith('01')&&v?this.can([0x41,parseInt(k,16),...v]):'NO DATA'}};
