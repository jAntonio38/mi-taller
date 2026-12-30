// Lo que la app le pide al teléfono. En Android lo da Main.java; en el navegador, este reemplazo para desarrollar.
const NAT=!!window.Android;
const Dev=NAT?window.Android:{
  load:()=>localStorage.getItem('mitaller-datos')||'',
  save:s=>{try{localStorage.setItem('mitaller-datos',s);return true}catch{return false}},
  getPref:()=>'',setPref(){},close(){},awake(){},bar(){},vin(v){fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+v+'?format=json').then(r=>r.text()).then(t=>window.elm('vin',{q:v,t}),()=>window.elm('vin',{q:v,t:''}))},updState(){},updDownload(){Dev.open(APK_URL)},updCancel(){},updInstall(){},
  copy:s=>navigator.clipboard.writeText(s),
  open:u=>{window.open(u,'_blank','noopener')},
  backup(s){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'application/json'}));a.download='mi-taller-copia.json';a.click()},
  restore(){const i=document.createElement('input');i.type='file';i.onchange=async()=>window.elm('restore',await i.files[0].text());i.click()},
};
