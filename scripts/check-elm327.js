// Comprueba que las respuestas del escáner se lean bien. Uso: npm run check
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const c=vm.createContext({});for(const f of['pids','elm327','dtc','revision','vin','ia'])vm.runInContext(fs.readFileSync(path.join(__dirname,`../helpers/${f}.js`),'utf8'),c);
const eq=(js,v)=>assert.deepStrictEqual(JSON.parse(JSON.stringify(vm.runInContext(js,c))),v,js);
eq(String.raw`decodeDTC('7E8 04 43 01 03 01\r\r',true)`,{ok:true,codes:['P0301']});
eq(String.raw`decodeDTC('7E8 02 43 00\r',true)`,{ok:true,codes:[]});
// Dos computadoras y una respuesta en varias partes, mezcladas
eq(String.raw`decodeDTC('7E8 10 08 43 03 01 33 03 01\r7E9 04 43 01 07 00\r7E8 21 C1 00 00 00 00 00 00\r',true)`,{ok:true,codes:['P0700','P0133','P0301','U0100']});
// Falta una parte: no se da por buena
eq(String.raw`decodeDTC('7E8 10 08 43 03 01 33 03 01\r',true).ok`,false);
// CAN de 29 bits y protocolos anteriores a CAN
eq(String.raw`decodeDTC('18 DA F1 10 04 43 01 04 20\r',true)`,{ok:true,codes:['P0420']});
eq(String.raw`decodeDTC('43 01 33 00 00 00 00\r',false)`,{ok:true,codes:['P0133']});
eq(`decodeDTC('NO DATA',true).ok`,false);
eq(`decodePID('7E8 04 41 0C 0C 80',true,0x0c)`,800);eq(`decodePID('41 05 7B',false,5)`,83);
// Sin espacios (ATS0), que es como responde ahora el escáner
eq(`decodePID('7E804410C0C80',true,0x0c)`,800);eq(`decodePID('7E8 03 41 0C 0C',true,0x0c)`,null);eq(`decodePID('NO DATA',true,5)`,null);
eq(`decodePID('7E8 03 41 06 80',true,6)`,0);eq(`decodeVolt('13.8V')`,13.8);eq(`decodeVolt('?')`,null);
eq(`[...decodeMask('7E8064100001800016',true,0)].length`,0);eq(`[...decodeMask('7E806410008180001',true,0)]`,['05','0C','0D','20']);
eq(`decodeMil('7E8 06 41 01 82 07 65 04',true)`,true);eq(`decodeMil('7E8 06 41 01 00 07 65 04',true)`,false);
for(const k of['P0341','P0449','P0742','P0308','U0101'])assert(!/^Código/.test(vm.runInContext(`dtc('${k}')`,c)),k);
// Sensores de oxígeno: qué banco y posición les toca, y el mejor formato
eq(`o2Pids(new Set(['13','14','15','18','19'])).map(k=>PIDS[k].n)`,['O2 antes B1','O2 después B1','O2 antes B2','O2 después B2']);
eq(`o2Pids(new Set(['1D','14','15','16','17'])).map(k=>PIDS[k].l.slice(-7))`,['banco 1','banco 1','banco 2','banco 2']);
eq(`o2Pids(new Set(['13','14','34','15']))`,['34','15']);eq(`decodePID('7E8 06 41 34 80 00 80 00',true,0x34)`,1);eq(`decodePID('7E8 04 41 15 90 FF',true,0x15)`,0.72);
eq(`[1,2,4,8,16,0].map(v=>PIDS['03'].t(v)+PIDS['03'].ojo(v))`,['Abierto','Cerrado','Abierto','AbiertoCon falla','CerradoCon falla','Apagado']);
// Verificación: catalizador y EVAP pendientes
eq(`decodeMon('7E8 06 41 01 00 07 65 05',true).filter(x=>x.falta).map(x=>x.n)`,['Catalizador','Vapores de gasolina (EVAP)']);eq(`decodeMon('7E8 06 41 01 00 07 65 05',true).length`,7);eq(`decodeMon('NO DATA',true)`,null);
eq(`decodeMon('7E8 06 41 01 00 0F 40 40',true).filter(x=>x.falta).map(x=>x.n)`,['Filtro de partículas']);
// VIN en CAN y en protocolos anteriores
eq(String.raw`decodeVin('7E8 10 14 49 02 01 31 44 34\r7E8 21 47 50 30 30 52 35 35\r7E8 22 42 31 32 33 34 35 36',true)`,'1D4GP00R55B123456');
eq(String.raw`decodeVin('49 02 01 00 00 00 31\r49 02 02 44 34 47 50\r49 02 03 30 30 52 35\r49 02 04 35 42 31 32\r49 02 05 33 34 35 36',false)`,'1D4GP00R55B123456');
eq(`decodeVin('NO DATA',true)`,'');eq(`decodeText(sim.ask('0904'),true,4,16)`,['PRACTICA-V1']);
// Cuadro congelado y permanentes
eq(`freezeDtc('7E8 05 42 02 00 03 41',true)`,'P0341');eq(`freezeDtc('7E8 05 42 02 00 00 00',true)`,'');eq(`decodePID('7E8 05 42 0C 00 0C 80',true,0x0c,0x42)`,800);eq(`decodePID('7E8 04 42 05 00 7B',true,5,0x42)`,83);
eq(`decodeDTC('7E8 04 4A 01 03 41',true,0x4A)`,{ok:true,codes:['P0341']});
// GM J1850 VPW: VIN por bloques, y auto sin fallas que no contesta al pedir los códigos
eq(String.raw`decodeGm(['7C 01 00 31 47 4D 44 58\r','7C 02 30 33 45 58 58 44\r','7C 03 31 32 33 34 35 36\r','7C 08 00 8F 25 E0\r','NO DATA'])`,{vin:'1GMDX03EXXD123456',sw:['Calibración 9381344']});
eq(`decodeGm(['NO DATA','NO DATA','NO DATA'])`,{vin:'',sw:[]});eq(`decodeGm([])`,{vin:'',sw:[]});
eq(`decodeCount('41 01 00 07 65 65',false)`,0);eq(`decodeCount('41 01 83 07 65 65',false)`,3);eq(`decodeCount('NO DATA',false)`,null);
// Datos del auto por VIN
const nh=o=>JSON.stringify({Results:[o]});
eq(`(({ok,name,motor,body})=>[ok,name,motor,body])(vinSpecs('1GMDX03E1XD',${nh({Make:'PONTIAC',Model:'Montana',ModelYear:'1999',DisplacementL:'3.4',EngineCylinders:'6',EngineConfiguration:'V-Shaped',BodyClass:'Minivan',DriveType:'4x2'})}))`,[true,'Pontiac Montana 1999','3.4 L V6','minivan']);
eq(`(({ok,name})=>[ok,name])(vinSpecs('3N1EB31S0CK',${nh({Model:'',ModelYear:'1982',PlantCountry:'MEXICO',PlantCity:'CUERNAVACA'})}))`,[false,'Nissan 2012']);
eq(`vinSpecs('1GMDX03E1XD',null).name`,'Pontiac 1999');eq(`[vinYear('XXXXXXXXXX',2026),vinYear('XXXXXXXXXT',2026),vinYear('XXXXXXXXXV',2026)]`,['1999','','']);
eq(`['Sedan/Saloon','Sport Utility Vehicle (SUV)/Multi-Purpose Vehicle (MPV)','Pickup','Cargo Van','Hatchback/Liftback/Notchback','Coupe','Wagon'].map(bodyType)`,['sedan','suv','pickup','van','hatchback','deportivo','vagoneta']);
eq(`['Pontiac Montana 1999','Nissan Versa','np300','Tsuru','CR-V 2010','Chevy'].map(guessType)`,['minivan','','pickup','','suv','hatchback']);
eq(`['P0341','P0449','P0742','P0650','P0301','P0171','P0420','P0118','P0101','P0562','U0100','C0035','P0036','P1345','P0507','P0461'].map(zoneOf)`,['motor','tanque','transmision','cabina','encendido','motor','escape','enfriamiento','admision','bateria','computadora','frenos','escape','','admision','tanque']);
// Escala de las gráficas
vm.runInContext(fs.readFileSync(path.join(__dirname,'../components/Graph.js'),'utf8'),c);
eq(`(s=>[s.min,s.max,s.b-s.a>400])(grScale('0C',[[0,800],[1,810]]))`,[800,810,true]);eq(`grScale('0C',[])`,null);eq(`(s=>s.a>=-1)(grScale('0D',[[0,0],[1,0]]))`,true);eq(`[mmss(0),mmss(65000),mmss(599000)]`,['0:00','1:05','9:59']);eq(`[recAt([[0,1],[100,2]],150),recAt([[0,1]],5000),recAt([[50,1]],10)]`,[2,null,null]);
// IA
eq(`iaText(JSON.stringify({steps:[{type:'thought',summary:[{type:'text',text:'no'}]},{type:'model_output',content:[{type:'text',text:'## Hola'},{type:'text',text:' mundo'}]}]}))`,'## Hola mundo');eq(`iaText('<html>')`,'');
eq(`[iaError(400,'{"reason":"API_KEY_INVALID"}'),iaError(429,''),iaError(0,''),iaError(503,''),iaError(400,'otra cosa'),iaError(403,'')]`,['clave','limite','red','otro','otro','clave']);
eq(`iaClean('El auto de Ana López placas abc 123 VIN 1GMDX03EXXD123456 tel 55 1234-5678, la luz del tablero. Banana',['ABC-123','1GMDX03EXXD123456','5512345678',null,''],['Ana del López'])`,'El auto de [dato privado] [dato privado] placas [dato privado] VIN [dato privado] tel [dato privado], la luz del tablero. Banana');
eq(`iaFmt('## T <b>\\n- **a** <img src=x>\\n2. b',s=>s.replace(/</g,'&lt;'))`,'<h4>T &lt;b></h4><p class="vi">• <b>a</b> &lt;img src=x></p><p class="vi">2. b</p>');
eq(`iaChunk('{"index":1,"delta":{"text":"AI ","type":"text"},"event_type":"step.delta"}').text`,'AI ');eq(`iaChunk('{"delta":{"signature":"x","type":"thought_signature"},"event_type":"step.delta"}')`,{});eq(`iaChunk('{"error":{"code":"gateway_timeout"},"event_type":"error"}').error`,true);eq(`iaError(-1,'')`,'lento');
eq(`JSON.parse(iaBody('m','low','x')).store`,false);
// Motos
const M=t=>`${JSON.stringify(t)}.map(guessType)`;
eq(M(['Italika FT150 2022','Italika DM200','Italika WS150','Honda CGL 125','Yamaha R15','Bajaj Pulsar NS200','Honda Navi','Suzuki V-Strom 650','Harley Davidson Sportster','Honda XR250 Tornado','Kawasaki Ninja 400','Vento Nitrox 250','moto']),['m-trabajo','m-cross','m-motoneta','m-trabajo','m-deportiva','m-naked','m-motoneta','m-aventura','m-custom','m-cross','m-deportiva','m-trabajo','m-trabajo']);
eq(M(['Volkswagen Vento 2016','Chevrolet Tornado 2012','Nissan Versa 2015','Dodge Avenger 2010','Nissan 370Z','Mazda CX-5','Honda CR-V','Subaru WRX','Ford F-150','Pontiac Montana 1999','Volkswagen Jetta','Jeep Wrangler','Ram 700','Lexus GS 300','Honda Odyssey Elite','Dodge Shadow','Suzuki Swift','BMW 320i','Nissan March MT 2014','Chevrolet C3500','Fiat Mobi','Ford Fusion','Audi TT','Mercedes C200']).replace('.map(guessType)','.map(guessType).filter(x=>x.startsWith("m-"))'),[]);
eq(`['Motorcycle - Scooter','Motorcycle - Sport','Motorcycle - Standard','Motorcycle - Cruiser','Motorcycle - Dual Sport / Adventure / Supermoto / On/Off-road'].map(bodyType)`,['m-motoneta','m-deportiva','m-trabajo','m-custom','m-cross']);
console.log('Lector del escáner: bien');
