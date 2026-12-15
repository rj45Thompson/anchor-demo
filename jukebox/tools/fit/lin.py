import numpy as np, json, sys, pickle
from scipy.signal import fftconvolve
import align as A
def linscore(Q,R):
    # Q 12xq, R 12xr -> score per offset (mean cos over sung frames)
    n=max(1,(Q.sum(0)>0).sum()); s=0
    for c in range(12): s=s+fftconvolve(R[c],Q[c][::-1],mode='valid')
    return s/n
def run(name):
    j=json.load(open(A.J+name+'.json')); x=np.load(name+'.npy'); R0,_,_=A.chroma_rec(x)
    res=[]
    for bpm in 45*1.012**np.arange(0,int(np.log(250/45)/np.log(1.012))):
        Q,spb=A.chroma_chart(j,bpm)
        if Q.shape[1]>=R0.shape[1]: continue
        for k in range(12):
            s=linscore(Q,np.roll(R0,k,axis=0)); o=s.argmax(); res.append((s[o],bpm,k,o))
    res.sort(reverse=True); 
    print(name,[(round(a,3),round(b,1),k,round(o*A.HOP/A.SR,2)) for a,b,k,o in res[:6]],flush=True)
    pickle.dump(res[:50],open(name+'.lin.pkl','wb'))
if __name__=='__main__': run(sys.argv[1])
