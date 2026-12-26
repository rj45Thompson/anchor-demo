# Stills for the producer: every tower level side by side (outline per upgrade) and the wave sign panel, upright and landscape.
#   py -3 ogtd/tests/stills_rows.py before|after        -> games-polish/for-rj/ogtd_<tag>_towers_<fmt>.png, ogtd_<tag>_sign_<fmt>_*.png
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
TAG=sys.argv[1] if len(sys.argv)>1 else 'after'
LINEUP=['ARCHER','FIRE ARCHER','CANNON','FIRE CANNON','FIRE 1','FIRE 2','FIRE 3','FIRE PURE','FIRE+WATER 1','FIRE+WATER 2','FIRE+WATER 3']
for W,H,fmt in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(1200)
        pg.evaluate("(()=>{__ogtd.closeModal();const g=__ogtd.g;g.gold=9999;g.lives=60;for(const e in g.elem)g.elem[e]=3;g.timer=99;})()")
        t=pg.evaluate("__ogtd.tapTargets()")
        cells=[c for c in t['cells'] if c['hit'] and 140<c['y']<t['h']-150]
        chosen=[]
        for c in sorted(cells,key=lambda c:((c['cx']*7+c['cy']*13)%11,c['cy'])):       # spread over the field, at least 3 squares between towers
            if all(max(abs(c['cx']-d['cx']),abs(c['cy']-d['cy']))>=3 for d in chosen): chosen.append(c)
        pg.evaluate("(()=>{__ogtd.view.hintSpot=null})()")
        for typ,c in zip(LINEUP,chosen):
            ok=pg.evaluate(f"(()=>{{const S=__ogtd.S,g=__ogtd.g;try{{const t=S.makeTower(g,{typ!r},{c['cx']},{c['cy']});if(t){{t.busy=0;g.towers.push(t)}}return !!t}}catch(e){{return String(e)}}}})()")
            if ok is not True: print('could not place',typ,ok)
        pg.wait_for_timeout(2500);pg.screenshot(path=OUT+f'ogtd_{TAG}_towers_{fmt}.png')
        # a level-3 tower on the top row (a player can build there): the gauges over it fade
        pg.evaluate("(()=>{const S=__ogtd.S,g=__ogtd.g;g.towers.length=0;for(const [typ,cx] of [['FIRE 3',2],['FIRE 2',5],['FIRE+WATER 3',7]]){const t=S.makeTower(g,typ,cx,0);t.busy=0;g.towers.push(t)}})()");pg.wait_for_timeout(1500)
        pg.screenshot(path=OUT+f'ogtd_{TAG}_toprow_{fmt}.png')
        # a wave plate while a sheet is open (held back) and right after it closes (shown); the level numbers are on the towers
        pg.evaluate("(()=>{const S=__ogtd.S,g=__ogtd.g;g.towers.length=0;for(const [typ,cx,cy] of [['ARCHER',3,5],['FIRE ARCHER',5,8],['FIRE 2',2,10],['FIRE 3',6,11]]){const t=S.makeTower(g,typ,cx,cy);t.busy=0;g.towers.push(t)}g.creeps.length=0;g.live={};g.wave=6;g.phase='break';g.timer=40;g.choice=null;__ogtd.closeModal()})()");pg.wait_for_timeout(800)
        gc=pg.evaluate("__ogtd.tapTargets().good[0]");pg.touchscreen.tap(gc['x'],gc['y']);pg.wait_for_timeout(500)
        pg.evaluate("(()=>{__ogtd.g.timer=0.1})()");pg.wait_for_timeout(1200);pg.screenshot(path=OUT+f'ogtd_{TAG}_plate_held_{fmt}.png')
        pg.keyboard.press('Escape');pg.wait_for_timeout(450);pg.screenshot(path=OUT+f'ogtd_{TAG}_plate_shown_{fmt}.png')
        # the wave sign: a normal wave, a twist wave, a thief wave, a boss wave
        for n,name in ((4,'runnerrush'),(6,'normal'),(9,'bossnext')):
            pg.evaluate(f"(()=>{{const g=__ogtd.g;g.towers.length=0;g.creeps.length=0;g.live={{}};g.wave={n-1};g.phase='break';g.timer=20;__ogtd.closeModal();g.choice=null}})()");pg.wait_for_timeout(1500)
            box=pg.evaluate("(()=>{const e=document.getElementById('next');const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
            pg.screenshot(path=OUT+f'ogtd_{TAG}_sign_{fmt}_{name}.png',clip={'x':max(0,box[0]-4),'y':max(0,box[1]-4),'width':min(W,box[2]+8),'height':box[3]+130})
        # tap the panel (after: it opens the details), shot again
        try:
            pg.click('#nextInfo',timeout=2000);pg.wait_for_timeout(600);pg.screenshot(path=OUT+f'ogtd_{TAG}_sign_{fmt}_tapped.png',clip={'x':0,'y':0,'width':W,'height':min(H,300)})
        except Exception as e: print('tap on the panel:',str(e)[:60])
print('DONE stills',TAG)
