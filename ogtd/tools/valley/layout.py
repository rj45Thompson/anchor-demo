# valley layout: heights, masks, props. Scene coords: x right, z down (portrait), y up. Board x+-5, z+-8.5
import numpy as np
from math import *
X0,X1,Z0,Z1=-17.,17.,-21.,21.
def h2(ix,iz,s):
    n=(ix.astype(np.int64)*374761393+iz.astype(np.int64)*668265263+s*982451653)&0xffffffff
    n=((n^(n>>13))*1274126177)&0xffffffff; n=(n^(n>>16))&0xffffffff
    return n/4294967295.
def vn(x,z,s=0):
    ix=np.floor(x).astype(int);iz=np.floor(z).astype(int);fx=x-ix;fz=z-iz;fx=fx*fx*(3-2*fx);fz=fz*fz*(3-2*fz)
    a=h2(ix,iz,s);b=h2(ix+1,iz,s);c=h2(ix,iz+1,s);d=h2(ix+1,iz+1,s)
    return (a*(1-fx)+b*fx)*(1-fz)+(c*(1-fx)+d*fx)*fz
def fbm(x,z,o=4,s=0):
    r=0;a=.5;t=0
    for i in range(o): r=r+a*vn(x,z,s+i*17);t+=a;x=x*2.03+3.1;z=z*2.03-1.7;a*=.5
    return r/t
def cells(x,z,size,s):
    """nearest jittered cell: centre x,z, F1, F2, random"""
    gx=np.floor(x/size).astype(int);gz=np.floor(z/size).astype(int)
    f1=np.full(x.shape,1e9);f2=f1.copy();cx=f1.copy();cz=f1.copy();rr=f1.copy()
    for i in range(-2,3):
        for j in range(-2,3):
            a=gx+i;b=gz+j;px=(a+.12+.76*h2(a,b,s))*size;pz=(b+.12+.76*h2(a,b,s+5))*size;d=np.hypot(x-px,z-pz)
            n=d<f1;f2=np.where(n,f1,np.minimum(f2,d));cx=np.where(n,px,cx);cz=np.where(n,pz,cz);rr=np.where(n,h2(a,b,s+9),rr);f1=np.where(n,d,f1)
    return cx,cz,f1,f2,rr
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def seg(x,z,pts):
    """distance to polyline, param along (length units)"""
    best=np.full(x.shape,1e9);al=best.copy();L=0
    for (ax,az),(bx,bz) in zip(pts[:-1],pts[1:]):
        dx,dz=bx-ax,bz-az;l=hypot(dx,dz);t=np.clip(((x-ax)*dx+(z-az)*dz)/(l*l),0,1);d=np.hypot(x-ax-t*dx,z-az-t*dz)
        n=d<best;best=np.where(n,d,best);al=np.where(n,L+t*l,al);L+=l
    return best,al
def smooth(pts,n=10):
    P=[np.array(p,float) for p in pts];P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]];out=[]
    for i in range(1,len(P)-2):
        for k in range(n):
            t=k/n;a,b,c,d=P[i-1:i+3];out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(P[-2]);return out
WY=-.62                                   # water level
TOP=2.15                                  # cliff top where the stream runs
# river: centreline x,z with half width; the first part runs on the cliff top and falls at FALL
UP=[(9.5,-17),(7.6,-14.6),(6.0,-13.1),(4.75,-12.15)]
LOW=[(3.7,-11.55),(1.8,-11.25),(-1.0,-11.35),(-3.6,-11.2),(-6.0,-10.2),(-6.8,-8.0),(-6.4,-5.0),(-6.65,-1.5),(-6.35,2.0),(-6.6,5.5),(-6.6,8.6),(-7.9,11.4),(-10.2,14.0),(-12.5,18),(-13,23)]
UPs=smooth(UP);LOWs=smooth(LOW)
def hw(x,z): return .92+.22*(fbm(x*.5,z*.5,2,40)-.5)*2
def boxd(x,z,hx,hz):
    dx=np.abs(x)-hx;dz=np.abs(z)-hz
    return np.hypot(np.maximum(dx,0),np.maximum(dz,0))+np.minimum(np.maximum(dx,dz),0)
