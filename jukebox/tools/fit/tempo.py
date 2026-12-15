import numpy as np, sys
from scipy.signal import stft
SR=32000
def onset_env(x,hop=320):
    f,t,Z=stft(x,SR,nperseg=1024,noverlap=1024-hop,boundary=None,padded=False)
    S=np.log1p(100*np.abs(Z)); d=np.maximum(0,np.diff(S,axis=1)).sum(0)
    d=d-np.convolve(d,np.ones(21)/21,'same'); return np.maximum(d,0), hop/SR
for n in sys.argv[1:]:
    x=np.load(n+'.npy'); o,dt=onset_env(x)
    ac=np.correlate(o,o,'full')[len(o)-1:]; ac/=ac[0]
    lags=np.arange(len(ac))*dt; bpms=60/np.maximum(lags,1e-9)
    sel=(bpms>=60)&(bpms<=220); idx=np.where(sel)[0]
    top=idx[np.argsort(ac[idx])[::-1]]; got=[]
    for i in top:
        if all(abs(bpms[i]-g)>6 for g in got): got.append(bpms[i])
        if len(got)==4: break
    print(n,[round(g,1) for g in got])
