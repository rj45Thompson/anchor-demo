# Frame-time A/B for the sparkles: 915x412 touch (the phone path), 4 seats, wave 20 staged like coop_wave; sparkles ON / OFF alternating 4 times each.
# Per block (6 s of real requestAnimationFrame intervals after a 1.5 s warm-up): p50 / p95 / max.   py -3 ogtd/tests/sparkle_ab.py
import sys,os,json,statistics;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
STAGE=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'coop_wave.py'),encoding='utf8').read().split('STAGE="""')[1].split('"""')[0]
MEAS="""(ms)=>new Promise(res=>{const d=[];let l=performance.now();const f=t=>{d.push(t-l);l=t;if(performance.now()-window.__t0<ms)requestAnimationFrame(f);else{d.shift();d.sort((a,b)=>a-b);res({p50:d[d>>1],p95:d[Math.floor(d.length*.95)],max:d[d.length-1],n:d.length,sparks:__coop.view.sparkCount||0,creeps:__coop.c.g.creeps.length})}};window.__t0=performance.now();requestAnimationFrame(f)})"""
with coop(915,412,True) as pg:
    pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(150)
    for i in range(3): pg.evaluate(f"window.__pads[{i}]={{down:[0]}}");pg.wait_for_timeout(120);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(120)
    pg.click('#bJoinScreen');pg.wait_for_timeout(300);pg.click('#bStart');pg.wait_for_timeout(900)
    pg.evaluate(STAGE,{'wave':20,'towers':16});pg.wait_for_timeout(3000)
    rows=[]
    for k in range(8):
        on=(k%2==0)
        pg.evaluate(f"__coop.view.noSparkles={'false' if on else 'true'}")
        pg.evaluate("(()=>{const g=__coop.c.g;g.lives=99999;if(!g.creeps.length&&g.phase==='break')g.timer=0})()")
        pg.wait_for_timeout(1500)
        r=pg.evaluate(MEAS,6000);r['mode']='ON' if on else 'OFF';rows.append(r)
        print(f"block {k+1} sparkles {r['mode']:<3}  p50 {r['p50']:.1f}  p95 {r['p95']:.1f}  max {r['max']:.1f} ms  ({r['n']} frames, sparks on screen {r['sparks']}, creeps {r['creeps']})")
    on=[r for r in rows if r['mode']=='ON'];off=[r for r in rows if r['mode']=='OFF']
    d95=[a['p95']-b['p95'] for a,b in zip(on,off)];d50=[a['p50']-b['p50'] for a,b in zip(on,off)]
    print(f"pairs ON-OFF p95 diff {[round(x,2) for x in d95]}  median {statistics.median(d95):.2f} ms; p50 diff median {statistics.median(d50):.2f} ms")
