// El auto en 3D. Los modelos se hacen aquí con medidas por tipo de carrocería: no son copia de ninguna marca.
// Medidas en metros. largo, ancho, piso; tapa = altura del cofre, cintura y cajuela; techo = parabrisas, techo y medallón;
// postes = divisiones de las ventanas; rueda = radio y posición de los ejes. El frente es +x.
const CARS={
  sedan:{t:'Sedán',w:1.74,yb:.27,tapa:[[2.2,.7],[2.02,.79],[1,.9],[-1.4,.97],[-2.02,.97],[-2.2,.84]],techo:[[1.02,.88],[.18,1.4],[-.78,1.43],[-1.62,.96]],postes:[-.2],r:.32,ej:[1.36,-1.32]},
  hatchback:{t:'Hatchback',w:1.7,yb:.27,tapa:[[1.95,.72],[1.78,.82],[.98,.93],[-1.72,1],[-1.95,.88]],techo:[[1.02,.92],[.25,1.45],[-1.25,1.45],[-1.86,1]],postes:[-.28],r:.31,ej:[1.22,-1.25]},
  suv:{t:'SUV',w:1.84,yb:.38,tapa:[[2.25,.88],[2.08,.99],[1.1,1.06],[-2.05,1.1],[-2.25,.98]],techo:[[1.14,1.05],[.45,1.64],[-1.72,1.66],[-2.16,1.1]],postes:[-.12,-1.12],r:.37,ej:[1.38,-1.34]},
  minivan:{t:'Minivan',w:1.86,yb:.28,tapa:[[2.45,.72],[2.28,.83],[1.6,.96],[-2.25,1],[-2.45,.88]],techo:[[1.72,.95],[.72,1.64],[-1.95,1.68],[-2.38,1]],postes:[.05,-1.05],r:.33,ej:[1.55,-1.45]},
  pickup:{t:'Pickup',w:1.9,yb:.44,tapa:[[2.65,.95],[2.48,1.05],[1.35,1.1],[-2.5,1.12],[-2.65,1.04]],techo:[[1.38,1.09],[.78,1.7],[-.42,1.72],[-.68,1.11]],postes:[.12],r:.4,ej:[1.72,-1.6],caja:[-.84,-2.42],tras:1},
  van:{t:'Van',w:1.94,yb:.34,tapa:[[2.6,.84],[2.46,.96],[1.95,1.1],[-2.45,1.12],[-2.6,1]],techo:[[2.08,1.08],[1.45,1.96],[-2.4,2.02],[-2.56,1.12]],postes:[.7],ciego:.62,r:.35,ej:[1.72,-1.6],tras:1},
  deportivo:{t:'Deportivo',w:1.82,yb:.23,tapa:[[2.15,.6],[1.96,.69],[.8,.84],[-1.8,.93],[-2.15,.82]],techo:[[.86,.82],[-.08,1.24],[-.72,1.26],[-1.72,.93]],postes:[-.7],r:.34,ej:[1.34,-1.3],tras:1},
};
const CAR_COLORS={Rojo:'#b3161b',Blanco:'#eef0f0',Negro:'#1b1c20',Gris:'#7d848b',Plata:'#c3c8cc',Azul:'#1c4f9c',Verde:'#24593c',Arena:'#b59f79'};
const ZONES={encendido:'Bujías y bobinas',motor:'Motor',admision:'Entrada de aire',enfriamiento:'Enfriamiento',escape:'Escape y oxígeno',tanque:'Tanque y vapores',transmision:'Transmisión',bateria:'Batería y carga',computadora:'Computadora',cabina:'Tablero y cabina',frenos:'Frenos y ruedas'};

