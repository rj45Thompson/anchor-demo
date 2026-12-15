import numpy as np, soundfile as sf, pyloudnorm as pln, json
from scipy.signal import resample_poly
from math import gcd
D='D:/_juke_dl/tmp.gYyVvlF632/'
def load(f, mono, sr_out=None, head=0.1, target=-16.0):
    x,sr=sf.read(D+f,always_2d=True)
    if mono: x=x.mean(1,keepdims=True)
    a=np.abs(x).max(1); nz=np.nonzero(a>10**(-45/20))[0]
    s=max(0,nz[0]-int(head*sr)); e=min(len(x),nz[-1]+int(0.3*sr)); x=x[s:e]
    if sr_out and sr_out!=sr:
        g=gcd(sr,sr_out); x=resample_poly(x,sr_out//g,sr//g,axis=0); sr=sr_out
    L=pln.Meter(sr).integrated_loudness(x); gain=10**((target-L)/20)
    pk=np.abs(x).max()*gain; lim=10**(-1/20)
    if pk>lim: gain*=lim/pk
    x=(x*gain).astype(np.float32)
    return x,sr,L,20*np.log10(np.abs(x).max())
if __name__=='__main__':
    out={}
    for n,f in [('saints','saints.mp3'),('amazing-grace','amazing-grace.ogg'),('auld-lang-syne','auld-lang-syne.mp3'),('oh-susanna','oh-susanna.ogg')]:
        x,sr,L,pk=load(f,True,32000); print(n,len(x)/sr,L,pk); np.save(n+'.npy',x[:,0])
