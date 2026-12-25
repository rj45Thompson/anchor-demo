# 2. py -3 deep_comp.py '{"fw":1520,"nw":1720,"q":74}' : water, haze, glow, caustics; writes far.webp and near.webp (copy to art/deep-*.webp)
import numpy as np,json,sys
from PIL import Image
from scipy import ndimage as ni
def fb(h,w,f,s,o=5):
    r=np.zeros((h,w));a=.5;y,x=np.mgrid[0:h,0:w]
    for i in range(o):
        k=f*2**i;g=np.random.RandomState(s+i).rand(k+2,k+2);r+=a*ni.map_coordinates(g,[y/h*k,x/w*k],order=1);a*=.5
    return r
def caustic(h,w,cell,s):
    from scipy.spatial import cKDTree
    R=np.random.RandomState(s);y,x=np.mgrid[0:h,0:w].astype('f4');x=x+cell*.9*(fb(h,w,9,s+1)*2-1);y=y+cell*.9*(fb(h,w,9,s+3)*2-1)
    p=np.stack([R.rand(int(h*w/cell**2*1.3)+9)*(h+4*cell)-2*cell,R.rand(int(h*w/cell**2*1.3)+9)*(w+4*cell)-2*cell],-1);d=cKDTree(p).query(np.stack([y.ravel(),x.ravel()],-1),k=2,workers=8)[0].reshape(h,w,2)
    return np.exp(-((d[...,1]-d[...,0])/(cell*.13))**2)
def go(l,abyss,dens,exp,sat,OW,q):
    a=np.load(l+'.npy').astype('f8');z=np.load(l+'_z.npy')[...,0].astype('f8');h,w,_=a.shape;c=np.clip(a[...,:3],0,30);al=a[...,3:]
    k=w/1520
    # light spreads in the water, then the water swallows it with depth
    ca=(caustic(h,w,62*k,5)*.65+caustic(h,w,34*k,6)*.35);ca=ni.gaussian_filter(ca,1.6*k)[...,None];base=np.minimum(c,.22);c=c+base*ca*np.array([.55,1.5,1.7])*2.2+ca*np.array([.002,.012,.016])*al
    b=sum(ni.gaussian_filter(np.minimum(c,6),(s*k,s*k,0))*g for s,g in((3,.30),(12,.35),(42,.42)))
    c=c*.45+b*(1.0 if l=='far' else .55*np.minimum(1,ni.gaussian_filter(al,(6*k,6*k,0))*1.0))
    H=15.;d=H-z;f=np.exp(-dens*np.maximum(0,d-(6 if l=='far' else 7.5)))[...,None];silt=fb(h,w,4,4)[...,None]
    wat=np.array(abyss)*(.55+.9*silt)
    if l=='far':
        c=c*np.array([f[...,0]**1.25,f[...,0]**.92,f[...,0]**.85]).transpose(1,2,0)+wat*(1-f)
        sl=np.clip((silt-.47)*3.2,0,.75);c=c*(1-sl*.7)+wat*1.1*sl*.7                       # clouds of silt over whole quarters
        c=ni.gaussian_filter(c,(1.0*k,1.0*k,0))
    else: 
        c=c*f+wat*(1-f)*al;foot=np.clip((z-.3)/3.2,0,1)[...,None]**1.3;al=al*(foot*.94);c=c*foot   # the towers rise out of the murk
    c=c*exp*np.array([.86,.86,1.22]);m=c.mean(-1,keepdims=True);c=m+(c-m)*sat;c=np.maximum(c,0);c=c/(1+c*.9)
    s=np.clip(c,0,1)**(1/2.2);pk=s.max(-1,keepdims=True);s=s*np.where(pk>.27,(.27+(pk-.27)*.62)/np.maximum(pk,1e-6),1)
    if l=='far': im=Image.fromarray((s*255).astype('u1'))
    else:
        A=np.clip(al,0,1);un=np.where(A>.004,s/np.maximum(A,.004),0) if False else s;im=Image.fromarray((np.concatenate([np.clip(s/np.maximum(A,.05)**.45,0,1),A],-1)*255).astype('u1'),'RGBA')
    H2=round(OW*h/w);im=im.resize((OW,H2),Image.LANCZOS) if OW!=w else im
    im.save(f'{l}.webp',quality=q,alpha_quality=70,method=6);im.save(l+'.png');import os;print(l,im.size,os.path.getsize(l+'.webp'),'mean',(s.mean()*255).round(1),'p99',np.percentile(s,99)*255)
if __name__=='__main__':
    P=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
    go('far',(.004,.030,.055),.14,.27,1.05,P.get('fw',760),P.get('q',70));go('near',(.004,.030,.055),.115,.34,1.0,P.get('nw',860),P.get('q',70))
    f=Image.open('far.png').convert('RGBA');n=Image.open('near.png').resize((round(f.width*1.13),round(f.width*1.13*1460/1720)));t=f.copy();t.alpha_composite(n,(0,0),((n.width-f.width)//2,(n.height-f.height)//2));t.convert('RGB').save('both.png')
