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
function decodePID(raw,can,pid){const p=payloads(raw,can).find(b=>b[0]===0x41&&b[1]===pid);if(!p)return null;const a=p[2],c=p[3];
  return pid===0x0c?(a*256+c)/4:pid===0x05?a-40:pid===0x04?a*100/255:a}
const sim={codes:'7E8 06 43 02 03 01 01 71',ask(c){const r=Math.random(),h=n=>Math.round(n).toString(16).toUpperCase().padStart(2,'0');
  if(c==='03')return this.codes;if(c==='07')return '7E8 02 47 00';if(c==='04'){this.codes='7E8 02 43 00';return '7E8 01 44'}
  if(c==='010C'){const v=Math.round((760+r*90)*4);return '7E8 04 41 0C '+h(v>>8)+' '+h(v&255)}
  return {'0105':'7E8 03 41 05 '+h(128+r*3),'0104':'7E8 03 41 04 '+h(50+r*12),'010D':'7E8 03 41 0D 00'}[c]||'NO DATA'}};