const Car3D=(()=>{
  let T,ren,scene,cam,car,mats,zonesM={},aro,box,labels,opt={},scan=null,holo,ring,cutA,cutB,yaw=.75,pitch=.24,want=null,idle=0,raf=0,last=0,rpm=0,vis=true,io,loading;
  const load=()=>loading||(loading=new Promise((ok,no)=>{if(window.THREE)return ok();const s=document.createElement('script');s.src='static/lib/three-0.160.0.min.js';s.onload=ok;s.onerror=()=>{loading=null;no(Error('3d'))};document.head.append(s)}));
  /* Altura de un perfil en x, con las esquinas suavizadas */
  const raw=(p,x)=>{if(x>=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(x>=p[i][0]){const[a,b]=p[i-1],[c,d]=p[i];return b+(d-b)*(a-x)/(a-c)}return p[p.length-1][1]};
  const smooth=(p,x,r=.12)=>{let s=0,w=0;for(let i=-8;i<=8;i++){const k=Math.exp(-i*i/22);s+=raw(p,x+i*r/8)*k;w+=k}return s/w};
  const range=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
  function shape(k){const c=CARS[k],F=c.tapa[0][0],R=c.tapa[c.tapa.length-1][0],h=c.w/2,mid=(F+R)/2,half=(F-R)/2;
    return{c,F,R,h,top:x=>smooth(c.tapa,x),wide:x=>h*(1-.2*Math.pow(Math.abs((x-mid)/half),5)),
      /* mitad del ancho de la carrocería a cierta altura */
      side(x,y){const t=this.top(x),q=(y-c.yb)/(t-c.yb);let f=1-.05*Math.pow(2*q-1.05,2)-(q>.62?.055*(q-.62)/.38:0);for(const e of c.ej){const d=Math.hypot(x-e,y-c.r)-(c.r+.065);f+=.022*Math.exp(-Math.pow(d/.075,2))}return this.wide(x)*f}}}
  function grid(cols,rows,at,pick){const pos=[],n=cols.length,g=[[],[]];for(const x of cols)for(let j=0;j<rows;j++)pos.push(...at(x,j));
    for(let i=0;i<n-1;i++)for(let j=0;j<rows-1;j++){const a=i*rows+j,b=a+rows,m=pick?pick((cols[i]+cols[i+1])/2,j):0;g[m]?.push(a,b,a+1,b,b+1,a+1)}
    return{pos,g}}
  /* Una malla y su espejo; las normales se calculan juntas para que pintura y vidrio no se vean cortados */
  function add(o,{pos,g},list){for(const s of[1,-1]){const p=new Float32Array(pos);if(s<0)for(let i=2;i<p.length;i+=3)p[i]*=-1;const flip=a=>{if(s>0)return a;const b=a.slice();for(let i=0;i<b.length;i+=3){const t=b[i];b[i]=b[i+1];b[i+1]=t}return b};
      const all=new T.BufferGeometry();all.setAttribute('position',new T.BufferAttribute(p,3));all.setIndex(flip([...g[0],...g[1]]));all.computeVertexNormals();
      g.forEach((ix,k)=>{if(!ix.length)return;const e=new T.BufferGeometry();e.setAttribute('position',all.attributes.position);e.setAttribute('normal',all.attributes.normal);e.setIndex(flip(ix));o.add(new T.Mesh(e,list[k]))})}}
  const mesh=(g,m,x=0,y=0,z=0,o)=>{const e=new T.Mesh(g,m);e.position.set(x,y,z);if(o)o.add(e);return e};
  /* Llanta, rin de 10 rayos y disco de freno */
  function wheel(r,w){const g=new T.Group(),L=(p,m,n=40)=>{const e=new T.Mesh(new T.LatheGeometry(p.map(a=>new T.Vector2(...a)),n),m);g.add(e);return e};
    L([[r*.66,-w/2],[r*.92,-w/2],[r*.985,-w*.4],[r,-w*.25],[r,w*.25],[r*.985,w*.4],[r*.92,w/2],[r*.66,w/2]],mats.tire);L([[r*.64,-w*.42],[r*.67,-w*.5],[r*.69,-w*.5],[r*.66,-w*.4],[r*.58,-w*.1],[r*.58,w*.1],[r*.66,w*.4],[r*.69,w*.5],[r*.67,w*.5],[r*.64,w*.42]],mats.metal);
    mesh(new T.CylinderGeometry(r*.5,r*.5,.03,32),mats.disco,0,0,0,g);mesh(new T.CylinderGeometry(r*.6,r*.6,.02,32),mats.dark,0,-.02,0,g);
    for(const s of[1,-1]){for(let i=0;i<10;i++){const a=i*Math.PI/5+(i%2?.09:-.09),e=new T.Mesh(new T.BoxGeometry(r*.075,.028,r*.54),mats.metal);e.rotation.y=a;e.position.set(Math.sin(a)*r*.38,s*w*.38,Math.cos(a)*r*.38);g.add(e)}mesh(new T.CylinderGeometry(r*.14,r*.16,.05,20),mats.metal,0,s*w*.39,0,g)}
    g.rotation.x=Math.PI/2;return g}
  function plateTex(txt){const c=document.createElement('canvas');c.width=256;c.height=112;const g=c.getContext('2d');g.fillStyle='#fdfdfb';g.fillRect(0,0,256,112);g.strokeStyle='#1d1917';g.lineWidth=8;g.strokeRect(6,6,244,100);g.fillStyle='#1d1917';g.font='700 58px "Barlow Condensed",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,62,220);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
  function build(k,plate){const o=new T.Group(),S=shape(k),{c,F,R,h}=S,Ra=c.r+.065,arch=x=>{let y=c.yb+(x>F-.35?(x-F+.35)*.18:x<R+.35?(R+.35-x)*.22:0);for(const e of c.ej){const d=x-e;if(Math.abs(d)<Ra)y=Math.max(y,c.r+Math.sqrt(Ra*Ra-d*d))}return y};
    /* Carrocería: del borde de abajo al hombro, y del hombro al centro */
    const xs=[...new Set([...range(F,R,120),...c.ej.flatMap(e=>[...range(e+Ra,e-Ra,36),e+Ra+.004,e-Ra-.004])].map(x=>+x.toFixed(4)))].sort((a,b)=>b-a).filter((x,i,l)=>!i||i===l.length-1||l[i-1]-x>.0045||c.ej.some(e=>Math.abs(Math.abs(x-e)-Ra)<.0045)),N=22,Q=6,C=5;
    add(o,grid(xs,N+Q+C,(x,j)=>{const yt=S.top(x),r=Math.min(.09,(yt-c.yb)*.3),y0=arch(x),ys=yt-r;if(j<N){const y=Math.max(Math.min(y0,ys),c.yb+(ys-c.yb)*j/(N-1));return[x,y,S.side(x,y)]}const z=S.side(x,ys);if(j<N+Q){const a=(j-N+1)/Q*Math.PI/2;return[x,ys+r*Math.sin(a),z-r*1.4*(1-Math.cos(a))]}const q=1-(j-N-Q+1)/C,zz=(z-r*1.4)*q;return[x,yt+.035*(1-q*q),zz]},(x,j)=>j>=N+Q&&x<c.techo[0][0]-.16&&x>c.techo[3][0]+.12?-1:0),[mats.paint]);
    /* Frente y parte trasera, abombados al centro y pegados a los costados en la orilla */
    const cap=(e,y,v,off=0)=>{const t=S.top(e),rr=Math.min(.09,(t-c.yb)*.3),y0=arch(e),q=(y-y0)/(t+.035-y0),u=Math.max(0,Math.min(1,(y-(t-rr))/rr)),z=S.side(e,Math.min(y,t-rr))-rr*1.4*(1-Math.sqrt(1-u*u)),sg=e===F?1:-1;return[e+sg*(.1*Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(.02,q)*.96+.04)),.7)*(1-v*v*v*v)+off),y,(z+off)*v]};
    const sheet=(n,m,f,mat,turn)=>{const p=[],ix=[];for(let i=0;i<=n;i++)for(let j=0;j<=m;j++)p.push(...f(i/n,j/m));for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;turn?ix.push(a,a+1,b,b,a+1,b+1):ix.push(a,b,a+1,b,b+1,a+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();const e=new T.Mesh(g,mat);o.add(e);return e};
    for(const e of[F,R])sheet(24,24,(q,v)=>{const w=v*2-1,y0=arch(e),rr=Math.min(.09,(S.top(e)-c.yb)*.3),ys=S.top(e)-rr,k=.72;if(q<k)return cap(e,y0+(ys-y0)*q/k,w);const a=(q-k)/(1-k)*Math.PI/2,b=cap(e,ys+rr*Math.sin(a),w);b[1]+=.035*(1-w*w)*Math.sin(a);if(q===1)b[0]=e;return b},mats.paint,e===R);
    /* Cabina: vidrios y techo */
    const t=c.techo,x0=t[0][0],x1=t[1][0],x2=t[2][0],x3=t[3][0],H=t[1][1]-S.top(x1),pil=c.postes,roof=x=>smooth(t,x,.13),cx=[...new Set([...range(x0,x3,70),...pil.flatMap(p=>[p-.045,p+.045]),x1,x2].map(x=>+x.toFixed(4)))].sort((a,b)=>b-a),A=7,B=4,D=6;
    const cabin=new T.Group();cabin.name='cabin';const gz=(x,y)=>{const b=S.top(x);return S.wide(x)*.93*(1-.23*Math.pow(Math.max(0,(y-b)/H),1.25))};
    add(o,grid(cx,A+B+D,(x,j)=>{const b=S.top(x)-.02,y=Math.max(roof(x),b+.001),r=Math.min(.1,(y-b)*.45),ys=y-r;if(j<A){const v=b+(ys-b)*j/(A-1);return[x,v,gz(x,v)]}const z=gz(x,ys);if(j<A+B){const a=(j-A+1)/B*Math.PI/2;return[x,ys+r*Math.sin(a),z-r*1.1*(1-Math.cos(a))]}const q=1-(j-A-B+1)/D;return[x,y+.025*(1-q*q),(z-r*1.1)*q]},
      (x,j)=>{const slope=x>x1+.03?1:x<x2-.03?2:0;if(j>=A+B-1)return slope===1&&x<x0-.07?1:slope===2&&x>x3+.07?1:0;if(j<1||j>=A-1)return 0;if(roof(x)-S.top(x)<.17||x<x3+.2)return 0;if(c.ciego!=null&&x<c.ciego)return 0;return pil.some(p=>Math.abs(x-p)<.045)?0:1}),[mats.paint,mats.glass]);
    mesh(new T.BoxGeometry((F-R)*.9,.1,c.w*.8),mats.dark,(F+R)/2,c.yb+.03,0,o);
    if(c.caja){const[a,b]=c.caja,y=S.top((a+b)/2)+.042;mesh(new T.BoxGeometry(a-b,.012,c.w*.78),mats.dark,(a+b)/2,y,0,o);for(const s of[1,-1])mesh(new T.BoxGeometry(a-b,.04,.07),mats.paint,(a+b)/2,y,s*c.w*.41,o)}
    /* Ruedas y salpicaderas */
    for(const e of c.ej)for(const s of[1,-1]){const w=wheel(c.r,.21);w.position.set(e,c.r,s*(h-.13));w.userData.rueda=1;o.add(w);const a=mesh(new T.CylinderGeometry(Ra*.96,Ra*.96,.3,28),mats.dark,e,c.r+.06,s*(h-.32),o);a.rotation.x=Math.PI/2}
    /* Líneas de puertas, manijas, espejos */
    const line=p=>{const g=new T.BufferGeometry().setFromPoints(p);o.add(new T.Line(g,mats.line))},door=[x0-.12,...pil.filter(p=>k!=='deportivo'||p<-.5),Math.max(x2-.1,c.ej[1]+Ra+.08)].filter((x,i,a)=>!i||a[i-1]-x>.35);
    for(const s of[1,-1]){for(const x of door)line(range(Math.max(arch(x)+.05,c.yb+.05),S.top(x)-.03,12).map(y=>new T.Vector3(x,y,s*(S.side(x,y)+.004))));line(range(door[0],door[door.length-1],24).map(x=>new T.Vector3(x,c.yb+.07,s*(S.side(x,c.yb+.07)+.004))));
      door.slice(1).forEach(x=>{const y=S.top(x)-.13;mesh(new T.BoxGeometry(.15,.028,.025),mats.metal,x+.14,y,s*(S.side(x,y)+.012),o)});
      const m=mesh(new T.SphereGeometry(.1,16,12),mats.paint,x0-.22,S.top(x0-.2)+.1,s*(S.wide(x0)*.93+.1),o);m.scale.set(.6,.72,1)}
    /* Faros y calaveras: piezas que siguen la forma del auto y dan vuelta a la esquina */
    const yf=S.top(F)-.055,yr=S.top(R)-.05,alta=t[1][1]>1.5&&k!=='pickup';
    const lamp=(e,yT,h,front,side,mat,taper,off=.008)=>{const sg=e===F?1:-1,m=front*S.wide(e),L=m+side;for(const s of[1,-1])sheet(6,24,(q,v)=>{const d=v*L;if(d<m){const y=yT-h*(1-q)*(1-taper*(1-d/m))-.012*(1-d/m);return cap(e,y,s*(1-front*(1-d/m)),off)}const u=(d-m)/side,x=e-sg*(d-m),y=yT-h*(1-q)*(1-taper*1.1*u)+(S.top(x)-S.top(e))*.75*(taper?1:.2);return[x+sg*off*(1-u),y,s*(S.side(x,y)+off)]},mat,sg*s>0)};
    lamp(F,yf,Math.min(.2,(yf-c.yb)*.42),.38,.34,mats.dark,.55);lamp(F,yf-.018,Math.min(.2,(yf-c.yb)*.42)-.036,.345,.3,mats.faro,.55,.02);
    if(alta)lamp(R,yr,.34,.13,.09,mats.stop,0);else lamp(R,yr,.17,.36,.24,mats.stop,.35);
    const band=(e,y0,y1,w,mat,off)=>sheet(4,18,(q,v)=>cap(e,y0+(y1-y0)*q,(v*2-1)*w,off),mat,e===R);
    const gh=Math.min(.17,(yf-c.yb)*.36);band(F,yf-gh-.02,yf-.03,.56,mats.dark,.006);for(let i=1;i<4;i++)band(F,yf-.03-gh*i/4-.004,yf-.03-gh*i/4+.004,.54,mats.metal,.012);band(F,yf-.034,yf-.02,.57,mats.metal,.012);
    band(F,c.yb+.07,c.yb+.17,.62,mats.dark,.006);band(R,c.yb+.05,c.yb+.13,.7,mats.dark,.006);for(const s of[1,-1]){const n=mesh(new T.CylinderGeometry(.045,.045,.03,18),mats.faro,0,0,0,o),a=cap(F,c.yb+.12,s*.74,.012);n.position.set(...a);n.rotation.z=Math.PI/2}
    const plas=k==='suv'||k==='pickup'||k==='van';
    /* Orillas de salpicaderas y estribos */
    for(const e of c.ej)for(const s of[1,-1])sheet(26,3,(q,v)=>{const a=-.12+q*(Math.PI+.24),rr=Ra-.012+v*(plas?.075:.028),x=e+Math.cos(a)*rr,y=c.r+Math.sin(a)*rr;return[x,Math.max(y,c.yb-.01),s*(S.side(x,Math.max(y,c.yb))+.009-(v<.1?.04:0))]},plas?mats.plas:mats.paint,s>0);
    for(const s of[1,-1])sheet(24,2,(q,v)=>{const x=c.ej[0]-Ra-.02+(c.ej[1]+Ra+.02-(c.ej[0]-Ra-.02))*q,y=c.yb-.015+v*(plas?.12:.05);return[x,y,s*(S.side(x,Math.max(y,c.yb))+.01)]},plas?mats.plas:mats.dark,s<0);
    /* Barras del techo y antena */
    if(k==='suv'||k==='minivan')for(const s of[1,-1]){const cv=new T.CatmullRomCurve3(range(x1-.25,x2+.15,8).map((x,i)=>new T.Vector3(x,roof(x)+(i===0||i===8?0:.05),s*gz(x,roof(x)-.05)*.9)));mesh(new T.TubeGeometry(cv,30,.014,8),mats.metal,0,0,0,o)}
    {const a=mesh(new T.CylinderGeometry(.004,.008,.2,6),mats.dark,x2+.12,roof(x2+.12)+.1,0,o);a.rotation.z=.6}
    /* Asientos, tablero y volante, que se ven por los vidrios */
    const sy=S.top(x1)-.42,seats=c.ciego!=null?1:k==='pickup'?2:k==='minivan'?3:k==='deportivo'?1:2;for(let i=0;i<seats;i++)for(const s of[1,-1]){const x=x1-.42-i*.86;if(x<x3+.55&&i)continue;const a=mesh(new T.BoxGeometry(.46,.14,.46),mats.seat,x,sy,s*.36,cabin),b=mesh(new T.BoxGeometry(.13,.56,.44),mats.seat,x-.27,sy+.3,s*.36,cabin);b.rotation.z=.2;mesh(new T.BoxGeometry(.09,.15,.24),mats.seat,x-.36,sy+.66,s*.36,cabin)}
    mesh(new T.BoxGeometry(.3,.14,c.w*.74),mats.dark,x0-.38,S.top(x0-.3)-.03,0,cabin);{const v=mesh(new T.TorusGeometry(.17,.018,8,28),mats.dark,x1-.02,S.top(x1)-.02,-.36,cabin);v.rotation.y=Math.PI/2;v.rotation.x=.35}o.add(cabin);
    const pm=new T.MeshStandardMaterial({map:plateTex(plate||'MI TALLER'),roughness:.6});for(const[e,y]of[[F,c.yb+.13],[R,alta?yr-.36:yr-.15]]){const a=cap(e,y,0,.018),p=mesh(new T.PlaneGeometry(.34,.15),pm,a[0],y,0,o);p.rotation.y=e===F?Math.PI/2:-Math.PI/2}
    /* Por dentro: ubicación aproximada de cada sistema */
    zonesM={};const Z=(n,g,x,y,z,rot)=>{const m=new T.MeshStandardMaterial({color:'#aab0b6',metalness:.5,roughness:.45});const e=mesh(g,m,x,y,z,inner);if(rot)e.rotation.set(...rot);(zonesM[n]||=[]).push(e);return e},inner=new T.Group(),fx=c.ej[0],rx=c.ej[1],y=c.yb,B3=(a,b,d)=>new T.BoxGeometry(a,b,d),Y=(r,l)=>new T.CylinderGeometry(r,r,l,18),lon=opt.tras??c.tras;
    if(lon){Z('motor',B3(.62,.34,.42),fx-.02,y+.32,0);for(let i=0;i<3;i++)for(const s of[1,-1])Z('encendido',Y(.045,.12),fx+.18-i*.18,y+.54,s*.12);Z('transmision',B3(.55,.24,.28),fx-.62,y+.2,0);Z('transmision',Y(.045,fx-rx-.9),(fx+rx)/2-.42,y+.12,0,[0,0,Math.PI/2]);Z('transmision',new T.SphereGeometry(.15,18,12),rx,y+.12,0)}
    else{Z('motor',B3(.42,.36,.6),fx+.08,y+.32,-.14);for(let i=0;i<4;i++)Z('encendido',Y(.045,.12),fx+.08,y+.55,-.36+i*.15);Z('transmision',B3(.4,.3,.38),fx+.04,y+.24,.4)}
    Z('admision',new T.TorusGeometry(.16,.05,12,24,Math.PI),fx-.22,y+.5,.02,[0,Math.PI/2,0]);Z('admision',B3(.24,.14,.24),fx+.3,y+.46,.48);
    Z('enfriamiento',B3(.06,.34,c.w*.6),F-.24,y+.3,0);Z('escape',Y(.035,fx-R-.45),(fx+R)/2-.1,y+.02,-.22,[0,0,Math.PI/2]);const cat=Z('escape',new T.SphereGeometry(.13,20,14),fx-.8,y+.03,-.22);cat.scale.set(1.7,.75,1);Z('escape',B3(.42,.15,.3),R+.42,y+.06,-.3);
    Z('tanque',B3(.52,.2,c.w*.52),rx+.55,y+.13,.05);Z('tanque',B3(.16,.14,.16),rx+.12,y+.2,.45);Z('bateria',B3(.24,.2,.18),fx+.2,y+.46,-.62);Z('computadora',B3(.2,.05,.22),fx-.4,y+.52,.5);Z('cabina',B3(.12,.16,c.w*.66),x0-.32,S.top(x0)-.06,0);
    for(const e of c.ej)for(const s of[1,-1])Z('frenos',Y(c.r*.52,.04),e,c.r,s*(h-.29),[Math.PI/2,0,0]);inner.name='inner';o.add(inner);o.userData={S,F,R,alto:t[2][1],largo:F-R};return o}
  /* Aristas doradas del auto, para el holograma */
  function hologram(){holo=new T.Group();const done=new Set();car.updateMatrixWorld(true);car.traverse(m=>{if(!m.isMesh||m.parent.name==='inner'||m.parent.name==='cabin'||done.has(m)||m.material===mats.dark)return;done.add(m);const l=new T.LineSegments(new T.EdgesGeometry(m.geometry,m.material===mats.paint?14:26),mats.holo);l.applyMatrix4(m.matrixWorld);holo.add(l)});scene.add(holo)}
  const cutMats=()=>['paint','glass','tire','dark','metal','faro','stop','seat','plas','disco','line'].map(k=>mats[k]);
  function scanStart(){if(scan&&!scan.fin)return;scan={x:0,ph:0,dir:-1,solid:car.userData.F+.35};hologram();for(const m of cutMats()){m.clippingPlanes=[cutA];m.needsUpdate=true}ring.visible=true}
  function scanEnd(){scan=null;ring.visible=false;if(holo){holo.traverse(l=>l.geometry?.dispose());scene.remove(holo);holo=null}for(const m of cutMats()){m.clippingPlanes=null;m.needsUpdate=true}}
  function scanStep(dt){const{F,R}=car.userData,a=F+.35,b=R-.35,z=scan;
    if(z.fin||z.ph>=3){z.solid-=dt*7;z.x=z.solid;if(z.solid<=b){scanEnd();return}}
    else if(z.ph===2){z.solid+=((a+(b-a)*.62)-z.solid)*Math.min(1,dt*.9);z.x=z.solid+Math.sin(performance.now()/160)*.03}
    else{z.x+=z.dir*dt*(z.ph?4.6:3);if(z.x<b)z.dir=1;if(z.x>a)z.dir=-1;z.x=Math.max(b-.05,Math.min(a+.05,z.x))}
    cutA.constant=-z.solid;cutB.constant=z.solid;ring.position.x=z.x;mats.holo.opacity=.55+.25*Math.sin(performance.now()/300)}
  const anchor=n=>{const v=new T.Vector3(),m=zonesM[n];if(!m)return null;m[0].getWorldPosition(v);return v};
  function look(){if(!car)return;const hot=Object.keys(opt.zones||{}),x=!!opt.xray;mats.paint.color.set(opt.color||CAR_COLORS.Rojo);mats.paint.transparent=x;mats.paint.opacity=x?.2:1;mats.paint.clearcoat=x?0:1;mats.glass.opacity=x?.12:.62;mats.paint.depthWrite=!x;car.getObjectByName('cabin').visible=!x;mats.paint.needsUpdate=mats.glass.needsUpdate=true;car.getObjectByName('inner').visible=x;
    for(const n in zonesM)for(const e of zonesM[n]){const on=hot.includes(n);e.material.color.set(on?'#ff3b30':'#aab0b6');e.material.emissive.set(on?'#ff2a1f':'#000000')}
    labels.innerHTML=x?hot.map(n=>`<button type="button" data-a="zona" data-v="${n}" class="${opt.sel===n?'sel':''}">${ZONES[n]}</button>`).join(''):''}
  function place(){const w=box.clientWidth,H=box.clientHeight,used=[];for(const b of labels.children){const v=anchor(b.dataset.v);if(!v)continue;v.y+=.25;v.project(cam);let x=(v.x+1)/2*w,y=(1-v.y)/2*H-30;const bw=b.offsetWidth/2+4;x=Math.max(bw,Math.min(w-bw,x));y=Math.max(4,y);for(let i=0;i<8;i++){const hit=used.find(u=>Math.abs(u[1]-y)<38&&Math.abs(u[0]-x)<u[2]+bw);if(!hit)break;y=hit[1]>38?hit[1]-38:hit[1]+38}used.push([x,y,bw]);b.style.visibility='visible';b.style.transform=`translate(${(x-bw+4).toFixed(1)}px,${y.toFixed(1)}px)`}}
  /* Si el teléfono no alcanza a dibujar a buen ritmo, baja la definición (hasta 1) en lugar de trabarse */
  let cuenta=0,suma=0;function medir(dt){suma+=dt;if(++cuenta<45)return;const m=suma/cuenta,p=ren.getPixelRatio();cuenta=suma=0;if(m>.055&&p>1){ren.setPixelRatio(Math.max(1,p*.75));box.dataset.w=''}}
  function frame(now){if(!box?.isConnected||!ren){raf=0;return}raf=requestAnimationFrame(frame);if(!vis||box.offsetParent===null||now-last<30)return;const dt=Math.min(.1,(now-last)/1000);last=now;medir(dt);
    if(want!=null){const d=Math.atan2(Math.sin(want-yaw),Math.cos(want-yaw));yaw+=d*Math.min(1,dt*5);if(Math.abs(d)<.01)want=null}else if(now>idle&&!calm()&&!opt.sel)yaw+=dt*(scan?.45:labels.children.length?.08:.25);
    if(scan)scanStep(dt);
    const u=car.userData,asp=box.clientWidth/box.clientHeight,k=Math.tan(Math.PI*16/180),dist=Math.max(u.largo*.5/(k*asp),(u.alto+.75)*.56/k)+1.15,cy=u.alto*.5;cam.position.set(Math.cos(yaw)*Math.cos(pitch)*dist,cy+Math.sin(pitch)*dist,Math.sin(yaw)*Math.cos(pitch)*dist);cam.lookAt(0,cy+.17,0);
    rpm+=((opt.rpm?.()||0)-rpm)*Math.min(1,dt*6);const e=scan?1.4+.8*Math.sin(now/150):.35+Math.min(1,rpm/5000)*1.8;aro.material.emissiveIntensity=e;aro.rotation.z+=dt*(.4+rpm/900);aro.position.y=u.alto+.3+(calm()?0:Math.sin(now/900)*.025);
    const pulse=calm()?.7:.45+.45*Math.sin(now/260);for(const n in zonesM)if(opt.zones?.[n])for(const m of zonesM[n])m.material.emissiveIntensity=opt.sel&&opt.sel!==n?.15:pulse;
    const W=box.clientWidth,H=box.clientHeight,s=ren.getSize(new T.Vector2());if(s.x!==W||s.y!==H){ren.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()}ren.render(scene,cam);place()}
  function init(){T=window.THREE;ren=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});ren.setPixelRatio(Math.min(2.5,devicePixelRatio||1));ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.15;scene=new T.Scene();cam=new T.PerspectiveCamera(32,1,.1,60);
    /* Luces de estudio para los reflejos */
    const st=new T.Scene();st.background=new T.Color('#30191b');const L=(x,y,z,a,b,i)=>{const m=new T.Mesh(new T.PlaneGeometry(a,b),new T.MeshBasicMaterial({color:new T.Color(1,1,1).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);st.add(m)};L(0,8,0,12,5,3.2);L(8,3,6,4,5,2.5);L(-8,3,-6,4,5,2.5);L(0,2,-9,12,2,1.6);L(0,2,9,12,2,1.6);
    const pg=new T.PMREMGenerator(ren);scene.environment=pg.fromScene(st,.03).texture;pg.dispose();const sun=new T.DirectionalLight('#fff',1.1);sun.position.set(4,7,5);scene.add(sun,new T.HemisphereLight('#fff','#40181a',.5));
    const M=(color,roughness,metalness,x={})=>new T.MeshStandardMaterial({color,roughness,metalness,...x});mats={paint:new T.MeshPhysicalMaterial({color:'#b3161b',roughness:.42,metalness:.3,clearcoat:1,clearcoatRoughness:.06,side:T.DoubleSide}),glass:new T.MeshPhysicalMaterial({color:'#1b262d',roughness:.04,metalness:.1,transparent:true,opacity:.62,side:T.DoubleSide,depthWrite:false}),seat:M('#4a4340',.85,0),plas:M('#232426',.75,.05,{side:T.DoubleSide}),disco:M('#8c9196',.35,.8),tire:M('#17171a',.9,0,{side:T.DoubleSide}),dark:M('#0c0c0e',.6,.1,{side:T.DoubleSide}),metal:M('#d5d9dc',.22,.85,{side:T.DoubleSide}),faro:M('#f4f7fa',.08,.2,{emissive:'#fff6da',emissiveIntensity:.45,side:T.DoubleSide}),stop:M('#c3161a',.25,.1,{emissive:'#ff1a10',emissiveIntensity:.35,side:T.DoubleSide}),line:new T.LineBasicMaterial({color:'#000',transparent:true,opacity:.45})};
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),gr=g.createRadialGradient(64,64,8,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.75)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);const sh=new T.Mesh(new T.PlaneGeometry(6.6,3.2),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.012;scene.add(sh);const c2=document.createElement('canvas');c2.width=c2.height=256;const g2=c2.getContext('2d'),r2=g2.createRadialGradient(128,128,20,128,128,128);r2.addColorStop(0,'rgba(190,60,56,.55)');r2.addColorStop(.6,'rgba(110,24,28,.35)');r2.addColorStop(1,'rgba(70,14,18,.12)');g2.fillStyle=r2;g2.fillRect(0,0,256,256);const pl=new T.Mesh(new T.CircleGeometry(3.3,72),new T.MeshBasicMaterial({map:new T.CanvasTexture(c2),transparent:true,depthWrite:false}));pl.rotation.x=-Math.PI/2;pl.position.y=-.004;scene.add(pl);const rg=new T.Mesh(new T.RingGeometry(3.24,3.3,96),new T.MeshBasicMaterial({color:'#ff6a5e',transparent:true,opacity:.55}));rg.rotation.x=-Math.PI/2;scene.add(rg);
    ren.localClippingEnabled=true;cutA=new T.Plane(new T.Vector3(1,0,0),0);cutB=new T.Plane(new T.Vector3(-1,0,0),0);mats.holo=new T.LineBasicMaterial({color:'#ffb13d',transparent:true,opacity:.7,clippingPlanes:[cutB],depthWrite:false});
    /* La luz que recorre el auto */
    const c3=document.createElement('canvas');c3.width=c3.height=128;const g3=c3.getContext('2d');g3.shadowColor='#ff9a3c';g3.shadowBlur=16;g3.strokeStyle='#ffe2a0';g3.lineWidth=3;g3.fillStyle='rgba(255,150,60,.10)';g3.beginPath();g3.roundRect?g3.roundRect(14,14,100,100,18):g3.rect(14,14,100,100);g3.fill();g3.stroke();g3.stroke();ring=new T.Mesh(new T.PlaneGeometry(3.1,2.75),new T.MeshBasicMaterial({map:new T.CanvasTexture(c3),transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));ring.rotation.y=Math.PI/2;ring.position.y=1.02;ring.visible=false;scene.add(ring);
    aro=new T.Mesh(new T.TorusGeometry(.42,.035,14,60),M('#ffc21a',.3,.4,{emissive:'#ffb000',emissiveIntensity:.5}));aro.rotation.x=Math.PI/2;scene.add(aro);
    const cv=ren.domElement;cv.setAttribute('role','img');let px=null,py=0,mv=0;cv.onpointerdown=e=>{px=e.clientX;py=e.clientY;mv=0;want=null;cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(px==null)return;yaw+=(e.clientX-px)*.01;pitch=Math.max(.05,Math.min(1.1,pitch+(e.clientY-py)*.005));mv+=Math.abs(e.clientX-px);px=e.clientX;py=e.clientY;idle=performance.now()+6000};cv.onpointerup=cv.onpointercancel=()=>{px=null;idle=performance.now()+6000};
    cv.addEventListener('webglcontextlost',e=>e.preventDefault())}
  /* opt: tipo, color, placas, zones {zona:[códigos]}, xray, sel, tras (motor longitudinal), rpm() */
  async function show(el,o){const key=[o.tipo,o.placas,o.tras].join();try{await load();if(!el.isConnected)return false;const old=opt.key;opt={...o,key};if(!ren)init();
      if(box!==el){box=el;el.textContent='';labels=document.createElement('div');labels.className='zonas';el.append(ren.domElement,labels);io?.disconnect();vis=true;io=new IntersectionObserver(e=>vis=e[0].isIntersecting);io.observe(el)}
      if(!car||old!==key){const mid=scan,cambia=car&&!scan&&!calm();if(scan)scanEnd();if(car){scene.remove(car);car.traverse(m=>{m.geometry?.dispose()})}car=build(CARS[o.tipo]?o.tipo:'sedan',o.placas);scene.add(car);ren.domElement.setAttribute('aria-label','Modelo 3D de tipo '+(CARS[o.tipo]?.t||'sedán'));if(mid){scanStart();Object.assign(scan,{ph:mid.ph,solid:Math.min(mid.solid,scan.solid),fin:mid.fin})}else if(cambia&&!o.con){scanStart();scan.fin=true}}
      if(o.con){scanStart();scan.ph=o.con-1}else if(scan)scan.fin=true;look();if(!raf)raf=requestAnimationFrame(frame);return true}
    catch(e){console.warn('3D',e);el.innerHTML=`<svg class="plano" viewBox="8 14 92 78" aria-hidden="true"><ellipse cx="54" cy="24" rx="17" ry="6" fill="none" stroke="#ffc21a" stroke-width="4"/>${carSvg('auto')}</svg>`;return false}}
  const face=n=>{const v=T&&anchor(n);if(v){want=Math.atan2(v.z*1.6,v.x)+(v.z<0?-.35:.35);idle=performance.now()+9000}};
  const phase=n=>{if(scan)scan.ph=n};
  return{load,show,face,phase,get _(){return{ren,car,setYaw:(a,b)=>{yaw=a;pitch=b??pitch;want=null;idle=1e12}}}}})();
