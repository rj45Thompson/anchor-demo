# py -3 drifter_outline.py plain.webp out.webp : bakes a cyan-white outline, thicker body lines and a brighter body into the drifter's sprite (once, nothing per frame).
# The plain sprite: git show 889b124c:undertow/assets/drifter.webp > plain.webp . On an upright phone 5 px of the 256 are 1 px of the screen.
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ni
a=np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float)/255;c,al=a[...,:3],a[...,3]
big=ni.zoom(al,2,order=1);body=ni.binary_closing(ni.gaussian_filter(big,1)>.80,iterations=2);lab,n=ni.label(body);body=ni.binary_fill_holes(lab==1+np.argmax(ni.sum(body,lab,range(1,n+1))))
d=ni.zoom(ni.distance_transform_edt(~body)/2,.5,order=1);inn=ni.zoom(ni.gaussian_filter(body*1.,1.2),.5,order=1)[...,None]
W=6.5;line=np.clip(W+.5-d,0,1)[...,None];t=np.clip(d/W,0,1)[...,None]
edge=np.array([.95,1,1])*(1-t)+np.array([.42,.93,1])*t                                                     # white at the body, light cyan outside
lum=ni.gaussian_filter((c@np.array([.21,.72,.07]))*al,.5);hi=lum-ni.gaussian_filter(lum,6)
k=np.clip((ni.gaussian_filter(ni.grey_dilation(hi,footprint=np.array([[0,1,0],[1,1,1],[0,1,0]])),.5)-.13)/.16,0,1)[...,None]    # the bright lines of the body, a pixel wider on each side
core=np.clip(c*.95+np.array([0,.05,.09]),0,1);core=core*(1-k*.85)+np.array([.70,.97,1])*k*.85;core=core*inn+edge*(1-inn)
glow=np.exp(-(np.maximum(0,d-W)/5.)**2)[...,None]*.5;A=line+(1-line)*glow;rgb=(core*line+np.array([.10,.75,1])*(1-line)*glow)/np.maximum(A,1e-4)
y,x=np.mgrid[0:256,0:256];A*=np.clip((127-np.maximum(abs(x-127.5),abs(y-127.5)))/5,0,1)[...,None]           # never cut at the picture's border
Image.fromarray((np.clip(np.concatenate([rgb,A],-1),0,1)*255+.5).astype('u1'),'RGBA').save(sys.argv[2],quality=90,method=6)
