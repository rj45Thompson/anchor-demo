# combine several votes-sim batches (each its own seeds) into one table and judge it at the real limits: every twist <= 2x baseline, EXPLODES >= 25% of baseline
import sys,json
files=sys.argv[1:];tot={}
for f in files:
    d=json.load(open(f))
    for c,v in d.items():
        t=tot.setdefault(c,{'n':0,'deaths':0,'lives':0.0,'t':0.0,'cash':0.0})
        t['n']+=v['n'];t['deaths']+=v['death']*v['n'];t['lives']+=v['lives']*v['n'];t['t']+=v['t']*v['n'];t['cash']+=v['cash']*v['n']
print('| condition | matches | death rate | lives lost / match | mean s | mean cash |\n|---|---|---|---|---|---|')
R={}
for c,t in tot.items():
    n=t['n'];R[c]=(t['deaths']/n,t['lives']/n);print(f"| {c} | {n} | {R[c][0]:.3f} | {R[c][1]:.2f} | {t['t']/n:.1f} | {t['cash']/n:.0f} |")
base=R['base'];bad=[]
for c in R:
    if c=='base':continue
    if R[c][0]>2*base[0] or R[c][1]>2*base[1]: bad.append(f'{c} over 2x baseline')
if R['boom'][0]<.25*base[0]: bad.append(f"boom {R['boom'][0]:.3f} < 25% of baseline {base[0]:.3f}")
print('FAILED',bad) if bad else print('PASS votes aggregate (limits: <=2x baseline, EXPLODES >=25%)')
sys.exit(1 if bad else 0)
