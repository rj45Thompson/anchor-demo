# 3. py -3 deep_whale.py : a whale from above as a dark silhouette, a little violet light on its back -> whale.webp (copy to art/deep-whale.webp)
import numpy as np
from PIL import Image
from scipy import ndimage as ni
from scipy.interpolate import PchipInterpolator as P
W,Hh=1320,640;y,x=np.mgrid[0:Hh,0:W].astype(float);u=(x-40)/1240;cy=Hh/2+14*np.sin(u*2.6+.4)-6;v=y-cy
w=P([0,.05,.12,.2,.3,.45,.6,.75,.87,.93,.975,1.],[5,9,19,36,60,92,110,114,102,84,55,3])(np.clip(u,0,1))
b=np.where((u>=0)&(u<=1),np.clip(1-(v/w)**2,0,None),0);H=np.sqrt(b)*w*.8
def poly(pts):
    from PIL import ImageDraw
    i=Image.new('L',(W*2,Hh*2));ImageDraw.Draw(i).polygon([(a*2,c*2) for a,c in pts],fill=255);return np.asarray(i.resize((W,Hh),Image.LANCZOS))/255.
def bez(p,n=24):
    t=np.linspace(0,1,n)[:,None];p=np.array(p,float);return list(map(tuple,(1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]))
m=b>0;thin=np.zeros_like(H)
for s in(-1,1):
    c=Hh/2
    f=poly(bez([(985,c+s*92),(950,c+s*175),(800,c+s*265),(600,c+s*292)])+bez([(600,c+s*292),(690,c+s*225),(780,c+s*170),(850,c+s*92)]))
    d=ni.distance_transform_edt(f>.5);thin=np.maximum(thin,np.sqrt(d)*4.2)
    k=poly(bez([(98,c),(80,c+s*40),(50,c+s*150),(2,c+s*200)])+bez([(2,c+s*200),(-4,c+s*110),(16,c+s*40),(64,c)]))
    d=ni.distance_transform_edt(k>.5);thin=np.maximum(thin,np.sqrt(d)*3.4)
H=np.maximum(H,thin);al=ni.gaussian_filter((H>0)*1.,1.6);Hs=ni.gaussian_filter(H,2.2)+6*np.exp(-(v/11)**2)*np.exp(-((u-.30)/.13)**2)
gy,gx=np.gradient(Hs);n=1/np.sqrt(1+gx**2+gy**2);l=np.clip((gx*-.25+gy*-.42+.87)*n,0,1)
r=np.random.RandomState(3);nz=sum(ni.gaussian_filter(r.rand(Hh,W)-.5,s)*s*a for s,a in((2,.5),(7,.8),(22,1.1)))
from deep_comp import fb
def caustic(h,w,cell,s):
    from scipy.spatial import cKDTree
    R=np.random.RandomState(s);y,x=np.mgrid[0:h,0:w].astype('f4');x=x+cell*.9*(fb(h,w,9,s+1)*2-1);y=y+cell*.9*(fb(h,w,9,s+3)*2-1)
    p=np.stack([R.rand(int(h*w/cell**2*1.3)+9)*(h+4*cell)-2*cell,R.rand(int(h*w/cell**2*1.3)+9)*(w+4*cell)-2*cell],-1);d=cKDTree(p).query(np.stack([y.ravel(),x.ravel()],-1),k=2,workers=8)[0].reshape(h,w,2)
    return np.exp(-((d[...,1]-d[...,0])/(cell*.13))**2)
ca=ni.gaussian_filter(caustic(Hh,W,74,5)*.6+caustic(Hh,W,40,8)*.4,1.6)
L=(.10+.95*l**2.2)*(1+.55*nz)+.55*ca*l**2
bl=(np.abs(u-.86)<.016)*np.exp(-((np.abs(v)-7)/3.)**2);L*=1-.75*bl
pits=ni.gaussian_filter((r.rand(Hh,W)>.9992)*1.,1.8)*22;L+=.16*np.clip(pits,0,1)*(u>.7)
L*=.62+.38*ni.gaussian_filter((H>0)*1.,14)
c=L[...,None]*np.array([.0065,.0030,.0200])+np.array([.0007,.0003,.0028]);c=np.clip(c,0,1)**(1/2.2)
i=Image.fromarray((np.concatenate([c,al[...,None]],-1)*255).astype('u1'),'RGBA').resize((792,384),Image.LANCZOS);i.save('whale.webp',quality=78,method=6)
import os;print(os.path.getsize('whale.webp'));bg=Image.new('RGBA',i.size,(14,30,48,255));bg.alpha_composite(i);bg.convert('RGB').save('whale.png')
