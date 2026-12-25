# 3. py -3 water.py : extras.bin, the water strip and the tufts
import os
# water strip + grass tufts -> extras.bin
import struct,json
from layout import *
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/valley/')
def res(pts,step):
    p=np.array(pts,float);l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];s=np.arange(0,l[-1],step);return np.stack([np.interp(s,l,p[:,0]),np.interp(s,l,p[:,1])],-1)
up=res(UPs+[np.array([4.62,-12.06])],.4);lo=res([np.array([5.3,-12.3])]+LOWs,.35)
c=[];
for a in up: c.append((a[0],a[1],TOP-.02,.85,0))
a,b=up[-1],lo[0];lip=np.array([4.62,-12.06]);land=np.array([3.62,-11.52])
for k in range(9):                                  # the fall: out over the lip, then down
    t=k/8;p=lip+(land-lip)*(t**.45);c.append((p[0],p[1],TOP-.02+(WY-TOP)*(t**1.7),.80+.25*t,1))
for i,a in enumerate(lo): 
    c.append((a[0],a[1],WY,1.75 ,0))
c=np.array(c);N=len(c);T=np.gradient(c[:,:2],axis=0);T/=np.maximum(np.hypot(*T.T),1e-6)[:,None];al=np.r_[0,np.cumsum(np.sqrt((np.diff(c[:,:3],axis=0)**2).sum(1)))]
K=11;rows=[];fallbase=al[len(up)+8]
for i in range(N):
    for j in range(K):
        u=j/(K-1)*2-1;x=c[i,0]-T[i,1]*u*c[i,3];z=c[i,1]+T[i,0]*u*c[i,3];rows.append((x,c[i,2],z,al[i],u,c[i,4]))
R=np.array(rows);H,rk,d,cd=field(R[:,0],R[:,2])
fall=R[:,5]>0;upm=(R[:,1]>1);d2=np.where(fall|upm,(np.abs(R[:,4])-1)*.8,d);d2=np.where(fall,(np.abs(R[:,4])-1)*.55,d2)
foam=np.clip(1-np.hypot(R[:,0]-land[0],R[:,2]-land[1])/1.7,0,1)*(~upm);foam=np.where(fall,1,foam)
idx=[]
for i in range(N-1):
    for j in range(K-1):
        a=i*K+j;q=[a,a+1,a+K,a+1,a+K+1,a+K]
        if d2[[a,a+1,a+K,a+K+1]].min()>.25: continue
        idx+=q
# tufts
rng=np.random.RandomState(8);n=9000;x=rng.uniform(-9.5,9.5,n);z=rng.uniform(-14,13.5,n);H,rk,d,cd=field(x,z);bd=boxd(x,z,5,8.5)
p=fbm(x*.6+3,z*.6,3,77);e,_=seg(x,z,[(2.4,9.1),(.9,9.2),(-.8,9.15),(-2.3,9.3),(-3.8,9.1),(-4.9,8.95)])
ok=(bd>.22)&(d>.12)&(rk<.3)&(e>.5)&(cd<2.6)&((p>.5)|(d<.5)&(p>.4))&~((np.abs(x+3.5)<.9)&(np.abs(z+9.4)<.9))&~((np.abs(x-2.5)<1.3)&(np.abs(z-9.3)<1.2))
near=(rng.rand(n)<.5);ok&=near;i=np.where(ok)[0][:520];light=np.load('light.npy');h,w,_=light.shape;ref=np.median(light[h//2-100:h//2+100,w//2-60:w//2+60],axis=(0,1))
li=(light[((z[i]-Z0)/(Z1-Z0)*h).astype(int),((x[i]-X0)/(X1-X0)*w).astype(int)]/ref).mean(-1)
reed=(d[i]<.35)*1;kind=np.where(reed>0,1,np.where(rng.rand(len(i))<.30,2+(p[i]*50).astype(int)%2,0))
tf=np.stack([x[i],H[i],z[i],.13+.13*rng.rand(len(i))+.12*reed,np.clip(li,.1,1.4),kind],-1)
print('water',len(R),len(idx)//3,'tufts',len(tf))
A=np.stack([R[:,0],R[:,1],R[:,2],R[:,3]*.5,np.clip(d2,-3,3),foam],-1)
open(OUT+'extras.bin','wb').write(struct.pack('<4I',0x31594c57,len(A),len(idx),len(tf))+np.round(A*1000).astype('<i2').tobytes()+np.round(tf*1000).astype('<i2').tobytes()+np.array(idx,'<u2').tobytes())
