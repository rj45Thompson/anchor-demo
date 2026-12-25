# py -3 hunter_outline.py plain.webp out.webp : bakes a light outline and a brighter body into the hunter's sprite (once, nothing per frame).
# The plain sprite: git show 34505896:undertow/assets/hunter.webp > plain.webp . On an upright phone 6 px of the 256 are 1 px of the screen.
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ni
a=np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float)/255;c,al=a[...,:3],a[...,3]
big=ni.zoom(al,2,order=1);body=ni.binary_opening(ni.gaussian_filter(big,1)>.80,iterations=1);lab,n=ni.label(body);body=lab==1+np.argmax(ni.sum(body,lab,range(1,n+1)))
far=body.copy();yy,xx=np.mgrid[0:512,0:512];cy,cx=ni.center_of_mass(body)
for k in np.linspace(1,1.17,18)[1:]: far|=ni.map_coordinates(body.astype(float),[cy+(yy-cy)/k,cx+(xx-cx)/k],order=1)>.5          # past the tips, so the spikes stay pointed
d0=ni.distance_transform_edt(~body)/2;d1=ni.distance_transform_edt(~far)/2;d=ni.zoom(d1,.5,order=1);t0=ni.zoom(d0,.5,order=1);inn=ni.zoom(ni.gaussian_filter(body*1.,1.2),.5,order=1)[...,None]
W=8.;line=np.clip(W+.5-d,0,1)[...,None];t=np.clip(t0/15.,0,1)[...,None]
edge=np.array([1,.93,.92])*(1-t)**.7+np.array([1,.38,.45])*(1-(1-t)**.7)                                  # white at the ship, light red outside
m=c.max(-1,keepdims=True);core=np.clip(c*1.25+.10*np.array([1,.55,.60]),0,1)*inn+edge*(1-inn)
glow=np.exp(-(np.maximum(0,d-W)/5.)**2)[...,None]*.55;A=line+(1-line)*glow;rgb=(core*line+np.array([1,.16,.30])*(1-line)*glow)/np.maximum(A,1e-4)
y,x=np.mgrid[0:256,0:256];A*=np.clip((127-np.hypot(x-127.5,y-127.5)*.0-np.maximum(abs(x-127.5),abs(y-127.5)))/5,0,1)[...,None]                       # never cut at the picture's border
Image.fromarray((np.clip(np.concatenate([rgb,A],-1),0,1)*255+.5).astype('u1'),'RGBA').save(sys.argv[2],quality=90,method=6)
