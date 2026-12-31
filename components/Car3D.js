// El auto en 3D. Los modelos vienen de «Generic passenger car pack» de Comrade1280 (CC BY 4.0), preparados con scripts/autos/:
// autos genéricos por tipo de carrocería, sin marca. Medidas en metros; el frente es +x.
// m = archivo en static/autos; w = ancho sin espejos; yb = altura del piso; placa = altura de la placa delantera y trasera; tras = motor longitudinal
const CARS={
  sedan:{t:'Sedán',m:'sedan',w:1.8,yb:.24,placa:[.42,.62]},
  hatchback:{t:'Hatchback',m:'hatchback',w:1.8,yb:.24,placa:[.42,.62]},
  vagoneta:{t:'Vagoneta',m:'wagon',w:1.8,yb:.24,placa:[.42,.62]},
  suv:{t:'SUV',m:'suv',w:1.98,yb:.34,placa:[.62,.85]},
  todoterreno:{t:'Todoterreno',m:'offroad',w:1.8,yb:.4,placa:[.52,.6],tras:1},
  minivan:{t:'Minivan',m:'multivan',w:1.9,yb:.28,placa:[.42,.78]},
  pickup:{t:'Pickup',m:'pickup',w:1.98,yb:.4,placa:[.62,.55],tras:1},
  van:{t:'Van',m:'multivan',w:1.9,yb:.28,placa:[.42,.78],panel:.35,tras:1},
  deportivo:{t:'Deportivo',m:'coupe',w:1.76,yb:.22,placa:[.4,.62],tras:1},
  /* Motos: modelos de Mint (CC0). r = radio de rueda; ej = ejes; placa = [x, altura] atrás; mot = centro del motor; tq = tanque */
  'm-trabajo':{t:'Moto de trabajo',moto:1,r:.3,ej:[.66,-.62],placa:[-.95,.6],mot:[.06,.42],tq:[.16,.88]},
  'm-motoneta':{t:'Motoneta',moto:1,r:.24,ej:[.66,-.6],placa:[-.86,.6],mot:[-.42,.36],tq:[-.45,.62],cvt:1},
  'm-deportiva':{t:'Deportiva',moto:1,r:.31,ej:[.68,-.66],placa:[-.9,.78],mot:[.08,.42],tq:[.12,.9]},
  'm-naked':{t:'Naked',moto:1,r:.31,ej:[.7,-.66],placa:[-.72,.76],mot:[.08,.44],tq:[.18,.9]},
  'm-cross':{t:'Doble propósito',moto:1,r:.34,ej:[.7,-.66],placa:[-.98,.9],mot:[.08,.5],tq:[.2,.98]},
  'm-aventura':{t:'Aventura',moto:1,r:.33,ej:[.75,-.7],placa:[-1.05,.72],mot:[.1,.48],tq:[.2,1.0]},
  'm-custom':{t:'Custom',moto:1,r:.33,ej:[.78,-.72],placa:[-1.1,.55],mot:[.02,.4],tq:[.2,.82]},
};
const CAR_COLORS={Rojo:'#b3161b',Blanco:'#eef0f0',Negro:'#1b1c20',Gris:'#7d848b',Plata:'#c3c8cc',Azul:'#1c4f9c',Verde:'#24593c',Arena:'#b59f79'};
const ZONES={encendido:'Bujías y bobinas',motor:'Motor',admision:'Entrada de aire',enfriamiento:'Enfriamiento',escape:'Escape y oxígeno',tanque:'Tanque y vapores',transmision:'Transmisión',bateria:'Batería y carga',computadora:'Computadora',cabina:'Tablero y cabina',frenos:'Frenos y ruedas'};
const esMoto=t=>!!CARS[t]?.moto,ZONAS_MOTO={encendido:'Bujía y bobina',transmision:'Transmisión y cadena',cabina:'Tablero',tanque:'Tanque de gasolina',motor:'Motor'},zonaTxt=(n,tipo)=>esMoto(tipo)&&ZONAS_MOTO[n]||ZONES[n];

