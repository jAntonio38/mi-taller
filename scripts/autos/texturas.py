"""Prepara las texturas de los autos: python3 -I scripts/autos/texturas.py <carpeta>. Ver convertir.js
<auto>.webp: color; en la pintura queda solo la sombra (gris) para poder pintarla de cualquier color.
<auto>-orm.webp: rojo = dónde hay pintura, verde = rugosidad, azul = metal."""
import sys,os
import numpy as np
from PIL import Image
R=sys.argv[1];T=os.path.join(R,'tum/textures');O=os.path.join(R,'out')
AUTOS={'sedan':('SedanYellow','Sedan','Wheel_A'),'hatchback':('HatchbackYellow','Hatchback','wheel_B'),'suv':('SUVBlack','SUV','wheel_E'),'multivan':('MinivanRed','Minivan','wheel_D'),'pickup':('PickupGreen','Pickup','wheel_E'),'coupe':('CoupeBlue','Coupe','wheel_1'),'offroad':('OffroadGreen','Offroad','wheel_G'),'wagon':('WagonBlue','Wagon','Wheel_A')}
def lee(n,m,t): return np.asarray(Image.open(os.path.join(T,n+'.png')).convert(m).resize((t,t),Image.LANCZOS)).astype(float)
def guarda(a,n,q): Image.fromarray(np.clip(a,0,255).astype('uint8')).save(os.path.join(O,n+'.webp'),quality=q,method=6)
for n,(c,b,w) in AUTOS.items():
    t=1024;a=lee(c,'RGB',t);gl=lee(b+'_Glossiness','L',t);me=lee(b+'_Metallic','L',t)
    vals,cnt=np.unique(np.round(gl[(me<8)&(gl>120)]),return_counts=True);g0=vals[cnt.argmax()]
    p=np.clip(1-(np.abs(gl-g0)-6)/10,0,1)*np.clip(1-(me-6)/10,0,1)
    base=a[p>.9];lum=base.max(axis=1);top=np.percentile(lum,97);rgb=np.median(base[lum>top*.93],axis=0)
    if rgb.max()-rgb.min()>25:   # lo que no tiene el color de la carrocería no es pintura
        s=a.max(axis=2,keepdims=True);d=np.abs(a/np.maximum(s,1)-rgb/rgb.max()).max(axis=2);p*=np.clip(1-(d-.3)/.15,0,1)*np.where(s[...,0]<10,.0,1)
    sh=np.clip(a.max(axis=2)/top,0,1)**.75*255
    m=p[...,None];guarda(a*(1-m)+sh[...,None]*m,n,84)
    guarda(np.dstack([p*255,255-gl,me]),n+'-orm',82)
    r=lee(w+'_Diffuse','RGB',512);guarda(r,n+'-rin',82);guarda(np.dstack([r[...,0]*0,255-lee(w+'_Glossiness','L',512),lee(w+'_Metallic','L',512)]),n+'-rinm',80)
    print(n,'brillo',g0,'pintura %.0f%%'%(p.mean()*100),rgb)
