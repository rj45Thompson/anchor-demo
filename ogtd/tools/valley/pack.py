# 2. py -3 pack.py : ground.webp, rock.webp, valley.bin, valley.json   (numpy, scipy, Pillow)
import sys,json,struct,os
from layout import *
from PIL import Image
from scipy import ndimage as ni
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/valley/');os.makedirs(OUT,exist_ok=True)
# rock picture, tiles: every stone is a few tilted planes; light from above left, dark in the cracks
N=512
def rocktex():
    u,v=np.meshgrid(np.arange(N)/N,np.arange(N)/N)
    def tn(f,s,o=4):
        r=np.zeros((N,N));a=.5
        for i in range(o):
            k=f*2**i;g=np.random.RandomState(s+i).rand(k,k);g=np.pad(g,((0,1),(0,1)),'wrap');t=lambda q:q*q*(3-2*q)
            y=v*k;x=u*k;iy=y.astype(int);ix=x.astype(int);fy=t(y-iy);fx=t(x-ix)
            r+=a*((g[iy,ix]*(1-fx)+g[iy,ix+1]*fx)*(1-fy)+(g[iy+1,ix]*(1-fx)+g[iy+1,ix+1]*fx)*fy);a*=.5
        return r/(1-.5**o)
    def facets(nx,ny,s,warp,tilt):
        R=np.random.RandomState(s);wu=(u+warp*(tn(4,s+1)-.5))%1;wv=(v+warp*(tn(4,s+2)-.5))%1;b=np.full((N,N),-9.);se=b.copy()
        for i in range(nx):
            for j in range(ny):
                px=(i+R.rand())/nx;py=(j+R.rand())/ny;dx=((wu-px+.5)%1-.5)*nx;dy=((wv-py+.5)%1-.5)*ny
                for k in range(2):
                    h=R.rand()*.35-(dx*dx+dy*dy)*.55+dx*R.uniform(-tilt,tilt)+dy*R.uniform(-tilt,tilt);h=np.minimum(h,.32+R.rand()*.2+dx*R.uniform(-tilt,tilt)+dy*R.uniform(-tilt*.6,tilt*.6))
                    m=h>b;se=np.where(m,b,np.maximum(se,h));b=np.where(m,h,b)
        return b,b-se
    h1,e1=facets(4,3,11,.10,.55);h2,e2=facets(9,7,31,.07,.5);h3,e3=facets(22,17,51,.05,.45)
    H=h1*1.0+h2*.42+h3*.15+.35*tn(5,71,6)+.05*tn(48,75,3)
    g=lambda a,q:ni.gaussian_filter(a,q,mode='wrap')
    dy=(np.roll(H,-1,0)-np.roll(H,1,0))*N/2/9;dx=(np.roll(H,-1,1)-np.roll(H,1,1))*N/2/9
    n=1/np.sqrt(1+dx*dx+dy*dy);lam=np.clip((dx*.45+dy*.62+.72)*n,0,1.4)
    cav=np.clip((H-g(H,16))*1.1,-.55,.4)+np.clip((H-g(H,4))*1.3,-.4,.3)
    R=.16+.56*lam+.36*cav;R*=.55+.45*ss(0,.10,g(e1,1));R*=.82+.18*ss(0,.08,e2)
    R=R+.10*(tn(7,91,5)-.5)+.05*(tn(64,95,2)-.5);R=np.clip(R,0,None);R=R/R.mean()*.52
    warm=(tn(3,81,3)-.5)[...,None];c=R[...,None]*(np.array([1.03,1.0,.94])+warm*np.array([.22,.02,-.22]))
    mo=(ss(.58,.70,tn(4,50,5))*ss(-.1,.25,cav+.15*lam))[...,None];c=c*(1-mo*.5)+mo*.5*R[...,None]*np.array([.74,.98,.48])
    return np.clip(c,0,1)
