# 200 seeded random taps over the whole screen in every phase of a solo game (the opening, building, a wave running, between waves, paused, game over),
# upright 390x844 and landscape 915x412, with zero page errors. A share of the taps lands near the start of the road.   py -3 ogtd/tests/random_taps.py
import sys,os,random;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
N=int(os.environ.get('TAPS','200'))
def taps(pg,rng,W,H,label):
    near=pg.evaluate("(()=>{const v=__ogtd.view,b=__ogtd.g.board,l=b.legs[0],out=[];for(let d=0;d<=l.len*0.6;d+=40){const k=d/l.len;const [x,y]=v.screen(l.ax+(l.bx-l.ax)*k,l.ay+(l.by-l.ay)*k);out.push([x,y])}return out})()")
    for i in range(N):
        if i%5<2 and near: x,y=random.Random(rng.random()).choice(near);x+=rng.uniform(-60,60);y+=rng.uniform(-60,60)
        else: x,y=rng.uniform(0,W-1),rng.uniform(0,H-1)
        x=max(0,min(W-1,x));y=max(0,min(H-1,y))
        try:
            pg.touchscreen.tap(x,y)                                   # a finger: touch pointer events
            r=rng.random()
            if r<0.15: pg.touchscreen.tap(x,y)                        # a double tap on the same spot
            elif r<0.55:                                              # then a tap on a button of the sheet / menu, if one is up
                b=pg.evaluate("(()=>{const bs=[...document.querySelectorAll('#sheet button, #sheet .btn, .modal button')].filter(e=>e.offsetParent&&!e.disabled);if(!bs.length)return null;const e=bs[Math.floor(Math.random()*bs.length)],r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
                if b:
                    pg.touchscreen.tap(*b)
                    if rng.random()<0.4: pg.touchscreen.tap(*b)       # and again, fast
        except Exception: pass
        if i%25==24: pg.wait_for_timeout(40)
    pg.wait_for_timeout(200)
    ok(f'{label}: {N} random taps, no page errors',not pg.errs,pg.errs[:2])
    pg.errs.clear()
PH={
 'the opening':"(()=>{})()",
 'building (break, a few towers)':"(()=>{const g=__ogtd.g;g.gold=5000;for(const [x,y] of [[3,6],[5,8],[2,10]])__ogtd.cmd({c:'build',type:'ARCHER',cx:x,cy:y});g.timer=60})()",
 'a wave running':"(()=>{const g=__ogtd.g;g.lives=9999;g.timer=0;})()",
 'between waves':"(()=>{const g=__ogtd.g;g.lives=9999;g.creeps.length=0;g.live={};g.phase='break';g.timer=40})()",
 'game over':"(()=>{const g=__ogtd.g;g.lives=0;g.phase='lost'})()",
}
for W,H,tag in ((390,844,'upright 390x844'),(915,412,'landscape 915x412')):
    if os.environ.get('ONLY') and os.environ['ONLY'] not in tag: continue            # ONLY=upright or ONLY=landscape: half a run, for the 10-minute browser turns
    with coop(W,H,True) as pg:
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(900);rng=random.Random(11)
        for name,js in PH.items():
            pg.evaluate(js);pg.wait_for_timeout(600 if name!='a wave running' else 3500)
            taps(pg,rng,W,H,f'{tag} / {name}')
            if name=='a wave running':
                pass
        # paused: Escape opens the pause menu on a fresh game
    with coop(W,H,True) as pg:
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(900);pg.click('#bMenu');pg.wait_for_timeout(400)
        ok(f'{tag}: the pause menu is up',pg.evaluate("!!document.querySelector('.modal')"))
        taps(pg,random.Random(5),W,H,f'{tag} / paused')
if bad: print('FAILED',bad);sys.exit(1)
print('PASS random taps')
