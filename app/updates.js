// Busca si hay una versión nueva en GitHub (el repositorio es público, no hace falta iniciar sesión).
// Al abrir la app se mira como mucho cada 6 horas.
const APK_URL=`https://github.com/${REPO}/releases/latest/download/MiTaller.apk`;
const UPD={get:k=>{try{return JSON.parse(localStorage.getItem('mitaller-'+k)||'{}')}catch{return {}}},set:(k,v)=>{try{localStorage.setItem('mitaller-'+k,JSON.stringify(v))}catch{}}};
const mine=()=>Number(APP_VERSION)||0;
async function checkForUpdate(){
  if(!REPO||!mine())return{status:'error'};
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
  try{
    const res=await fetch(`https://api.github.com/repos/${REPO}/releases/latest`,{headers:{Accept:'application/vnd.github+json'},signal:ctl.signal,cache:'no-store'});
    if(!res.ok)return{status:'error'};
    // "Mi taller (versión 24)" → 24
    const m=String((await res.json()).name||'').match(/versi[oó]n\s*(\d+)/i);if(!m)return{status:'error'};
    const latest=Number(m[1]);UPD.set('actualizacion',{at:Date.now(),latest});
    return{status:latest>mine()?'new':'current',latest};
  }catch{return{status:'error'}}finally{clearTimeout(timer)}
}
function autoCheckForUpdate(onNew){
  if(!mine())return;const last=UPD.get('actualizacion');
  if(last.at&&Date.now()-last.at<6*36e5){if(last.latest>mine())onNew(last.latest);return}
  setTimeout(async()=>{const r=await checkForUpdate();if(r.status==='new')onNew(r.latest)},3500);
}
// "Ahora no": el aviso se esconde un día para esa versión.
const snoozed=v=>{const s=UPD.get('luego');return s.v===v&&Date.now()-s.at<864e5};
const snooze=v=>UPD.set('luego',{v,at:Date.now()});