R=rocktex();print('rock mean',(R**2.2).mean((0,1)))
Image.fromarray((R*255).astype('uint8')).save(OUT+'rock.webp',quality=72,method=6);Image.fromarray((R*255).astype('uint8')).save('rock.png')
if 'rock' in sys.argv: sys.exit()
L=np.load('light.npy');HH,WW,_=L.shape
xs=X0+(np.arange(WW)+.5)/WW*(X1-X0);zs=Z0+(np.arange(HH)+.5)/HH*(Z1-Z0);x,z=np.meshgrid(xs,zs)
H,rock,d,cd=field(x,z)
bd=boxd(x,z,5.,8.5);board=(bd<-.12)
ref=np.median(L[(bd<-1)&(np.abs(x)<4)],axis=0);print('ref',ref)
L=L/ref
# the sunk step at the board's rim must not show
rim=(bd>-.2)&(bd<.09);Lf=L.copy();ind=ni.distance_transform_edt(rim,return_distances=False,return_indices=True);L=Lf[ind[0],ind[1]]
L=ni.gaussian_filter(L,(.7,.7,0))
lum=L.mean(-1,keepdims=True)
# meadow: hue drifts, all as a factor on the painted grass (1 = the picture itself)
n1=fbm(x*.22,z*.22,4,60);n2=fbm(x*.7+9,z*.7,4,61);n3=fbm(x*3.1,z*3.1,3,62)
A=np.ones((HH,WW,3))
def mixin(c,m):
    global A;m=np.clip(m,0,1)[...,None];A=A*(1-m)+np.array(c)*m
mixin((1.45,1.12,.95),ss(.48,.70,n2)*.8)                    # drier, sunny patches
mixin((.72,.86,.95),ss(.54,.36,n1)*.9)                      # lush, cool hollows
A*=(1+.16*(n3-.5))[...,None]
out=ss(.0,1.6,bd)
A*=(1-.40*out)[...,None];g=A.mean(-1,keepdims=True);A=A*(1-.34*out[...,None])+g*.34*out[...,None]      # outside: darker and greyer than the field
# trodden earth: village lane, the portal apron, river shore
def lane(pts,w): 
    q,_=seg(x,z,pts);return ss(w,w*.35,q+.22*(n2-.5)+.12*(n3-.5))
earth=np.maximum(lane(smooth([(2.4,9.1),(.9,9.2),(-.8,9.15),(-2.3,9.3),(-3.8,9.1),(-4.9,8.95)]),.34),lane([(-3.5,-8.6),(-3.5,-9.4)],.5))
mixin((2.7,1.38,1.5),earth*.72)
shore=ss(.42,.05,d+.25*(n2-.5))*(cd<.4)
mixin((2.6,1.55,1.9),shore*.9*(bd>.06))
wetm=ss(.05,-.25,d);mixin((.9,.75,1.1),wetm)
# flowers in drifts outside the field, a few small ones inside
rng=np.random.RandomState(5);pat=fbm(x*.5+40,z*.5,3,70)
fl=np.zeros((HH,WW,3));fa=np.zeros((HH,WW))
for i in range(3000):
    a=rng.randint(HH);b=rng.randint(WW)
    if d[a,b]<.45 or rock[a,b]>.3 or earth[a,b]>.2 or cd[a,b]>-.1 and rock[a,b]>0: continue
    ins=bd[a,b]<.1
    if pat[a,b]<(.66 if ins else .55): continue
    if ins and rng.rand()<.75: continue
    c=[(5.2,3.3,6.5),(5.4,2.9,1.0),(3.6,1.6,6.8)][int(pat[a,b]*37)%3];r=1 if rng.rand()<.65 else 2
    k=.55 if ins else .8
    fl[a:a+r,b:b+r]=c;fa[a:a+r,b:b+r]=k
