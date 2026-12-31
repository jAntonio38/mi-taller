// Convierte las motos de Mint (CC0, https://mint.gg/free-3d-models) a static/autos/m-*.js, con menos triángulos.
// node scripts/autos/motos.js <carpeta con glb/, out/ (de motos.py) y node_modules/meshoptimizer>
const fs=require('fs'),path=require('path'),R=path.resolve(process.argv[2]),OUT=path.join(__dirname,'../../static/autos');
/* largo real aproximado, en metros */
const MOTOS={trabajo:['red-commuter-motorcycle',1.98],motoneta:['modern-commuter-scooter',1.86],deportiva:['blue-street-motorbike',2.03],naked:['naked-street-motorcycle',2.05],cross:['blue-motocross-bike',2.1],aventura:['adventure-touring-motorcycle',2.2],custom:['black-cruiser-motorcycle',2.3]};
(async()=>{const{MeshoptSimplifier:S}=await import('file://'+path.join(R,'node_modules/meshoptimizer/index.js'));await S.ready;
for(const[n,[f,largo]]of Object.entries(MOTOS)){const b=fs.readFileSync(path.join(R,'glb',f+'.glb')),l=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+l)),B=b.subarray(28+l),pr=j.meshes[0].primitives[0];
  const acc=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],c={VEC3:3,VEC2:2,SCALAR:1}[a.type],o=(v.byteOffset||0)+(a.byteOffset||0),r=[];for(let k=0;k<a.count*c;k++)r.push(a.componentType===5126?B.readFloatLE(o+k*4):a.componentType===5125?B.readUInt32LE(o+k*4):B.readUInt16LE(o+k*2));return r};
  const P=Float32Array.from(acc(pr.attributes.POSITION)),Nn=acc(pr.attributes.NORMAL),U=acc(pr.attributes.TEXCOORD_0),I=Uint32Array.from(acc(pr.indices));
  const at=new Float32Array(P.length/3*5);for(let i=0;i<P.length/3;i++)at.set([Nn[i*3],Nn[i*3+1],Nn[i*3+2],U[i*2],U[i*2+1]],i*5);
  const[X]=S.simplifyWithAttributes(I,P,3,at,5,[.4,.4,.4,.6,.6],null,12500*3,.02,[]);
  let mn=[9,9,9],mx=[-9,-9,-9];for(let i=0;i<P.length;i++){mn[i%3]=Math.min(mn[i%3],P[i]);mx[i%3]=Math.max(mx[i%3],P[i])}const k=largo/(mx[2]-mn[2]),cz=(mx[2]+mn[2])/2,cx=(mx[0]+mn[0])/2;
  /* El frente es +z en el original y +x en la app */
  const V=new Map(),pos=[],nor=[],uv=[],ix=[];for(const i of X){let q=V.get(i);if(q==null){q=pos.length/3;V.set(i,q);pos.push(...[(P[i*3+2]-cz)*k,(P[i*3+1]-mn[1])*k,-(P[i*3]-cx)*k].map(x=>Math.round(x*1e4)));nor.push(...[Nn[i*3+2],Nn[i*3+1],-Nn[i*3]].map(x=>Math.round(x*127)),0);uv.push(...[U[i*2],1-U[i*2+1]].map(x=>Math.round(x*8191)))}ix.push(q)}
  const b64=a=>Buffer.from(a.buffer).toString('base64'),img=f=>'data:image/webp;base64,'+fs.readFileSync(path.join(R,'out',f)).toString('base64');
  const d={n:pos.length/3,g:[['body',0,ix.length]],F:+(largo/2).toFixed(3),R:-(largo/2).toFixed(3),alto:+((mx[1]-mn[1])*k).toFixed(3),ancho:+((mx[0]-mn[0])*k).toFixed(3),p:b64(Int16Array.from(pos)),no:b64(Int8Array.from(nor)),uv:b64(Int16Array.from(uv)),ix:b64(Uint16Array.from(ix)),map:img(n+'.webp'),orm:img(n+'-orm.webp')};
  if(d.n>65535)throw Error('muchos vértices');const o=path.join(OUT,'m-'+n+'.js');fs.writeFileSync(o,`/* Modelo: "${f}" de Mint (mint.gg), CC0 1.0. Ver static/autos/LICENCIA.txt */\n(window.AUTOS||={})["m-${n}"]=${JSON.stringify(d)};\n`);console.log(n,d.n,'vértices',ix.length/3,'triángulos alto',d.alto,'ancho',d.ancho,(fs.statSync(o).size/1024|0)+' KB')}})();
