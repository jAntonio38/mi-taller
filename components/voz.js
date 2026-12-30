// La voz que avisa lo que va pasando. Son frases grabadas una vez con ElevenLabs (static/voz): no gasta créditos ni internet.
const VOCES={leticia:'Leticia',juan:'Juan',no:'Sin voz'};
const Voz=(()=>{let quien='leticia',cola=[],a=null,last={};
  const PASO=['buscando','conectando','leyendo','borrando','comprobando','escaner','computadora','pensando'];   // avisos de «voy en esto»: sobran si ya hay resultado
  try{const v=Dev.getPref('voz');if(VOCES[v])quien=v}catch{}
  const next=()=>{const k=cola.shift();if(!k){a=null;return}a=new Audio(`static/voz/${quien}/${k}.mp3`);const me=a,go=()=>{if(a===me)next()};a.onended=a.onerror=go;a.play().catch(go)};
  return{get quien(){return quien},
    di(k){if(quien==='no')return;cola=cola.filter(x=>!PASO.includes(x));cola.push(k);if(cola.length>6)cola.shift();if(!a)next()},
    /* Para avisos que se repetirían: como mucho uno cada 3 minutos */
    aviso(k){const t=Date.now();if(t-(last[k]||0)<180000)return;last[k]=t;this.di(k)},
    calla(){cola=[];a?.pause();a=null},
    pon(v){this.calla();quien=v;Dev.setPref('voz',v);if(v!=='no')this.di('hola')}}})();
