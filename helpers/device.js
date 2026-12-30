// Lo que la app le pide al teléfono. En Android lo da Main.java; en el navegador, este reemplazo para desarrollar.
const NAT=!!window.Android;
const Dev=NAT?window.Android:{
  load:n=>localStorage.getItem('mitaller-'+n)||(n==='taller'&&localStorage.getItem('mitaller-datos'))||'',
  save:(n,s)=>{try{localStorage.setItem('mitaller-'+n,s);return true}catch{return false}},
  iaHas:()=>!!localStorage.getItem('mitaller-ia'),iaKey:k=>{k?localStorage.setItem('mitaller-ia',k):localStorage.removeItem('mitaller-ia')},
  ia(id,body){const c=(this.iaC||={})[id]=new AbortController(),e=x=>window.elm('ia',{id,...x});fetch('https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse',{method:'POST',signal:c.signal,headers:{'content-type':'application/json','x-goog-api-key':localStorage.getItem('mitaller-ia')||'','api-revision':'2026-05-20'},body}).then(async r=>{if(!r.ok)return e({status:r.status,body:await r.text()});const d=r.body.pipeThrough(new TextDecoderStream()).getReader();let b='';for(;;){const{value,done}=await d.read();if(done)break;b+=value;const l=b.split('\n');b=l.pop();for(const x of l)if(x.startsWith('data:'))e({data:x.slice(5).trim()})}e({status:200,body:b})}).catch(x=>{if(x.name!=='AbortError')e({status:0,body:''})})},
  iaStop(id){this.iaC?.[id]?.abort()},
  getPref:()=>'',setPref(){},close(){},awake(){},bar(){},vin(v){fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+v+'?format=json').then(r=>r.text()).then(t=>window.elm('vin',{q:v,t}),()=>window.elm('vin',{q:v,t:''}))},updState(){},updDownload(){Dev.open(APK_URL)},updCancel(){},updInstall(){},
  copy:s=>navigator.clipboard.writeText(s),
  open:u=>{window.open(u,'_blank','noopener')},
  backup(s){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'application/json'}));a.download='mi-taller-copia.json';a.click()},
  restore(){const i=document.createElement('input');i.type='file';i.onchange=async()=>window.elm('restore',await i.files[0].text());i.click()},
};
