import numpy as np, soundfile as sf, pyloudnorm as pln, lameenc, json, pickle, os
from scipy.signal import resample_poly
from math import gcd
import prep
OUT='D:/code/anchor-demo-hjuke/jukebox/songs/'
def softlimit(x,t=0.55):
    a=np.abs(x); y=np.where(a>t, t+(0.89-t)*np.tanh((a-t)/(0.89-t)), a); return np.sign(x)*y
def level(x,sr,target=-16.0):
    L=pln.Meter(sr).integrated_loudness(x); x=x*10**((target-L)/20)
    for _ in range(3):
        y=softlimit(x); L2=pln.Meter(sr).integrated_loudness(y); x=x*10**((target-L2)/20)
    y=softlimit(x); return y.astype(np.float32), pln.Meter(sr).integrated_loudness(y), 20*np.log10(np.abs(y).max())
def fade(x,sr,s):
    n=int(s*sr); x[-n:]*= np.linspace(1,0,n)[:,None]**1.5; return x
def write(path,x,sr,kbps):
    if path.endswith('.mp3'):
        e=lameenc.Encoder(); e.set_bit_rate(kbps); e.set_in_sample_rate(sr); e.set_channels(x.shape[1]); e.set_quality(2)
        pcm=(np.clip(x,-1,1)*32767).astype('<i2')
        open(path,'wb').write(e.encode(pcm.tobytes())+e.flush())
    else:
        with sf.SoundFile(path,'w',sr,x.shape[1],format='OGG',subtype='VORBIS') as f:
            for i in range(0,len(x),sr): f.write(np.ascontiguousarray(x[i:i+sr]))
    return os.path.getsize(path)
def main():
    rep=[]
    D=json.load  # noqa
    for n,f,kb in [('saints','saints.mp3',80),('amazing-grace','amazing-grace.ogg',80),('auld-lang-syne','auld-lang-syne.mp3',80),('oh-susanna','oh-susanna.ogg',80)]:
        anc=pickle.load(open(n+'.all.pkl','rb'))[0][0]
        x,sr,_,_=prep.load(f,True,32000,target=-16.0)
        st=max(0.0,anc[0][1]-4.0); end=min(len(x)/sr, anc[-1][1]+10.0); x=x[int(st*sr):int(end*sr)].copy(); end-=st
        anc=[[b,t-st] for b,t in anc]
        m=int(0.5*sr); x[:m]*=np.linspace(0,1,m)[:,None] if st>0 else 1

        x=fade(x,sr,3.0)
        x,L,pk=level(x,sr)
        p=OUT+'duet/audio/'+f; os.makedirs(os.path.dirname(p),exist_ok=True)
        sz=write(p,x,sr,kb); rep.append((f,round(end,1),round(L,1),round(pk,1),sz))
        j=json.load(open(OUT+f'duet/{n}.json')); j['recording']['sync']=[[round(b,3),round(t,3)] for b,t in anc]
        json.dump(j,open(OUT+f'duet/{n}.json','w'),indent=1); print(rep[-1],flush=True)
    for f,kb in [('rock4_0.mp3',112),('steel_commander_0.mp3',112),('01_-_rock_city_ransom.ogg',0),('02_-_poison_the_sultan_with_saltpeter.ogg',0),('03_-_hammer_of_the_berserker.ogg',0),('04_-_artificial_devil.ogg',0)]:
        x,sr,_,_=prep.load(f,False,None,head=0.05,target=-16.0); f=f.rsplit('.',1)[0]+'.mp3'; kb=112
        x=fade(x,sr,0.8); x,L,pk=level(x,sr)
        sz=write(OUT+'music/'+f,x,sr,kb or 0); print(f,round(len(x)/sr,1),round(L,1),round(pk,1),sz,flush=True)
main()
