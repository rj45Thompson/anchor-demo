# 3. py -3 deep_lines.py : the bridge and the wheel of deep_city.py once more, as lines only (black, alpha = line, no bulbs) -> lines.webp (art/deep-lines.webp).
#    Sideways these lines lie in the middle of the play; backdrop.js lays this over the picture to turn only them down.
import math,os,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ni
D=os.path.dirname(os.path.abspath(__file__))+'/';PX=60;W,H=1480,1300;Q=2;EL=math.radians(36);SE,CE=math.sin(EL),math.cos(EL)
ground=lambda sx,sy:(sx/PX,-sy/PX/SE);P=lambda p:((p[0]*PX+W/2)*Q,(H/2-(p[1]*SE+p[2]*CE)*PX)*Q)
im=Image.new('L',(W*Q,H*Q));d=ImageDraw.Draw(im)
def beam(a,b,t):
    a,b=P(a),P(b);w=(t*1.25*PX+2)*Q;d.line([a,b],fill=255,width=round(w));[d.ellipse([p[0]-w/2,p[1]-w/2,p[0]+w/2,p[1]+w/2],fill=255) for p in(a,b)]
wx,wy=ground(400,88);BY=ground(0,278)[1];rr=3.3;cz=3.0
for k in(-.28,.28):
    C=[(wx+rr*math.cos(a),wy+k,cz+rr*math.sin(a)) for a in np.linspace(0,2*math.pi,33)]
    for a,b in zip(C,C[1:]): beam(a,b,.13)
    for a in C[::2]: beam((wx,wy+k,cz),a,.05)
    for q in(-1.7,1.7): beam((wx+q,wy+k*3.4,-.2),(wx,wy+k*1.4,cz),.17)
X0=-15;pyl=(-4.3,4.9);dz=1.0
def cable(a,b,za,zb,sag):
    for q in(-.62,.62):
        p=[(a+(b-a)*t,BY+q,za+(zb-za)*t-sag*4*t*(1-t)) for t in np.linspace(0,1,25)]
        for u,v in zip(p,p[1:]): beam(u,v,.09)
        for u in p[1:-1][1::2]: beam(u,(u[0],u[1],dz),.04)
for q in(-.62,.62):
    beam((X0,BY+q,dz),(9.5,BY+q,dz),.15);beam((9.5,BY+q,dz),(13,BY+q,-.4),.17)
    for p in pyl: beam((p,BY+q,-.2),(p,BY+q,dz+4.1),.26)
for p in pyl:
    for z in(1.7,2.9,3.9): beam((p,BY-.62,dz+z),(p,BY+.62,dz+z),.18)
cable(pyl[0],pyl[1],dz+4,dz+4,3.2);cable(X0,pyl[0],dz+1.4,dz+4,1.0);cable(pyl[1],10.5,dz+4,dz+.2,.7)
m=np.asarray(im.resize((W,H),Image.LANCZOS)).astype(float)/255
a=np.load(D+'city.npy').astype(float)[...,:3].max(-1);hot=ni.zoom(a,(H/a.shape[0],W/a.shape[1]),order=1)
bulb=ni.gaussian_filter(ni.maximum_filter(np.clip((hot-2.4)/1.2,0,1),5),1.2);m=np.clip(m*(1-bulb),0,1);m[:,:215]=0;m*=np.clip((ni.maximum_filter(hot,3)-.2)/.3,0,1)   # not on the houses in front of the left end
o=np.zeros((H,W,4),'u1');o[...,3]=(m*255).astype('u1');Image.fromarray(o).resize((1000,878),Image.LANCZOS).save(D+'lines.webp',quality=60,alpha_quality=55,method=6);print(os.path.getsize(D+'lines.webp'))
c=np.asarray(Image.open(D+'city.webp').convert('RGB').resize((W,H),Image.LANCZOS)).astype(float);print('line brightness p50',np.percentile(hot[m>.6],[10,50,90]))
Image.fromarray(np.concatenate([c,np.stack([m*255,c[...,1]*.6,c[...,2]*.6],-1)],1)[330:1080].clip(0,255).astype('u1')).save(D+'m.png')
