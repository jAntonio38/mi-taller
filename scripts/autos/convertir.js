// Convierte «Generic passenger car pack» (Comrade1280, CC BY 4.0) a static/autos/*.js, para que la app los use sin internet.
// node scripts/autos/convertir.js <carpeta con tum/ (repositorio TUM-VT/Sumonity-PassengerCars) y npm/node_modules/three>
// Antes: python3 scripts/autos/texturas.py <carpeta>
const{chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const R=path.resolve(process.argv[2]),AQUI=__dirname,OUT=path.join(AQUI,'../../static/autos');
const s=http.createServer((q,r)=>{const u=decodeURI(q.url),f=u==='/leer.html'?path.join(AQUI,'leer.html'):path.join(R,u);if(!f.startsWith(R)&&!f.startsWith(AQUI)||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html'}[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0,async()=>{
  const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>{console.error(e.message);process.exit(1)});await p.goto(`http://localhost:${s.address().port}/leer.html`);await p.waitForFunction('window.done',null,{timeout:90000});
  fs.mkdirSync(OUT,{recursive:true});
  for(const n of await p.evaluate('Object.keys(autos)')){const{g,ruedas}=await p.evaluate(n=>autos[n],n);
    /* Centro a la mitad del largo, piso en 0 */
    let F=-9e9,B=9e9;for(let i=0;i<g.body.length;i+=8){F=Math.max(F,g.body[i]);B=Math.min(B,g.body[i])}const cx=(F+B)/2,y0=Math.min(...ruedas.map(r=>r.mn[1])),cz=ruedas.reduce((a,r)=>a+(r.mn[2]+r.mx[2])/2,0)/ruedas.length;
    const V=new Map(),pos=[],nor=[],uv=[],ix=[],grupos=[];
    for(const k of['body','optics','glass','wheel']){const a=g[k],ini=ix.length;for(let i=0;i<a.length;i+=8){const q=[(a[i]-cx)*10000,(a[i+1]-y0)*10000,(a[i+2]-cz)*10000].map(Math.round),m=[a[i+3],a[i+4],a[i+5]].map(x=>Math.round(x*127)),t=[a[i+6],a[i+7]].map(x=>Math.round(Math.min(4,Math.max(-4,x))*8191)),key=k+[q,m,t];let j=V.get(key);if(j==null){j=pos.length/3;V.set(key,j);pos.push(...q);nor.push(...m,0);uv.push(...t)}ix.push(j)}grupos.push([k,ini,ix.length-ini])}
    if(pos.length/3>65535)throw Error('muchos vértices');
    const ejes=[...new Set(ruedas.map(r=>+(((r.mn[0]+r.mx[0])/2)-cx).toFixed(2)))].sort((a,b)=>b-a),b64=a=>Buffer.from(a.buffer).toString('base64'),img=(f,t)=>`data:image/webp;base64,`+fs.readFileSync(path.join(R,'out',f)).toString('base64');
    const d={n:pos.length/3,g:grupos,ej:[ejes[0],ejes[ejes.length-1]],r:+((ruedas[0].mx[1]-ruedas[0].mn[1])/2).toFixed(3),via:+((Math.max(...ruedas.map(r=>r.mx[2]))-Math.min(...ruedas.map(r=>r.mn[2])))/2).toFixed(3),F:+(F-cx).toFixed(3),R:+(B-cx).toFixed(3),
      p:b64(Int16Array.from(pos.map(x=>x/1))),no:b64(Int8Array.from(nor)),uv:b64(Int16Array.from(uv)),ix:b64(Uint16Array.from(ix)),map:img(n+'.webp'),orm:img(n+'-orm.webp'),rin:img(n+'-rin.webp'),rinm:img(n+'-rinm.webp')};
    /* Perfil: altura al centro en 60 puntos de adelante a atrás, dónde hay vidrio, y qué tanto salen el frente y la cola a cada 5 cm (para las placas) */
    const tri=[];for(const[k,i0,c]of grupos)if(k!=='wheel')for(let i=i0;i<i0+c;i+=3)tri.push([k,...[0,1,2].map(j=>pos.slice(ix[i+j]*3,ix[i+j]*3+3).map(x=>x/10000))]);
    const corta=(u,v,a,b,w)=>{let r=[];for(const[k,A,B,C]of tri){const d=(B[u]-A[u])*(C[v]-A[v])-(C[u]-A[u])*(B[v]-A[v]);if(Math.abs(d)<1e-9)continue;const s=((a-A[u])*(C[v]-A[v])-(C[u]-A[u])*(b-A[v]))/d,t=((B[u]-A[u])*(b-A[v])-(a-A[u])*(B[v]-A[v]))/d;if(s<0||t<0||s+t>1)continue;r.push([A[w]+s*(B[w]-A[w])+t*(C[w]-A[w]),k])}return r};
    d.top=[];const vidrio=[];for(let i=0;i<60;i++){const x=(F-B)/2*(1-2*(i+.5)/60),h=corta(0,2,x,.031,1).sort((a,b)=>b[0]-a[0])[0];d.top.push(h?+h[0].toFixed(3):0);if(h?.[1]==='glass')vidrio.push(x)}
    let q=1;while(q<vidrio.length&&vidrio[q-1]-vidrio[q]<.2)q++;d.vid=[vidrio[0],vidrio[q-1],vidrio[q]??vidrio[q-1],vidrio[vidrio.length-1]].map(x=>+x.toFixed(2));
    d.fr=[];d.at=[];for(let y=.2;y<1.2;y+=.05){const h=corta(1,2,y,.031,0).map(a=>a[0]);d.fr.push(h.length?+Math.max(...h).toFixed(3):0);d.at.push(h.length?+Math.min(...h).toFixed(3):0)}
    const alto=Math.max(...pos.filter((_,i)=>i%3===1))/10000;d.alto=+alto.toFixed(3);
    fs.writeFileSync(path.join(OUT,n+'.js'),`/* Modelo: "Generic passenger car pack" de Comrade1280, CC BY 4.0, modificado. Ver static/autos/LICENCIA.txt */\n(window.AUTOS||={})[${JSON.stringify(n)}]=${JSON.stringify(d)};\n`);
    console.log(n,d.n,'vértices',ix.length/3,'triángulos',JSON.stringify({ej:d.ej,r:d.r,F:d.F,R:d.R,alto:d.alto,via:d.via}),(fs.statSync(path.join(OUT,n+'.js')).size/1024|0)+' KB')}
  await b.close();process.exit()});
