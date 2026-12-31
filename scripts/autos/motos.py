"""Texturas de las motos: python3 -I scripts/autos/motos.py <carpeta con glb/ y out/>. Después: node scripts/autos/motos.js <carpeta>
La pintura se reconoce por su color de fábrica (tono), o en las motos grises por su lugar en la moto (cajas, en coordenadas del GLB)."""
import struct,json,io,sys,os
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
R=sys.argv[1];N=1024
MOTOS={ # archivo: tono de la pintura, o cajas [x,y,z mínimos y máximos] y rango de brillo
 'red-commuter-motorcycle':dict(n='trabajo',tono=0),'blue-street-motorbike':dict(n='deportiva',tono=225),'blue-motocross-bike':dict(n='cross',tono=212),
 'modern-commuter-scooter':dict(n='motoneta',cajas=[[-1,-.42,-1,1,1,1]],v=(58,206),metal=95,liso=1),
 'naked-street-motorcycle':dict(n='naked',cajas=[[-.2,.18,-.3,.2,.6,.42]],v=(38,140)),
 'adventure-touring-motorcycle':dict(n='aventura',cajas=[[-.32,-.12,-.12,.32,.42,.95]],v=(45,150)),
 'black-cruiser-motorcycle':dict(n='custom',cajas=[[-.2,.1,-.15,.2,.45,.42],[-.16,-.25,.45,.16,.12,.98],[-.18,-.05,-.98,.18,.3,-.45]],v=(20,110))}
def leer(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];c={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']];t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]
        return np.frombuffer(B,t,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
    def img(i):
        v=j['bufferViews'][j['images'][j['textures'][i]['source']]['bufferView']];o=v.get('byteOffset',0);return Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGB').resize((N,N),Image.LANCZOS)
    p=j['meshes'][0]['primitives'][0];m=j['materials'][0]['pbrMetallicRoughness'];return acc(p['attributes']['POSITION']),acc(p['attributes']['TEXCOORD_0']),acc(p['indices']).reshape(-1,3),np.asarray(img(m['baseColorTexture']['index'])).astype(float),np.asarray(img(m['metallicRoughnessTexture']['index'])).astype(float)
def guarda(a,n,q): Image.fromarray(np.clip(a,0,255).astype('uint8')).save(os.path.join(R,'out',n+'.webp'),quality=q,method=6)
for f,c in MOTOS.items():
    P,U,I,a,mr=leer(os.path.join(R,'glb',f+'.glb'));mx=a.max(2);mn=a.min(2);d=np.maximum(mx-mn,1e-6)
    if 'tono' in c:
        r,g,b=a[...,0],a[...,1],a[...,2];h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60
        dh=np.abs((h-c['tono']+180)%360-180);p=np.clip(1-(dh-16)/10,0,1)*np.clip((d/np.maximum(mx,1)-.38)/.15,0,1)*np.clip((mx-45)/20,0,1)
    else:
        im=Image.new('L',(N,N));dr=ImageDraw.Draw(im);C=P[I].mean(1)
        for q in c['cajas']:
            for t in I[(C>=q[:3]).all(1)&(C<=q[3:]).all(1)]: dr.polygon([tuple(x) for x in U[t]*N],fill=255)
        s=(mx-mn)/np.maximum(mx,1);lo,hi=c['v'];p=np.asarray(im)/255.*np.clip((mx-lo)/10+.5,0,1)*np.clip((hi-mx)/12+.5,0,1)*(s<.3)
        if 'metal' in c: p*=np.clip((mr[...,2]-c['metal'])/20,0,1)
    p=np.asarray(Image.fromarray((p*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MedianFilter(5))).astype(float)/255
    if 'liso' in c: p=np.asarray(Image.fromarray((p*255).astype('uint8')).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9))).astype(float)/255
    v=mx if 'tono' in c else a.mean(2);top=np.percentile(v[p>.9],85);sh=np.clip(v/top,.15,1)**(.25 if 'liso' in c else .8 if 'tono' in c else .6)*255;m=p[...,None]
    guarda(a*(1-m)+sh[...,None]*m,c['n'],82);guarda(np.dstack([p*255,mr[...,1],mr[...,2]*.95]),c['n']+'-orm',78);print(c['n'],'pintura %.0f%%'%(p.mean()*100))
