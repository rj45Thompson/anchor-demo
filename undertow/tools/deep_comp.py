# 2. py -3 deep_comp.py : violet water, haze that hides the feet of the towers, glow. Two pictures of the same place:
#    city.webp, dark where the play is (copy to art/deep-city.webp), and title.webp, full light for the title screen (copy to art/deep-title.webp)
import numpy as np,os
from PIL import Image
from scipy import ndimage as ni
def fb(h,w,f,s,o=5):
    r=np.zeros((h,w));a=.5;y,x=np.mgrid[0:h,0:w]
    for i in range(o):
        k=f*2**i;g=np.random.RandomState(s+i).rand(k+2,k+2);r+=a*ni.map_coordinates(g,[y/h*k,x/w*k],order=1);a*=.5
    return r
def title(c,D,h,w,W,H):
    c=ni.gaussian_filter(c,(.3,.3,0));c[...,1]=np.minimum(c[...,1],c[...,0]*.95)
    c=np.maximum(0,c*float(os.environ.get('TEXP','.75'))-np.array([.0030,.0020,.0050]))+np.array([.0004,.0002,.0012]);c=c/(1+c*.55);s=np.clip(c,0,1)**(1/2.2)
    s[...,1]=np.minimum(s[...,1],s[...,2]*.74);s[...,0]=np.minimum(s[...,0],s[...,2]*.86)                       # still violet: it fades into the play picture
    im=Image.fromarray((np.clip(s,0,1)*255+np.random.RandomState(1).rand(h,w,1)*.99).clip(0,255).astype('u1')).resize((1800,1581),Image.LANCZOS);im.save(D+'title.webp',quality=70,method=6);im.save(D+'title.png');print('title',os.path.getsize(D+'title.webp'),'mean',s.mean()*255)
def main():
    D=os.path.dirname(os.path.abspath(__file__))+'/';W,H=1480,1300
    a=np.clip(np.load(D+'city.npy').astype(float)[...,:3],0,12);z=np.load(D+'city_z.npy')[...,0].astype(float);h,w,_=a.shape;k=w/W
    silt=fb(h,w,4,4);glow=sum(ni.gaussian_filter(np.minimum(a,5),(s*k,s*k,0))*g for s,g in((3,.24),(10,.11),(36,.13)))
    c=a*.62+glow;water=np.array([.010,.004,.036])*(.5+1.0*silt)[...,None]
    f=np.clip(.30+.70*(1-np.exp(-np.maximum(z,0)/1.5)),0,1)*(1-.45*np.clip((silt-.45)*3,0,1));c=c*f[...,None]+water*(1-f)[...,None]
    y,x=np.mgrid[0:h,0:w];x=(x-w/2)/k;y=(y-h/2)/k;r=np.sqrt((x/470)**2+(y/400)**2);mid=.20+.80*np.clip((r-.12)/.74,0,1)**1.2;full=c.copy();c*=mid[...,None]
    sh=np.clip(np.sin((x*.9+y*.42)/118+1.1)*.5+.5,0,1)**4*np.clip(1-(y+650)/900,0,1)*.6;c+=sh[...,None]*np.array([.016,.007,.045])*mid[...,None]          # weak violet light from the surface
    full+=sh[...,None]*np.array([.03,.012,.09]);title(full,D,h,w,W,H)
    c=ni.gaussian_filter(c,(.4*k,.4*k,0))
    c[...,1]=np.minimum(c[...,1],c[...,0]*.85)                                                                    # never towards cyan
    E_=float(os.environ.get('EXP','.30'));c=np.maximum(0,c*E_-np.array([.0036,.0022,.0062]))+np.array([.0004,.0002,.0012]);c=c/(1+c*1.2);s=np.clip(c,0,1)**(1/2.2);pk=s.max(-1,keepdims=True);K,T=.20,float(os.environ.get('TOP','.30'));s=s*np.where(pk>K,(K+(T-K)*(1-np.exp(-(pk-K)/(T-K))))/np.maximum(pk,1e-6),1)
    win=np.clip((ni.gaussian_filter(a.max(-1),.8*k)-.35)/.5,0,1)*np.clip((r-.70)/.45,0,1);hot=a.max(-1);box=lambda x0,x1,y0,y1,q=12:np.clip((x-x0)/q,0,1)*np.clip((x1-x)/q,0,1)*np.clip((y-y0)/q,0,1)*np.clip((y1-y)/q,0,1)
    sg=np.clip((ni.gaussian_filter(hot,.5*k)-1.6)/1.6,0,1)*np.maximum(box(-440,-355,-105,110),box(-285,-115,-390,-285))                          # the signs OPERA and CLUB
    ln=np.clip((ni.gaussian_filter(hot,.5*k)-.25)/.35,0,1)*box(-540,620,-20,290,30)                                                             # the lines of the bridge
    dark=np.clip((1.22-r)/.42,0,1);band=np.clip((abs(y)-430)/110,0,1)                                                                           # the skyline band above and below the play
    s=s*(1+.48*win-.60*dark+dark*(.42*sg+.21*ln*(1-sg))+band*(.12+.40*np.clip((hot-.35)/.5,0,1)))[...,None]                                  # the lit windows brighter far out, everything at half light where the play is, full light only near the edges
    s[...,1]=np.minimum(s[...,1],s[...,2]*.54);s[...,0]=np.minimum(s[...,0],s[...,2]*.70)                       # bright lamps stay violet, not grey or pink
    im=Image.fromarray((s*255+np.random.RandomState(1).rand(h,w,1)*.99).astype('u1')).resize((2000,1757),Image.LANCZOS);im.save(D+"city.webp",quality=74,method=6);im.save(D+'city.png');Image.fromarray((np.clip(s*2.4,0,1)*255).astype('u1')).save(D+'bright.png');print(os.path.getsize(D+'city.webp'),'mean',s.mean()*255,'p99',np.percentile(s.max(-1),99)*255)
if __name__=='__main__': main()
