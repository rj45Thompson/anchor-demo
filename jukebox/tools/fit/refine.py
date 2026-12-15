import numpy as np, json, sys, pickle
import align as A, tempo as T
FR=A.HOP/A.SR
def banded(Q,R,o0,bpm_ratio=1.0,band=24):
    # DTW with query frame i expected at recording frame o0+i; allow +-band frames (1.2 s)
    q=Q.shape[1]; r=R.shape[1]; qs=Q.sum(0)>0
    cost=np.where(qs[:,None],1-(Q.T@R),0.5)
    cols=np.arange(r)
    for i in range(q):
        cost[i,np.abs(cols-(o0+i))>band]+=5
    INF=1e9; D=np.full((q,r),INF); B=np.zeros((q,r),np.int8)
    D[0]=cost[0]
    for i in range(1,q):
        a=np.full(r,INF); a[1:]=D[i-1][:-1]
        b=np.full(r,INF); b[2:]=D[i-1][:-2]
        c=np.full(r,INF)
        if i>=2: c[1:]=D[i-2][:-1]
        st=np.stack([a,b+A.PEN,c+A.PEN]); k=st.argmin(0)
        D[i]=st[k,cols]+cost[i]; B[i]=k
    # end near expected
    e0=min(r-1,o0+q-1); lo=max(0,e0-band); end=lo+D[-1,lo:e0+band+1].argmin()
    return D,B,end
def onset_hit(j,anchors,oenv,dt,tol=0.06):
    # chart note onsets -> seconds via anchors; hit if recording onset peak within tol
    b=np.array([a[0] for a in anchors]); t=np.array([a[1] for a in anchors])
    notes=[n[0] for l in j['lines'] for n in l['notes']]
    ts=np.interp(notes,b,t); pk=np.nonzero((oenv>np.percentile(oenv,75))&(oenv>=np.roll(oenv,1))&(oenv>=np.roll(oenv,-1)))[0]*dt
    def rate(ts): 
        return np.mean([np.min(np.abs(pk-x))<=tol for x in ts])
    base=np.mean([rate(ts+d) for d in (0.11,0.17,0.23,-0.11,-0.17,-0.23)])
    return rate(ts),base
def anchors_from_path(p,spb,step=4,total=None):
    # path list of (qframe, rframe); map chart beat -> seconds
    qi=np.array([a for a,_ in p]); ri=np.array([b for _,b in p])*FR
    beats=qi*FR/spb
    out=[]; endb=beats.max()
    for bt in np.arange(0,endb+0.01,step):
        out.append([float(bt),float(np.interp(bt,beats,ri))])
    out=[out[0]]+[a for a in out[1:]]
    # strictly rising
    ok=[out[0]]
    for a in out[1:]:
        if a[1]>ok[-1][1]+0.05: ok.append(a)
    return ok
def run(name):
    j=json.load(open(A.J+name+'.json')); x=np.load(name+'.npy'); R0,_,_=A.chroma_rec(x)
    oenv,dt=T.onset_env(x)
    lin=pickle.load(open(name+'.lin.pkl','rb'))
    cands=[]; allc=[]
    for s,bpm,k,o in lin:
        if all(abs(o-c[3])>25 or c[2]!=k for c in cands): cands.append((s,bpm,k,o))
        if len(cands)==3: break
    best=None
    for s,bpm,k,o in cands:
        Q,spb=A.chroma_chart(j,bpm); R=np.roll(R0,k,axis=0)
        D,B,end=banded(Q,R,o)
        p=A.path(D,B,end); sc=D[-1,end]/Q.shape[1]
        anc=anchors_from_path(p,spb)
        hit,base=onset_hit(j,anc,oenv,dt)
        print(name,'cand bpm %.1f key %d start %.2fs end %.2fs lin %.3f dtw %.3f onsethit %.2f (chance %.2f)'%(bpm,k,anc[0][1],anc[-1][1],s,sc,hit,base),flush=True)
        allc.append((anc,k,sc,bpm,s,p,spb)); q=hit-base-sc
        if best is None or q>best[0]: best=(q,anc,k,hit,base,sc,bpm)
    pickle.dump(allc,open(name+".all.pkl","wb"))
if __name__=='__main__': run(sys.argv[1])
