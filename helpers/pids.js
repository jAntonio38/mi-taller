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
  '0F':{n:'Aire',l:'Temperatura del aire de admisión',u:'°C',f:a=>a-40,max:100},
  '5C':{n:'Aceite',l:'Temperatura del aceite',u:'°C',f:a=>a-40,max:160},
  '2F':{n:'Gasolina',l:'Nivel de combustible',u:'%',f:a=>a*100/255,max:100},
  '46':{n:'Ambiente',l:'Temperatura ambiente',u:'°C',f:a=>a-40,max:60},
};
// Orden en el tablero: lo más importante primero
const PID_ORDER=['05','0D','04','11','06','07','0B','10','0E','0F','2F','5C','46'];
const RV={n:'Batería',u:'V',max:16,d:1,ojo:(v,rpm)=>v>15.2?'Voltaje alto':rpm>500&&v<12.8?'No está cargando bien':rpm<100&&v<11.8?'Batería baja':''};
const decodeVolt=raw=>{const m=String(raw).match(/(\d{1,2}\.\d+)\s*V/i);return m?+m[1]:null};
/* Lista de datos que el auto sí tiene (bloques 00, 20 y 40) */
function decodeMask(raw,can,base){const out=new Set();for(const p of payloads(raw,can))if(p[0]===0x41&&p[1]===base)
  for(let i=0;i<32;i++)if(p[2+(i>>3)]&(128>>(i&7)))out.add((base+i+1).toString(16).toUpperCase().padStart(2,'0'));return out}
/* ¿Está encendido el check engine? */
function decodeMil(raw,can){const p=payloads(raw,can).filter(p=>p[0]===0x41&&p[1]===1);return p.length?p.some(x=>x[2]&128):null}
