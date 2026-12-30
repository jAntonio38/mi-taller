// Revisión del auto: pruebas de emisiones, cuadro congelado, número de serie y software.
/* Pruebas de emisiones (monitores). hay = las que tiene este auto; faltan = las que aún no termina */
const MON_BASE=['Fallas de encendido','Sistema de combustible','Componentes'];
const MON_GAS=['Catalizador','Catalizador calentado','Vapores de gasolina (EVAP)','Aire secundario','Filtro de partículas','Sensores de oxígeno','Calentador de los sensores de oxígeno','Recirculación de gases (EGR) o válvulas variables'];
const MON_DIESEL=['Catalizador NMHC','Control de NOx',,'Presión del turbo',,'Sensores de escape','Filtro de partículas','Recirculación de gases (EGR) o válvulas variables'];
function decodeMon(raw,can){const ps=payloads(raw,can).filter(p=>p[0]===0x41&&p[1]===1&&p.length>=6);if(!ps.length)return null;const m=new Map(),put=(n,falta)=>n&&m.set(n,m.get(n)||falta);
  for(const p of ps){const b=p[3],L2=b&8?MON_DIESEL:MON_GAS;for(let i=0;i<3;i++)if(b>>i&1)put(MON_BASE[i],!!(b>>(i+4)&1));for(let i=0;i<8;i++)if(p[4]>>i&1)put(L2[i],!!(p[5]>>i&1))}
  return m.size?[...m].map(([n,falta])=>({n,falta})):null}
/* Texto de las respuestas del modo 09. En CAN llega entero por computadora; antes de CAN, en pedacitos numerados */
function decodeText(raw,can,pid,size){const ps=payloads(raw,can).filter(p=>p[0]===0x49&&p[1]===pid),txt=b=>b.filter(x=>x>=32&&x<127).map(x=>String.fromCharCode(x)).join('').trim(),cutUp=b=>{const o=[];for(let i=0;i<b.length;i+=size)o.push(txt(b.slice(i,i+size)));return o};
  const all=can?ps.flatMap(p=>size?cutUp(p.slice(3)):[txt(p.slice(3))]):(b=>size?cutUp(b):[txt(b)])(ps.sort((a,b)=>a[2]-b[2]).flatMap(p=>p.slice(3)));
  return [...new Set(all.filter(Boolean))]}
const decodeVin=(raw,can)=>decodeText(raw,can,2,0).find(v=>/^[A-HJ-NPR-Z0-9]{17}$/.test(v))||'';
/* Cuadro congelado (modo 02): qué código lo guardó y los datos de ese momento */
function freezeDtc(raw,can){for(const p of payloads(raw,can))if(p[0]===0x42&&p[1]===2&&p.length>=5){const v=p[3]*256+p[4];if(v)return codeOf(v)}return ''}
const FREEZE=['0C','0D','05','04','11','03','06','07','08','09','0B','10','0E','0F'];
/* Cuántas fallas dice tener el auto. Algunos no contestan nada al pedir los códigos cuando no hay ninguno */
function decodeCount(raw,can){const p=payloads(raw,can).filter(p=>p[0]===0x41&&p[1]===1&&p.length>=6);return p.length?p.reduce((t,x)=>t+(x[2]&127),0):null}
/* General Motors de antes del VIN por OBD2 (protocolo J1850 VPW): se lee por bloques, solo lectura.
   Bloques 1, 2 y 3: VIN de 5, 6 y 6 letras. Bloque 8: calibración. Bloque 0A: sistema operativo. */
const GM_BLOCKS=['3C01','3C02','3C03','3C08','3C0A'];
function decodeGm(raws){const b=(i,n)=>payloads(raws[i]||'',false).find(p=>p[0]===0x7C&&p[1]===n),t=(p,a,z)=>p?p.slice(a,z).map(x=>String.fromCharCode(x)).join(''):'';
  const vin=t(b(0,1),3,8)+t(b(1,2),2,8)+t(b(2,3),2,8),num=p=>p&&p.length>=6?((p[2]*256+p[3])*256+p[4])*256+p[5]:0,cal=num(b(3,8)),os=num(b(4,10));
  return{vin:/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)?vin:'',sw:[...(cal?['Calibración '+cal]:[]),...(os?['Sistema '+os]:[])]}}
