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
function decodeDTC(raw,can,mode=0x43){const ps=payloads(raw,can),out=[];let ok=false;
  for(const p of ps){if(p[0]!==mode)continue;ok=true;const h=can?p.slice(2,2+2*p[1]):p.slice(1);
    for(let i=0;i+1<h.length;i+=2){const v=h[i]*256+h[i+1];if(v)out.push('PCBU'[v>>14]+((v>>12)&3)+(v&0xfff).toString(16).toUpperCase().padStart(3,'0'))}}
  return{ok:ok&&!ps.bad,codes:[...new Set(out)]}}
function decodePID(raw,can,pid){const p=payloads(raw,can).find(b=>b[0]===0x41&&b[1]===pid&&b.length>2),d=PIDS[pid.toString(16).toUpperCase().padStart(2,'0')];
  if(!p||!d||p.length<2+d.f.length)return null;const v=d.f(p[2],p[3]);return Number.isFinite(v)?v:null}
/* Auto de práctica: marcha mínima y un acelerón cada pocos segundos */
const sim={codes:'7E8 06 43 02 03 01 01 71',rpm(){const t=Date.now()/1000%9;return 780+Math.sin(t*9)*15+(t>4&&t<7?3600*Math.sin((t-4)/3*Math.PI):0)},
  ask(c0){const c=/^01..1$/.test(c0)?c0.slice(0,4):c0,h=n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).toUpperCase().padStart(2,'0'),r=this.rpm(),g=(r-780)/3600;
    if(c==='03')return this.codes;if(c==='07')return '7E8 02 47 00';if(c==='04'){this.codes='7E8 02 43 00';return '7E8 01 44'}
    if(c==='0101')return '7E8 06 41 01 '+(this.codes.length>12?'82':'00')+' 07 65 04';if(c==='0100')return '7E8 06 41 00 1E 3F 80 03';if(c==='0120')return '7E8 06 41 20 00 02 00 00';if(c==='ATRV')return '14.1V';
    if(c==='010C'){const v=Math.round(r*4);return '7E8 04 41 0C '+h(v>>8)+' '+h(v&255)}
    if(c==='0110'){const v=Math.round((3+g*60)*100);return '7E8 04 41 10 '+h(v>>8)+' '+h(v&255)}
    const v={'05':131,'04':50+g*130,'0D':0,'11':38+g*150,'0B':34+g*60,'0E':148+g*30,'06':130,'07':126,'0F':74,'2F':150}[c.slice(2)];
    return v==null?'NO DATA':'7E8 03 41 '+c.slice(2)+' '+h(v)}};
