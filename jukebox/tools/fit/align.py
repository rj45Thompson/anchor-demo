import numpy as np, json, sys
from scipy.signal import stft
PEN=0.12
SR=32000; NF=4096; HOP=1600  # 50 ms frames
J='D:/code/anchor-demo-hjuke/jukebox/songs/duet/'
def chroma_rec(x):
    f,t,Z=stft(x,SR,nperseg=NF,noverlap=NF-HOP,boundary=None,padded=False)
    S=np.abs(Z)**2; sel=(f>=110)&(f<=1800)
    w=np.zeros(12); C=np.zeros((12,S.shape[1]))
    midi=69+12*np.log2(f[sel]/440.0); pc=np.round(midi).astype(int)%12
    Ss=np.log1p(30*S[sel]/S[sel].max())
    for k in range(12): C[k]=Ss[pc==k].sum(0)
    C/= (np.linalg.norm(C,axis=0,keepdims=True)+1e-9)
    t0=(NF/2)/SR
    return C, t+0 , Ss
def chroma_chart(j,bpm=None):
    bpm=bpm or j['bpm']; spb=60/bpm
    n=[x for l in j['lines'] for x in l['notes']]; endb=max(a[0]+a[1] for a in n)
    nf=int(endb*spb*SR/HOP)+1; C=np.zeros((12,nf)); 
    for b,l,m,_ in n:
        i0=int(b*spb*SR/HOP); i1=max(i0+1,int((b+l)*spb*SR/HOP))
        C[m%12,i0:i1]=1
    return C,spb
def dtw(Q,R):
    # subsequence DTW, steps (1,1),(1,2),(2,1) cost = 1-cos; silent query frames cost 0.5
    q=Q.shape[1]; r=R.shape[1]
    qs=Q.sum(0)>0
    cost=np.where(qs[:,None], 1-(Q.T@R), 0.5)   # q x r
    INF=1e9
    D=np.full((q,r),INF); B=np.zeros((q,r),np.int8)
    D[0]=cost[0]
    for i in range(1,q):
        c1=D[i-1]                        # (1,1): from (i-1,j-1)
        a=np.full(r,INF); a[1:]=c1[:-1]
        b=np.full(r,INF); b[2:]=c1[:-2]  # (1,2) recording advances 2 per query frame
        c=np.full(r,INF)
        if i>=2: c[1:]=D[i-2][:-1]       # (2,1)
        st=np.stack([a,b+PEN,c+PEN]); k=st.argmin(0)
        D[i]=st[k,np.arange(r)]+cost[i]; B[i]=k
    return D,B
def path(D,B,j):
    i=D.shape[0]-1; p=[(i,j)]
    while i>0:
        k=B[i,j]
        if k==0: i,j=i-1,j-1
        elif k==1: i,j=i-1,j-2
        else: i,j=i-2,j-1
        p.append((i,j))
    return p[::-1]
def align(name):
    j=json.load(open(J+name+'.json'))
    x=np.load(name+'.npy'); R0,_,_=chroma_rec(x)
    best=None; res=[]
    for bpm in 60*1.07**np.arange(0,22):
        Q,spb=chroma_chart(j,bpm)
        for k in range(12):
            R=np.roll(R0,k,axis=0)
            D,B=dtw(Q,R); end=D[-1].argmin(); sc=D[-1,end]/Q.shape[1]
            res.append((sc,bpm,k))
            if best is None or sc<best[0]: best=(sc,k,end,D,B,bpm,spb)
    sc,k,end,D,B,bpm,spb=best; p=path(D,B,end)
    res.sort(); print(name,'top5',[(round(a,3),round(b),c) for a,b,c in res[:5]])
    return j,k,sc,p,x,spb,bpm
if __name__=='__main__':
    import pickle
    n=sys.argv[1]; r=align(n); pickle.dump(r,open(n+'.pkl','wb'))
    j,k,sc,p,x,spb,bpm=r; print('bpm',bpm,'best shift',k,'score',sc,'start',p[0][1]*HOP/SR,'end',p[-1][1]*HOP/SR)
