// Comprueba que las respuestas del escáner se lean bien. Uso: npm run check
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const c=vm.createContext({});for(const f of['pids','elm327','dtc'])vm.runInContext(fs.readFileSync(path.join(__dirname,`../helpers/${f}.js`),'utf8'),c);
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
console.log('Lector del escáner: bien');
