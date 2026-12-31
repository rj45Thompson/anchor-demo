"""Turns the ways the bots walked in test matches into the arena's way map: python mkroute.py <tracks.json> <out.json>"""
import json,sys,math,collections
T=json.load(open(sys.argv[1]));CX,CZ=96,64
key=lambda p:(round(p[0]/CX),round(p[1]/CX),round(p[2]/CZ))
N=collections.defaultdict(lambda:[0,0,0,0,0]);E=collections.defaultdict(list)
for t in T:
    last=None;at=0
    for i,p in enumerate(t):
        k=key(p);n=N[k]
        for j in range(3):n[j]+=p[j]
        n[3]+=p[3];n[4]+=1
        if k!=last:
            if last is not None and i-at<60:E[last,k].append(i-at)
            last=k;at=i
E={e:sum(v)/len(v) for e,v in E.items() if len(v)>=2}
flags=[(-3264,-128,96),(576,-128,96)]
near=lambda f:min({k for e in E for k in e},key=lambda k:math.dist([N[k][j]/N[k][4] for j in range(3)],f))
S=near(flags[1])
def reach(s,rev):
    adj=collections.defaultdict(list)
    for a,b in E: adj[b if rev else a].append(a if rev else b)
    seen={s};q=[s]
    while q:
        for y in adj[q.pop()]:
            if y not in seen:seen.add(y);q.append(y)
    return seen
ok=reach(S,True)&reach(S,False)   # only places you can both come to and leave
ids={k:i for i,k in enumerate(sorted(ok))}
nodes=[[round(N[k][0]/N[k][4]),round(N[k][1]/N[k][4]),round(N[k][2]/N[k][4]),int(N[k][3]*2>N[k][4])] for k in sorted(ok)]
edges=[[ids[a],ids[b],max(1,round(c))] for (a,b),c in E.items() if a in ids and b in ids]
out={'nodes':sum(nodes,[]),'edges':sum(edges,[])}
json.dump(out,open(sys.argv[2],'w'),separators=(',',':'))
print([min(math.dist(n[:3],f) for n in nodes) for f in flags]);print(len(nodes),'nodes',len(edges),'edges',len(json.dumps(out)),'bytes')