A=A*(1-fa[...,None])+fl*fa[...,None]
M=A*(.12+.88*L*np.array([1.02,1,.96]))
# far away the wood closes in: dark and hazy
far=ss(7.5,12.5,np.hypot(np.maximum(np.abs(x)-5,0),np.maximum(np.abs(z)-8.5,0)*1.15))
M=M*(1-.55*far[...,None])
M=np.clip(M*.36,0,1)
# trodden edge of the road in alpha-like second picture is not needed: it goes in the red-shifted fringe
q,_=seg(x,z,[(a,b) for a,b in path]);fr=ss(.78,.42,q+.2*(n2-.5)+.16*(n3-.5))*(bd<.3)
im=np.concatenate([M**(1/2.2),(1-fr*.9)[...,None]],-1)
Image.fromarray((im*255+.5).astype('uint8'),'RGBA').save(OUT+'ground.webp',quality=72,alpha_quality=40,method=6)
Image.fromarray((im[...,:3]*255).astype('uint8')).save('macro.png')
# the mesh
Z=np.load('mesh.npz');co=Z['co'];lit=Z['lit'][:,:3];tri=Z['tri'];no=Z['no']
px,py,pz=co[:,0],co[:,2],-co[:,1];H0,rk,dd,cc=field(px,pz)
flat=no[:,2]
lift=np.clip(lit/ref,0,3)
# rock where it is steep or on the crags; grass caps on the wide tops
rm=np.maximum(ss(.93,.80,flat),ss(.35,.8,ni.map_coordinates(ni.gaussian_filter(rock,1.),[(pz-Z0)/(Z1-Z0)*HH,(px-X0)/(X1-X0)*WW],order=1))*(1-.75*ss(.93,.99,flat)*(py>1.2)))
rm=np.where((dd<.3)&(py<.3),np.minimum(rm,.35+.4*(py<-.3)),rm);rm=np.where((np.abs(px)<5.05)&(np.abs(pz)<8.55),0,rm)
fr=ss(7.5,12.5,np.hypot(np.maximum(np.abs(px)-5,0),np.maximum(np.abs(pz)-8.5,0)*1.15))
base=np.array([1.0,.93,.84]);foot=ss(1.2,.0,py)[:,None];tint=base*(1-foot)+np.array([.70,.76,.66])*foot
c=np.clip(tint*lift*(1-.55*fr[:,None])*.36,0,1)**(1/2.2)
# order vertices for small indices
def b16(a): return np.asarray(a).astype('<u2').tobytes()
pos=np.round(np.stack([px,py,pz],-1)*1000).astype('<i2')
col=np.concatenate([(c*255+.5),(rm*255+.5)[:,None]],-1).astype('u1')
nn=np.round(np.stack([no[:,0],no[:,2],-no[:,1]],-1)*127).astype('i1');nn=np.concatenate([nn,np.zeros((len(nn),1),'i1')],-1)
# drop triangles wholly under the board
P=np.stack([px,pz],-1)[tri];under=(np.abs(P[...,0])<4.9).all(1)&(np.abs(P[...,1])<8.4).all(1)&False
tri=tri[~under]
open(OUT+'valley.bin','wb').write(struct.pack('<4I',0x31594c56,len(px),len(tri)*3,0)+pos.tobytes()+(b'\0\0' if len(px)*6%4 else b'')+col.tobytes()+nn.tobytes()+b16(tri.reshape(-1)))
# the houses: position and uv per corner, corners that are the same kept once
h=np.load('houses.npz');t=np.concatenate([np.round(np.stack([h['co'][:,0],h['co'][:,2],-h['co'][:,1]],-1)[h['li']]*1000),np.round(h['uv']*32000)],-1).astype('<i2');u_,inv=np.unique(t,axis=0,return_inverse=True)
open(OUT+'houses.bin','wb').write(struct.pack('<4I',0x31594c58,len(u_),len(inv),0)+np.pad(u_,((0,0),(0,1))).astype('<i2').tobytes()+inv.reshape(-1).astype('<u2').tobytes());print('house corners',len(u_))
c=h['img'][...,:3]/ref*.5;g=c.mean(-1,keepdims=True);c=g+(c-g)*np.array([.62,.62,.62]);c=c*np.array([.92,.96,1.0])*.72
Image.fromarray((np.clip(c,0,1)**(1/2.2)*255).astype('u1')).resize((512,512),Image.LANCZOS).save(OUT+'houses.webp',quality=78,method=6);Image.fromarray((np.clip(c,0,1)**(1/2.2)*255).astype('u1')).save('houses.png')
json.dump(dict(props=[q for q in json.load(open('props.json')) if q[0][:5]!='house'],chimneys=[[q[2],round(q[3]+q[1]*.9,2),q[4]] for q in json.load(open('props.json')) if q[0][:5]=='house'][:2],),open(OUT+'valley.json','w'),separators=(',',':'))
for f in os.listdir(OUT):print(f,os.path.getsize(OUT+f))
