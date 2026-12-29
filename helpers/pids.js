// Datos en vivo que se le piden al auto. f recibe los bytes de la respuesta; ojo(v,rpm) dice si algo merece revisión.
const PIDS={
  '0C':{n:'Revoluciones',u:'rpm',f:(a,b)=>(a*256+b)/4},
  '0D':{n:'Velocidad',u:'km/h',f:a=>a,max:200,rapido:1},
  '05':{n:'Motor',l:'Temperatura del motor',u:'°C',f:a=>a-40,max:130,ojo:v=>v>=110?'Muy caliente':''},
  '11':{n:'Acelerador',u:'%',f:a=>a*100/255,max:100,rapido:1},
  '04':{n:'Carga',l:'Carga del motor',u:'%',f:a=>a*100/255,max:100,rapido:1},
  '0B':{n:'Presión',l:'Presión de admisión',u:'kPa',f:a=>a,max:255,rapido:1},
  '10':{n:'Flujo de aire',u:'g/s',f:(a,b)=>(a*256+b)/100,max:200,d:1,rapido:1},
  '0E':{n:'Avance',l:'Avance de encendido',u:'°',f:a=>a/2-64,max:60,d:1,rapido:1},
  '06':{n:'Ajuste corto',l:'Ajuste de combustible corto',u:'%',f:a=>a*100/128-100,max:25,d:1,signo:1,ojo:v=>v>=20?'Mezcla pobre':v<=-20?'Mezcla rica':''},
  '07':{n:'Ajuste largo',l:'Ajuste de combustible largo',u:'%',f:a=>a*100/128-100,max:25,d:1,signo:1,ojo:v=>v>=20?'Mezcla pobre':v<=-20?'Mezcla rica':''},
  '08':{n:'Corto banco 2',l:'Ajuste de combustible corto, banco 2',u:'%',f:a=>a*100/128-100,max:25,d:1,signo:1,ojo:v=>v>=20?'Mezcla pobre':v<=-20?'Mezcla rica':''},
  '09':{n:'Largo banco 2',l:'Ajuste de combustible largo, banco 2',u:'%',f:a=>a*100/128-100,max:25,d:1,signo:1,ojo:v=>v>=20?'Mezcla pobre':v<=-20?'Mezcla rica':''},
  '03':{n:'Control de mezcla',u:'',f:a=>a,t:v=>v&18?'Cerrado':v?'Abierto':'Apagado',nota:v=>v&2?'Usa los sensores':v&1?'Aún en frío':v&4?'Por carga o frenado':'',ojo:v=>v&24?'Con falla':''},
  '49':{n:'Pedal',l:'Posición del pedal',u:'%',f:a=>a*100/255,max:100,rapido:1},
  '0F':{n:'Aire',l:'Temperatura del aire de admisión',u:'°C',f:a=>a-40,max:100},
  '5C':{n:'Aceite',l:'Temperatura del aceite',u:'°C',f:a=>a-40,max:160},
  '2F':{n:'Gasolina',l:'Nivel de combustible',u:'%',f:a=>a*100/255,max:100},
  '46':{n:'Ambiente',l:'Temperatura ambiente',u:'°C',f:a=>a-40,max:60},
};
// Orden en el tablero: lo más importante primero
const PID_ORDER=['05','0D','04','11','49','0B','10','0E','0F','2F','5C','46'];
/* Sensores de oxígeno: hasta 8, en tres formatos (0x14 voltaje, 0x24 y 0x34 mezcla o lambda). Se usa el mejor que tenga el auto.
   El dato 1D indica que están repartidos en 4 bancos de 2; si no, son 2 bancos de 4. */
function o2Pids(has){const out=[],found=[];for(let i=0;i<8;i++){const k=[0x34,0x24,0x14].map(b=>(b+i).toString(16).toUpperCase()).find(k=>has.has(k));if(k)found.push([k,has.has('1D')?1+(i>>1):1+(i>>2),has.has('1D')?1+(i&1):1+(i&3)])}
  const two=found.some(f=>f[1]>1);for(const[k,b,s]of found){const w=k[0]!=='1',n='O2 '+(s===1?'antes':s===2?'después':'sensor '+s)+(two?' B'+b:'');
    PIDS[k]={n,l:`Sensor de oxígeno ${s===1?'antes del':s===2?'después del':s+' del'} catalizador, banco ${b}`,u:w?'λ':'V',f:w?(a,b)=>(a*256+b)*2/65536:a=>a/200,max:w?2:1.2,d:2,rapido:1};out.push(k)}
  return out}
const mixPids=has=>[...(has.has('03')?['03']:[]),...o2Pids(has),...['06','07','08','09'].filter(k=>has.has(k))];
const RV={n:'Batería',u:'V',max:16,d:1,ojo:(v,rpm)=>v>15.2?'Voltaje alto':rpm>500&&v<12.8?'No está cargando bien':rpm<100&&v<11.8?'Batería baja':''};
const decodeVolt=raw=>{const m=String(raw).match(/(\d{1,2}\.\d+)\s*V/i);return m?+m[1]:null};
/* Lista de datos que el auto sí tiene (bloques 00, 20 y 40) */
function decodeMask(raw,can,base){const out=new Set();for(const p of payloads(raw,can))if(p[0]===0x41&&p[1]===base)
  for(let i=0;i<32;i++)if(p[2+(i>>3)]&(128>>(i&7)))out.add((base+i+1).toString(16).toUpperCase().padStart(2,'0'));return out}
/* ¿Está encendido el check engine? */
function decodeMil(raw,can){const p=payloads(raw,can).filter(p=>p[0]===0x41&&p[1]===1);return p.length?p.some(x=>x[2]&128):null}