const Car3D=(()=>{
  let turno=0,sombra,T,ren,scene,cam,car,mats,zonesM={},aro,box,labels,opt={},scan=null,holo,ring,cutA,cutB,yaw=.75,pitch=.24,want=null,idle=0,raf=0,last=0,rpm=0,vis=true,io;
  const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no(Error(src))};document.head.append(s)});
  const una=(k,f)=>pide[k]||=f().catch(e=>{delete pide[k];throw e}),pide={};
  const load=()=>una('lib',()=>Promise.all([window.THREE?0:script('static/lib/three-0.160.0.min.js'),script('static/autos/luces.js')]));
  /* Un modelo se lee la primera vez que se usa. Texturas y geometría vienen dentro del mismo archivo */
  const bin=(s,C)=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new C(a.buffer)};
  const tex=(src,color)=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>{const t=new T.Texture(i);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;ok(t)};i.onerror=()=>no(Error('textura'));i.src=src});
  const modelo=m=>una(m,async()=>{if(!window.AUTOS[m])await script('static/autos/'+m+'.js');const d=window.AUTOS[m];if(!mats.optics.map){mats.optics.map=mats.optics.emissiveMap=await tex(window.AUTOS.luces,true);mats.optics.needsUpdate=true}
    const[map,orm,rin,rinm]=await Promise.all([tex(d.map,true),tex(d.orm),d.rin&&tex(d.rin,true),d.rinm&&tex(d.rinm)]),A=(a,n,k,norm)=>new T.BufferAttribute(Float32Array.from(a,x=>x*k),n,norm);
    const no=bin(d.no,Int8Array),n3=new Float32Array(d.n*3);for(let i=0;i<d.n;i++)for(let j=0;j<3;j++)n3[i*3+j]=no[i*4+j]/127;
    const r={...d,map,orm,rin,rinm,pos:A(bin(d.p,Int16Array),3,1e-4),nor:new T.BufferAttribute(n3,3),uvs:A(bin(d.uv,Int16Array),2,1/8191),idx:bin(d.ix,Uint16Array)};window.AUTOS[m]={};return r});
  const pintura={value:null};
  const mesh=(g,m,x=0,y=0,z=0,o)=>{const e=new T.Mesh(g,m);e.position.set(x,y,z);if(o)o.add(e);return e};
  function plateTex(txt){const c=document.createElement('canvas');c.width=256;c.height=112;const g=c.getContext('2d');g.fillStyle='#fdfdfb';g.fillRect(0,0,256,112);g.strokeStyle='#1d1917';g.lineWidth=8;g.strokeRect(6,6,244,100);g.fillStyle='#1d1917';g.font='700 58px "Barlow Condensed",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,62,220);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
  function build(k,plate,d){const o=new T.Group(),c={...CARS[k],r:d.r,ej:d.ej},{F,R}=d,h=c.w/2,[x0,x1,x2,x3]=d.vid;
    const top=x=>{const q=Math.max(0,Math.min(58.999,(F-x)/(F-R)*60-.5)),i=Math.floor(q);return d.top[i]+(d.top[i+1]-d.top[i])*(q-i)};
    const pieza=(ix,mat)=>{if(!ix.length)return;const g=new T.BufferGeometry();g.setAttribute('position',d.pos);g.setAttribute('normal',d.nor);g.setAttribute('uv',d.uvs);g.setIndex(new T.BufferAttribute(Uint16Array.from(ix),1));return mesh(g,mat,0,0,0,o)};
    mats.paint.map=d.map;mats.paint.roughnessMap=mats.paint.metalnessMap=d.orm;mats.wheel.map=d.rin;mats.wheel.roughnessMap=mats.wheel.metalnessMap=d.rinm;
    for(const[n,a,m]of d.g){const ix=d.idx.subarray(a,a+m);if(n==='glass'&&c.panel!=null){const v=[],p=[];for(let i=0;i<m;i+=3){const t=[ix[i],ix[i+1],ix[i+2]],lado=t.every(j=>Math.abs(d.pos.getZ(j))>.55&&d.pos.getX(j)<c.panel&&d.pos.getX(j)>R+.25);(lado?p:v).push(...t)}pieza(v,mats.glass);pieza(p,mats.panel)}
      else pieza(ix,{body:mats.paint,optics:mats.optics,glass:mats.glass,wheel:mats.wheel}[n])}
    mesh(new T.BoxGeometry((F-R)*.8,.08,c.w*.7),mats.dark,0,c.yb+.02,0,o);
    /* Asientos, tablero y volante, que se ven por los vidrios */
    const cabin=new T.Group(),sy=top(x1)-.98,fin=k==='pickup'?x3+.25:x3+.7;cabin.name='cabin';for(let i=0;i<(c.panel!=null||k==='deportivo'?1:3);i++){const x=x1-.62-i*.88;if(x-.4<fin&&i)break;for(const s of[1,-1]){const a=mesh(new T.BoxGeometry(.46,.14,.46),mats.seat,x,sy,s*.36,cabin),b=mesh(new T.BoxGeometry(.13,.56,.44),mats.seat,x-.27,sy+.3,s*.36,cabin);b.rotation.z=.2;mesh(new T.BoxGeometry(.09,.15,.24),mats.seat,x-.36,sy+.66,s*.36,cabin)}}
    mesh(new T.BoxGeometry(.32,.16,c.w*.74),mats.dark,x0-.36,top(x0+.1)-.06,0,cabin);{const v=mesh(new T.TorusGeometry(.17,.018,8,28),mats.dark,x0-.6,top(x0+.1)-.02,-.36,cabin);v.rotation.y=Math.PI/2;v.rotation.x=.35}o.add(cabin);
    const pm=new T.MeshStandardMaterial({map:plateTex(plate||'MI TALLER'),roughness:.6}),borde=(a,y)=>{const i=Math.max(0,Math.min(a.length-2,(y-.2)/.05)),n=[-1,0,1].map(q=>a[Math.max(0,Math.min(a.length-1,Math.round(i)+q))]);return a===d.fr?Math.max(...n):Math.min(...n)};
    for(const[a,y,s]of[[d.fr,c.placa[0],1],[d.at,c.placa[1],-1]]){const p=mesh(new T.PlaneGeometry(.33,.15),pm,borde(a,y)+s*.012,y,0,o);p.rotation.y=s*Math.PI/2}
    /* Por dentro: ubicación aproximada de cada sistema */
    zonesM={};const Z=(n,g,x,y,z,rot)=>{const m=new T.MeshStandardMaterial({color:'#aab0b6',metalness:.5,roughness:.45});const e=mesh(g,m,x,y,z,inner);if(rot)e.rotation.set(...rot);(zonesM[n]||=[]).push(e);return e},inner=new T.Group(),fx=c.ej[0],rx=c.ej[1],y=c.yb,B3=(a,b,d)=>new T.BoxGeometry(a,b,d),Y=(r,l)=>new T.CylinderGeometry(r,r,l,18),lon=opt.tras??c.tras;
    if(lon){Z('motor',B3(.62,.34,.42),fx-.02,y+.32,0);for(let i=0;i<3;i++)for(const s of[1,-1])Z('encendido',Y(.045,.12),fx+.18-i*.18,y+.54,s*.12);Z('transmision',B3(.55,.24,.28),fx-.62,y+.2,0);Z('transmision',Y(.045,fx-rx-.9),(fx+rx)/2-.42,y+.12,0,[0,0,Math.PI/2]);Z('transmision',new T.SphereGeometry(.15,18,12),rx,y+.12,0)}
    else{Z('motor',B3(.42,.36,.6),fx+.08,y+.32,-.14);for(let i=0;i<4;i++)Z('encendido',Y(.045,.12),fx+.08,y+.55,-.36+i*.15);Z('transmision',B3(.4,.3,.38),fx+.04,y+.24,.4)}
    Z('admision',new T.TorusGeometry(.16,.05,12,24,Math.PI),fx-.22,y+.5,.02,[0,Math.PI/2,0]);Z('admision',B3(.24,.14,.24),fx+.3,y+.46,.48);
    Z('enfriamiento',B3(.06,.34,c.w*.6),F-.24,y+.3,0);Z('escape',Y(.035,fx-R-.45),(fx+R)/2-.1,y+.02,-.22,[0,0,Math.PI/2]);const cat=Z('escape',new T.SphereGeometry(.13,20,14),fx-.8,y+.03,-.22);cat.scale.set(1.7,.75,1);Z('escape',B3(.42,.15,.3),R+.42,y+.06,-.3);
    Z('tanque',B3(.52,.2,c.w*.52),rx+.55,y+.13,.05);Z('tanque',B3(.16,.14,.16),rx+.12,y+.2,.45);Z('bateria',B3(.24,.2,.18),fx+.2,y+.46,-.62);Z('computadora',B3(.2,.05,.22),fx-.4,y+.52,.5);Z('cabina',B3(.12,.16,c.w*.66),x0-.32,top(x0)-.06,0);
    for(const e of c.ej)for(const s of[1,-1])Z('frenos',Y(c.r*.52,.04),e,c.r,s*(h-.29),[Math.PI/2,0,0]);inner.name='inner';o.add(inner);o.userData={F,R,alto:d.alto,largo:F-R};return o}
  function buildMoto(k,plate,d){const o=new T.Group(),c=CARS[k],{F,R}=d,[a,b]=c.ej,[mx,my]=c.mot,g=new T.BufferGeometry();g.setAttribute('position',d.pos);g.setAttribute('normal',d.nor);g.setAttribute('uv',d.uvs);g.setIndex(new T.BufferAttribute(d.idx,1));
    mats.paint.map=d.map;mats.paint.roughnessMap=mats.paint.metalnessMap=d.orm;mesh(g,mats.paint,0,0,0,o);const cabin=new T.Group();cabin.name='cabin';o.add(cabin);
    if(plate){const p=mesh(new T.PlaneGeometry(.2,.13),new T.MeshStandardMaterial({map:plateTex(plate),roughness:.6,side:T.DoubleSide}),c.placa[0],c.placa[1],0,o);p.rotation.y=-Math.PI/2}
    /* Por dentro: ubicación aproximada de cada sistema */
    zonesM={};const inner=new T.Group(),Z=(n,g,x,y,z,rot,piel)=>{const e=mesh(g,new T.MeshStandardMaterial({color:'#aab0b6',metalness:.5,roughness:.45}),x,y,z,inner);if(rot)e.rotation.set(...rot);(zonesM[n]||=[]).push(e);return e},B3=(a,b,d)=>new T.BoxGeometry(a,b,d),Y=(r,l,r2)=>new T.CylinderGeometry(r2||r,r,l,22),H=Math.PI/2;
    Z('motor',Y(.12,.24),mx-.02,my-.08,0,[H,0,0]);const inc=c.cvt?-1.2:-.25,ux=-Math.sin(inc),uy=Math.cos(inc);for(let i=0;i<6;i++)Z('motor',B3(.17,.016,.19),mx+ux*(.06+i*.03),my+uy*(.06+i*.03),0,[0,0,inc]);Z('motor',B3(.13,.2,.15),mx+ux*.13,my+uy*.13,0,[0,0,inc]);
    Z('encendido',Y(.022,.12),mx+ux*.31,my+uy*.31,0,[0,0,inc]);Z('encendido',B3(.09,.06,.06),mx+ux*.31-.12,my+uy*.31+.04,.04);
    Z('admision',Y(.04,.14),mx-.13,my+.2,0,[0,0,H]);Z('admision',B3(.16,.14,.16),mx-.28,my+.22,0);
    Z('enfriamiento',B3(.04,.22,.26),c.cvt?mx+.22:mx+.26,my+.1,0);
    const tubo=new T.CatmullRomCurve3((c.cvt?[[mx+.15,my-.05,.12],[mx,my-.12,.16],[b-.1,my-.05,.17]]:[[mx+.16,my+.18,.05],[mx+.24,my,.08],[mx+.08,my-.19,.13],[b+.15,my-.16,.17]]).map(p=>new T.Vector3(...p)));Z('escape',new T.TubeGeometry(tubo,30,.022,10),0,0,0);Z('escape',Y(.052,.4),b-.02,c.cvt?my-.03:my-.1,.18,[0,0,H-.12]);
    const tq=Z('tanque',new T.SphereGeometry(.16,24,16),c.tq[0],c.tq[1],0);tq.scale.set(1.25,.62,.72);
    if(c.cvt)Z('transmision',B3(.44,.16,.07),(mx+b)/2,(my+c.r)/2,-.14);else{Z('transmision',Y(.07,.05),mx-.17,my-.06,-.1,[H,0,0]);for(const s of[1,-1])Z('transmision',B3(Math.hypot(mx-.17-b,my-.06-c.r),.018,.018),(mx-.17+b)/2,(my-.06+c.r)/2+s*.06,-.1,[0,0,Math.atan2(my-.06-c.r,mx-.17-b)-s*.02]);Z('transmision',Y(.09,.02),b,c.r,-.1,[H,0,0])}
    Z('bateria',B3(.14,.12,.09),c.cvt?.25:mx-.36,c.cvt?.4:my+.1,0);Z('computadora',B3(.12,.04,.1),c.cvt?.4:mx-.5,c.cvt?.62:c.tq[1]-.12,0);Z('cabina',B3(.07,.1,.17),a-.24,d.alto*.74,0);
    for(const x of c.ej)Z('frenos',Y(c.r*.46,.02),x,c.r,.07,[H,0,0]);inner.name='inner';o.add(inner);o.userData={F,R,alto:d.alto,largo:F-R,moto:1};return o}
  /* Aristas doradas del auto, para el holograma */
  function hologram(){holo=new T.Group();const done=new Set();car.updateMatrixWorld(true);car.traverse(m=>{if(!m.isMesh||m.parent.name==='inner'||m.parent.name==='cabin'||done.has(m)||m.material===mats.dark||m.material===mats.wheel&&calm())return;done.add(m);const l=new T.LineSegments(new T.EdgesGeometry(m.geometry,m.material===mats.wheel?40:car.userData.moto?48:28),mats.holo);l.applyMatrix4(m.matrixWorld);holo.add(l)});scene.add(holo)}
  const cutMats=()=>['paint','glass','panel','optics','wheel','dark','seat'].map(k=>mats[k]);
  function scanStart(){if(scan&&!scan.fin)return;scan={x:0,ph:0,dir:-1,solid:car.userData.F+.35};hologram();for(const m of cutMats()){m.clippingPlanes=[cutA];m.needsUpdate=true}ring.visible=true}
  function scanEnd(){scan=null;want=.7;ring.visible=false;if(holo){holo.traverse(l=>l.geometry?.dispose());scene.remove(holo);holo=null}for(const m of cutMats()){m.clippingPlanes=null;m.needsUpdate=true}}
  function scanStep(dt){const{F,R}=car.userData,a=F+.35,b=R-.35,z=scan;
    if(z.fin||z.ph>=3){z.solid-=dt*7;z.x=z.solid;if(z.solid<=b){scanEnd();return}}
    else if(z.ph===2){z.solid+=((a+(b-a)*.62)-z.solid)*Math.min(1,dt*.9);z.x=z.solid+Math.sin(performance.now()/160)*.03}
    else{z.x+=z.dir*dt*(z.ph?4.6:3);if(z.x<b)z.dir=1;if(z.x>a)z.dir=-1;z.x=Math.max(b-.05,Math.min(a+.05,z.x))}
    cutA.constant=-z.solid;cutB.constant=z.solid;ring.position.x=z.x;mats.holo.opacity=.55+.25*Math.sin(performance.now()/300)}
  const anchor=n=>{const v=new T.Vector3(),m=zonesM[n];if(!m)return null;m[0].getWorldPosition(v);return v};
  function look(){if(!car)return;const hot=Object.keys(opt.zones||{}),x=!!opt.xray;const tinta=opt.color||CAR_COLORS.Rojo;pintura.value.set(tinta);mats.panel.color.set(tinta).multiplyScalar(.62);for(const m of[mats.paint,mats.panel]){m.transparent=x;m.opacity=x?.28:1;m.clearcoat=x?0:1;m.depthWrite=!x}mats.glass.opacity=x?.12:.78;car.getObjectByName('cabin').visible=!x;mats.paint.needsUpdate=mats.panel.needsUpdate=mats.glass.needsUpdate=true;car.getObjectByName('inner').visible=x;
    for(const n in zonesM)for(const e of zonesM[n]){const on=hot.includes(n);e.material.color.set(on?'#ff3b30':'#aab0b6');e.material.emissive.set(on?'#ff2a1f':'#000000')}
    labels.innerHTML=x?hot.map(n=>`<button type="button" data-a="zona" data-v="${n}" class="${opt.sel===n?'sel':''}">${zonaTxt(n,opt.tipo)}</button>`).join(''):''}
  function place(){const w=box.clientWidth,H=box.clientHeight,used=[];for(const b of labels.children){const v=anchor(b.dataset.v);if(!v)continue;v.y+=.25;v.project(cam);let x=(v.x+1)/2*w,y=(1-v.y)/2*H-30;const bw=b.offsetWidth/2+4;x=Math.max(bw,Math.min(w-bw,x));y=Math.max(4,y);for(let i=0;i<8;i++){const hit=used.find(u=>Math.abs(u[1]-y)<38&&Math.abs(u[0]-x)<u[2]+bw);if(!hit)break;y=hit[1]>38?hit[1]-38:hit[1]+38}used.push([x,y,bw]);b.style.visibility='visible';b.style.transform=`translate(${(x-bw+4).toFixed(1)}px,${y.toFixed(1)}px)`}}
  /* Si el teléfono no alcanza a dibujar a buen ritmo, baja la definición (hasta 1) en lugar de trabarse */
  let cuenta=0,suma=0;function medir(dt){suma+=dt;if(++cuenta<45)return;const m=suma/cuenta,p=ren.getPixelRatio();cuenta=suma=0;if(m>.055&&p>1){ren.setPixelRatio(Math.max(1,p*.75));box.dataset.w=''}}
  function frame(now){if(!box?.isConnected||!ren){raf=0;return}raf=requestAnimationFrame(frame);if(!vis||box.offsetParent===null||now-last<30)return;const dt=Math.min(.1,(now-last)/1000);last=now;medir(dt);
    if(want!=null){const d=Math.atan2(Math.sin(want-yaw),Math.cos(want-yaw));yaw+=d*Math.min(1,dt*5);if(Math.abs(d)<.01)want=null}else if(now>idle&&!calm()&&!opt.sel)yaw+=dt*(scan?.45:labels.children.length?.08:.25);
    if(scan)scanStep(dt);
    const u=car.userData,asp=box.clientWidth/box.clientHeight,k=Math.tan(Math.PI*16/180),dist=Math.max(u.largo*.5/(k*asp),(u.alto+(u.moto?.5:.75))*(u.moto?.5:.56)/k)+(u.moto?.5:1.15),cy=u.alto*.5;cam.position.set(Math.cos(yaw)*Math.cos(pitch)*dist,cy+Math.sin(pitch)*dist,Math.sin(yaw)*Math.cos(pitch)*dist);cam.lookAt(0,cy+.17,0);
    rpm+=((opt.rpm?.()||0)-rpm)*Math.min(1,dt*6);const e=scan?1.4+.8*Math.sin(now/150):.35+Math.min(1,rpm/5000)*1.8;aro.material.emissiveIntensity=e;aro.rotation.z+=dt*(.4+rpm/900);aro.scale.setScalar(u.moto?.62:1);aro.position.y=u.alto+(u.moto?.17:.3)+(calm()?0:Math.sin(now/900)*.025);
    const pulse=calm()?.7:.45+.45*Math.sin(now/260);for(const n in zonesM)if(opt.zones?.[n])for(const m of zonesM[n])m.material.emissiveIntensity=opt.sel&&opt.sel!==n?.15:pulse;
    const W=box.clientWidth,H=box.clientHeight,s=ren.getSize(new T.Vector2());if(s.x!==W||s.y!==H){ren.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()}ren.render(scene,cam);place()}
  function init(){T=window.THREE;pintura.value=new T.Color();ren=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});ren.setPixelRatio(Math.min(2.5,devicePixelRatio||1));ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.15;scene=new T.Scene();cam=new T.PerspectiveCamera(32,1,.1,60);
    /* Luces de estudio para los reflejos */
    const st=new T.Scene();st.background=new T.Color('#3a2224');const L=(x,y,z,a,b,i)=>{const m=new T.Mesh(new T.PlaneGeometry(a,b),new T.MeshBasicMaterial({color:new T.Color(1,1,1).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);st.add(m)};L(0,8,2.6,11,1.5,2.6);L(0,8,-2.6,11,1.5,2.6);L(0,9,0,14,9,.55);L(8,2.4,6,4,3.4,1.7);L(-8,2.4,-6,4,3.4,1.7);L(0,2,-9,12,2,1.6);L(0,2,9,12,2,1.6);
    const pg=new T.PMREMGenerator(ren);scene.environment=pg.fromScene(st,.03).texture;pg.dispose();const sun=new T.DirectionalLight('#fff',1.1);sun.position.set(4,7,5);scene.add(sun,new T.HemisphereLight('#fff','#40181a',.5));
    const M=(color,roughness,metalness,x={})=>new T.MeshStandardMaterial({color,roughness,metalness,...x});mats={paint:new T.MeshPhysicalMaterial({roughness:1,metalness:1,clearcoat:1,clearcoatRoughness:.04,side:T.DoubleSide}),panel:new T.MeshPhysicalMaterial({roughness:.42,metalness:.35,clearcoat:1,clearcoatRoughness:.04,side:T.DoubleSide}),wheel:M('#ffffff',1,1),optics:M('#ffffff',.12,.1,{emissive:'#ffffff',emissiveIntensity:.35}),glass:new T.MeshPhysicalMaterial({color:'#0d1317',roughness:.03,metalness:.2,transparent:true,opacity:.78,side:T.DoubleSide,depthWrite:false}),seat:M('#4a4340',.85,0),dark:M('#0c0c0e',.6,.1,{side:T.DoubleSide})};
    /* La textura «orm» dice en rojo dónde hay pintura: solo ahí se aplica el color elegido y el barniz. Lo de adentro de la lámina va oscuro */
    mats.paint.onBeforeCompile=e=>{e.uniforms.pintura=pintura;e.fragmentShader=e.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 pintura;').replace('#include <map_fragment>','vec3 lam=texture2D(roughnessMap,vRoughnessMapUv).rgb;float esP=smoothstep(.25,.75,lam.r);vec3 tx=texture2D(map,vMapUv).rgb;diffuseColor.rgb=gl_FrontFacing?mix(tx,tx*pintura,esP):tx*mix(vec3(1.),pintura,esP)*.3;').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(max(lam.g,.18),.42,esP);').replace('#include <metalnessmap_fragment>','float metalnessFactor=gl_FrontFacing?mix(lam.b*.9,.35,esP):0.;').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=gl_FrontFacing?esP:0.;\n#endif')}
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),gr=g.createRadialGradient(64,64,8,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.75)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);const sh=new T.Mesh(new T.PlaneGeometry(6.6,3.2),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));sombra=sh;sh.rotation.x=-Math.PI/2;sh.position.y=.012;scene.add(sh);const c2=document.createElement('canvas');c2.width=c2.height=256;const g2=c2.getContext('2d'),r2=g2.createRadialGradient(128,128,20,128,128,128);r2.addColorStop(0,'rgba(190,60,56,.55)');r2.addColorStop(.6,'rgba(110,24,28,.35)');r2.addColorStop(1,'rgba(70,14,18,.12)');g2.fillStyle=r2;g2.fillRect(0,0,256,256);const pl=new T.Mesh(new T.CircleGeometry(3.3,72),new T.MeshBasicMaterial({map:new T.CanvasTexture(c2),transparent:true,depthWrite:false}));pl.rotation.x=-Math.PI/2;pl.position.y=-.004;scene.add(pl);const rg=new T.Mesh(new T.RingGeometry(3.24,3.3,96),new T.MeshBasicMaterial({color:'#ff6a5e',transparent:true,opacity:.55}));rg.rotation.x=-Math.PI/2;scene.add(rg);
    ren.localClippingEnabled=true;cutA=new T.Plane(new T.Vector3(1,0,0),0);cutB=new T.Plane(new T.Vector3(-1,0,0),0);mats.holo=new T.LineBasicMaterial({color:'#ffb13d',transparent:true,opacity:.7,clippingPlanes:[cutB],depthWrite:false});
    /* La luz que recorre el auto */
    const c3=document.createElement('canvas');c3.width=c3.height=128;const g3=c3.getContext('2d');g3.shadowColor='#ff9a3c';g3.shadowBlur=16;g3.strokeStyle='#ffe2a0';g3.lineWidth=3;g3.fillStyle='rgba(255,150,60,.10)';g3.beginPath();g3.roundRect?g3.roundRect(14,14,100,100,18):g3.rect(14,14,100,100);g3.fill();g3.stroke();g3.stroke();ring=new T.Mesh(new T.PlaneGeometry(3.1,2.75),new T.MeshBasicMaterial({map:new T.CanvasTexture(c3),transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));ring.rotation.y=Math.PI/2;ring.position.y=1.02;ring.visible=false;scene.add(ring);
    aro=new T.Mesh(new T.TorusGeometry(.42,.035,14,60),M('#ffc21a',.3,.4,{emissive:'#ffb000',emissiveIntensity:.5}));aro.rotation.x=Math.PI/2;scene.add(aro);
    const cv=ren.domElement;cv.setAttribute('role','img');let px=null,py=0,mv=0;cv.onpointerdown=e=>{px=e.clientX;py=e.clientY;mv=0;want=null;cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(px==null)return;yaw+=(e.clientX-px)*.01;pitch=Math.max(.05,Math.min(1.1,pitch+(e.clientY-py)*.005));mv+=Math.abs(e.clientX-px);px=e.clientX;py=e.clientY;idle=performance.now()+6000};cv.onpointerup=cv.onpointercancel=()=>{px=null;idle=performance.now()+6000};
    cv.addEventListener('webglcontextlost',e=>e.preventDefault())}
  /* opt: tipo, color, placas, zones {zona:[códigos]}, xray, sel, tras (motor longitudinal), rpm() */
  async function show(el,o){const key=[o.tipo,o.placas,o.tras].join();try{const mio=++turno,k=CARS[o.tipo]?o.tipo:'sedan';await load();if(!ren)init();const d=await modelo(CARS[k].m||k);if(!el.isConnected||mio!==turno)return false;const old=opt.key;opt={...o,key};
      if(box!==el){box=el;el.textContent='';labels=document.createElement('div');labels.className='zonas';el.append(ren.domElement,labels);io?.disconnect();vis=true;io=new IntersectionObserver(e=>vis=e[0].isIntersecting);io.observe(el)}
      if(!car||old!==key){const mid=scan,cambia=car&&!scan&&!calm();if(scan)scanEnd();if(car){scene.remove(car);car.traverse(m=>{m.geometry?.dispose()})}car=esMoto(k)?buildMoto(k,o.placas,d):build(k,o.placas,d);sombra.scale.set((d.F-d.R)/4.7,esMoto(k)?.5:1,1);scene.add(car);ren.domElement.setAttribute('aria-label','Modelo 3D de tipo '+(CARS[o.tipo]?.t||'sedán'));if(mid){scanStart();Object.assign(scan,{ph:mid.ph,solid:Math.min(mid.solid,scan.solid),fin:mid.fin})}else if(cambia&&!o.con){scanStart();scan.fin=true}}
      if(o.con){scanStart();scan.ph=o.con-1}else if(scan)scan.fin=true;look();if(!raf)raf=requestAnimationFrame(frame);return true}
    catch(e){console.warn('3D',e);el.innerHTML=`<svg class="plano" viewBox="8 14 92 78" aria-hidden="true"><ellipse cx="54" cy="24" rx="17" ry="6" fill="none" stroke="#ffc21a" stroke-width="4"/>${carSvg('auto')}</svg>`;return false}}
  const face=n=>{const v=T&&anchor(n);if(v){want=Math.atan2(v.z*1.6,v.x)+(v.z<0?-.35:.35);idle=performance.now()+9000}};
  const phase=n=>{if(scan)scan.ph=n};
  return{load,show,face,phase,get _(){return{ren,car,setYaw:(a,b)=>{yaw=a;pitch=b??pitch;want=null;idle=1e12}}}}})();
