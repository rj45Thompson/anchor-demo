import numpy as np, json, pickle
from PIL import Image, ImageDraw
import align as A, tempo as T
out=[]
for n in ['saints','amazing-grace','auld-lang-syne','oh-susanna']:
    j=json.load(open(A.J+n+'.json')); sync=pickle.load(open(n+'.all.pkl','rb'))[0][0]
    x=np.load(n+'.npy'); o,dt=T.onset_env(x); o=o/o.max()
    allc=pickle.load(open(n+'.all.pkl','rb')); k=allc[0][1]
    W=1400; Hh=260; dur=len(x)/32000; img=Image.new('RGB',(W,Hh),'white'); d=ImageDraw.Draw(img)
    px=lambda t:int(t/dur*(W-20))+10
    for i in range(0,len(o)-1,3): d.line([px(i*dt),130,px(i*dt),130-int(o[i:i+3].max()*110)],fill=(120,120,200))
    b=np.array([a[0] for a in sync]); t=np.array([a[1] for a in sync])
    for l in j['lines']:
        for bt,ln,m,_ in l['notes']:
            t0=np.interp(bt,b,t) if bt<=b[-1] else t[-1]; t1=np.interp(bt+ln,b,t) if bt+ln<=b[-1] else t[-1]
            y=240-((m+k)%12)*8; d.rectangle([px(t0),y-3,max(px(t1),px(t0)+2),y+3],fill=(220,60,40))
    for bb,tt in sync: d.line([px(tt),135,px(tt),150],fill=(0,120,0))
    d.text((10,2),f'{n}: blue=onset strength of recording, red=chart notes placed by sync (y=pitch class, key shift {k}), green=sync anchors; recording {dur:.0f}s',fill='black')
    img.save(f'align_{n}.png')
    out.append(f'== {n}  key shift {k}  anchors (beat -> s): '+' '.join(f'{a:g}:{s:.1f}' for a,s in sync))
    # text strip: onset strength per second with note-onset marks
    row=''.join('#' if o[int(s/dt):int((s+1)/dt)].max()>0.5 else ('+' if o[int(s/dt):int((s+1)/dt)].max()>0.2 else '.') for s in range(int(dur)))
    nb=np.array([nn[0] for l in j['lines'] for nn in l['notes']]); ns=np.interp(nb,b,t)
    mk=['.']*int(dur)
    for s in ns:
        if 0<=int(s)<len(mk): mk[int(s)]='|'
    out.append('onsets: '+row); out.append('notes : '+''.join(mk))
open('alignment.txt','w').write('\n'.join(out)+'\n'); print('\n'.join(out)[:3000])