def cliffdist(x,z):
    """>0 inside the high ground, in units"""
    east=x-(6.15+.55*np.sin(z*.55+1)+.25*np.sin(z*1.7))
    # the shoulder at the waterfall end reaches in towards the river
    ns=np.minimum((x-4.35)*.55+(-z-11.0)*.83, 9)
    ns=np.minimum(ns, 30)
    north=-z-(13.15+.35*np.sin(x*.9)) 
    # castle hill: behind the castle and the village
    south=z-(11.35+.45*np.sin(x*.8+.6)-.5*np.exp(-((x-3)/1.6)**2)+1.0*np.exp(-((x+2.4)/2.)**2))
    south=np.where(x<-5.2,south+(x+5.2)*1.3,south)
    west=-x-(10.6+.7*np.sin(z*.5))
    d=np.maximum(np.maximum(east,ns),np.maximum(north,west));return np.maximum(d,south)
def field(x,z):
    wx=x+.35*(fbm(x*.9,z*.9,3,3)-.5);wz=z+.35*(fbm(x*.9,z*.9,3,4)-.5)
    base=.10*(fbm(x*.35,z*.35,3,8)-.5)*ss(0,3,boxd(x,z,5.2,8.8))
    cd=cliffdist(x,z)
    H=base;rock=np.zeros(x.shape)
    for size,s,amp in((1.25,21,1.),(.62,22,.55)):
        cx,cz,f1,f2,rr=cells(wx,wz,size,s);c=cliffdist(cx,cz)
        lift=np.where(c>0,1,0)*np.minimum(TOP+(rr-.5)*.55, .75+c*1.5+(rr-.4)*.9)
        lift=lift+np.where(c>2.6,1,0)*(1.0+rr*.5)*ss(2.4,3.6,c)
        edge=ss(0,.16*size+.06,(f2-f1))      # bevel into the cracks
        body=lift*amp*(.72+.28*edge) if amp<1 else lift*(.80+.20*edge)
        inside=ss(1.5,2.4,cd)                # flat grass on top away from the lip
        flat=TOP+.25*(fbm(x*.4,z*.4,2,9)-.5)+ss(3.0,4.6,cd)*1.1
        body=body*(1-inside)+np.minimum(flat,flat)*inside if amp==1 else body*(1-inside)
        H=np.maximum(H,np.where(c>0,body,0)+0*base); 
        rock=np.maximum(rock,np.where(c>0,1,0)*(1-inside))
    # loose boulders at the foot
    cx,cz,f1,f2,rr=cells(wx,wz,.8,31);c=cliffdist(cx,cz)
    b=np.where((c<0)&(c>-.75)&(rr>.45)&(boxd(cx,cz,5.45,9.0)>.35),1,0)*np.maximum(0,1-(f1/(.24+.2*rr))**2)**.5*(.22+.3*rr)
    rock=np.maximum(rock,(b>.04)*1.);H=np.maximum(H,b)
    # river
    d,al=seg(x,z,LOWs);w=hw(x,z);d=d-w
    d0=seg(x,z,[(3.9,-11.6),(2.6,-11.35)])[0]-1.18;d=np.minimum(d,d0)   # plunge pool
    d=np.maximum(d,-(4.35-x)*0-99)
    bank=ss(.55,-.12,d);bed=WY-.12-.45*ss(0,-.9,d)
    low=cd<.35
    H=np.where(True,H*(1-bank)+bed*bank,H)
    du,_=seg(x,z,UPs);du=du-.72
    ub=ss(.35,-.1,du)*(cd>-.1)
    H=H*(1-ub)+(TOP-.28)*ub
    wet=ss(.5,-.1,d)
    # board stays flat
    k=ss(.02,.35,boxd(x,z,5.02,8.55));H=H*k+0*(1-k);
    # and a flat apron for the portal and the castle
    for px,pz,r in((-3.5,-9.1,.95),(2.5,9.55,1.35),(-.75,10.1,.95),(-3.75,10.0,.95)):
        k=ss(r,r+.35,np.maximum(np.abs(x-px),np.abs(z-pz)));H=H*k
    # under the board tiles the ground is sunk, the road tiles are deeper than the lawn
    H=np.where((np.abs(x)<4.95)&(np.abs(z)<8.45),-.2,H)
    return H,rock,d,cd
