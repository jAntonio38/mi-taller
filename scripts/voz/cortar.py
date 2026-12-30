# Corta una grabación de ElevenLabs en un archivo por frase, por los silencios largos.
# Uso: python3 scripts/voz/cortar.py <voz> <desde> <cuántas> <archivo.mp3>   (las frases, en frases.json, separadas con <break time="1.5s" />)
import json,re,subprocess,sys,os
voz,desde,n,mp3=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
F=json.load(open(os.path.join(os.path.dirname(__file__),'frases.json')))
log=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',mp3,'-af','silencedetect=noise=-40dB:d=1.42','-f','null','-'],capture_output=True,text=True).stderr
h,m,s=re.search(r'Duration: (\d+):(\d+):([\d.]+)',log).groups();dur=int(h)*3600+int(m)*60+float(s)
S=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',log)];E=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',log)]
seg=[];a=0
for x,y in zip(S,E):
    if x-a>.2:seg.append((a,x))
    a=y
if dur-a>.2:seg.append((a,dur))
L=F[desde:desde+n]
while len(seg)>len(L):   # una pausa larga dentro de una frase: se une donde el silencio es más corto
    i=min(range(len(seg)-1),key=lambda i:seg[i+1][0]-seg[i][1]);seg[i:i+2]=[(seg[i][0],seg[i+1][1])]
assert len(seg)==len(L),(len(seg),len(L))
out=f'static/voz/{voz}';os.makedirs(out,exist_ok=True)
for (a,b),f in zip(seg,L):
    a=max(0,a-.05);t=min(dur,b+.12)-a
    subprocess.run(['ffmpeg','-y','-v','error','-ss',f'{a:.3f}','-t',f'{t:.3f}','-i',mp3,'-af',f'afade=t=in:d=0.02,afade=t=out:st={t-.08:.3f}:d=0.08,loudnorm=I=-15:TP=-1.5:LRA=7','-ac','1','-ar','32000','-b:a','64k',f"{out}/{f['key']}.mp3"],check=True)
    print(f"{b-a:.2f}s  {f['say']}")