path=[(-3.5,-8.5),(-3.5,5),(-.5,5),(-.5,-6),(2.5,-6),(2.5,8.5)]
# props: key,size,x,z,ry,max ; y comes from the field
def props():
    P=[];rng=np.random.RandomState(12)
    def add(k,s,x,z,ry=None,mx=2.6): P.append([k,s,x,z,rng.rand()*6.28 if ry is None else ry,mx])
    add('portal',1.5,-3.5,-8.92,0,1.6)
    add('houseB',1.2,-.7,9.95,2.75,1.6);add('houseA',1.15,-3.7,9.9,3.5,1.6);add('houseA',1.1,-2.4,11.1,2.9,1.6)
    add('campfire',.45,-2.3,9.6,.3,1)
    add('stump',.55,1.0,9.75,2.2,1.1)
    for k,q,x,z in(('pine',1.7,4.55,10.75),('pine',1.35,5.35,9.75),('broadleaf',1.4,-5.0,10.6),('pine',1.5,1.45,10.75),('pine',1.2,.65,11.15),('broadleaf',1.35,-4.35,11.3),('pine',1.6,-5.55,10.9),('pine',1.3,5.75,-10.4),('pine',1.55,-5.55,-12.75),('broadleaf',1.5,-4.4,-13.2),('pine',1.7,-3.3,-13.),('pine',1.4,.6,-13.1),('pine',1.5,5.85,-5.6),('pine',1.35,5.95,2.4),('broadleaf',1.2,5.9,7.4),('broadleaf',1.35,-8.35,-9.6)): add(k,q,x,z)
    # groups of trees: centre, radius, n, kinds
    G=[(7.9,-9.6,1.3,5,'pine'),(8.3,-4.6,1.2,6,'pine'),(8.6,.6,1.3,6,'broad'),(8.1,5.2,1.3,6,'pine'),(7.7,9.2,1.2,5,'broad'),(5.0,12.9,1.1,5,'pine'),(1.4,13.4,1.1,4,'pine'),(-3.0,13.8,1.2,5,'broad'),(-6.2,11.9,.7,3,'broad'),
       (1.7,-14.3,1.,4,'pine'),(-2.2,-14.4,1.2,5,'pine'),(-6.4,-13.4,1.2,5,'broad'),(-9.3,-10.4,1.2,5,'pine'),(-9.2,-5.6,.8,4,'broad'),(-9.1,.2,.8,4,'pine'),(-9.3,5.6,.9,4,'broad'),(-9.6,9.6,1.,4,'pine'),(7.2,-13.9,.8,2,'pine'),(-11.5,-2,1.2,4,'pine'),(11.2,-2,1.5,5,'pine'),(11,5,1.5,5,'pine'),(11,-8,1.5,5,'pine')]
    for gx,gz,r,n,kind in G:
        pts=[]
        for _ in range(200):
            if len(pts)>=n: break
            a=rng.rand()*6.28;q=r*sqrt(rng.rand());x=gx+q*cos(a);z=gz+q*sin(a)
            if any(hypot(x-u,z-v)<.95 for u,v in pts): continue
            pts.append((x,z))
        for i,(x,z) in enumerate(pts):
            k='pine' if (kind=='pine')!=(rng.rand()<.2) else 'broadleaf';add(k,1.35+rng.rand()*.85,x,z)
    for x,z in((-5.6,-10.3),(-1.4,-9.9),(1.9,-9.65),(5.55,-7.6),(5.6,-2.7),(5.5,3.9),(5.6,8.3),(4.35,9.9),(.45,9.35),(-5.2,9.2),(-2.1,-12.9),(3.7,-9.45)): add('bushes',.42+rng.rand()*.18,x+.1*rng.randn(),z+.1*rng.randn(),None,1.1)
    for x,z in((-5.3,-9.9),(.9,-10.05),(2.7,-9.9),(-.2,-12.75),(5.75,.9),(5.7,6.2),(-1.9,11.9),(4.6,-10.4)): add('rocks',.55+rng.rand()*.25,x,z,None,1.2)
    return P
