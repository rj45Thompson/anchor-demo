# The wave banner is a thin strip BELOW the top bar: at wave start it never touches the HUD boxes (lives, gold, wave, buttons, seat panels) or the road, in
# solo and in co-op, on a normal wave and on a boss wave, at four viewports.   PYTHONIOENCODING=utf8 py -3 ogtd/tests/banner_strip.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
GEOM="""(hudSel,view,board)=>{
  const b=document.querySelector('.wbanner');if(!b)return null;const r=b.getBoundingClientRect();
  const hud=[...document.querySelectorAll(hudSel)].filter(e=>e.offsetParent!==null||getComputedStyle(e).position==='fixed').map(e=>e.getBoundingClientRect()).filter(q=>q.width>0&&q.height>0&&q.top<innerHeight*0.45);
  const v=view(),bd=board(),pts=[];for(const l of bd.legs)for(let d=0;d<=l.len;d+=20){const k=d/l.len;pts.push(v.screen(l.ax+(l.bx-l.ax)*k,l.ay+(l.by-l.ay)*k))}
  const hudHit=hud.filter(q=>r.left<q.right-0.5&&r.right>q.left+0.5&&r.top<q.bottom-0.5&&r.bottom>q.top+0.5).map(q=>[Math.round(q.left),Math.round(q.top),Math.round(q.right),Math.round(q.bottom)]);
  const lane=pts.filter(([x,y])=>x>r.left-22&&x<r.right+22&&y>r.top-22&&y<r.bottom+22).length;
  const hb=hud.length?Math.max(...hud.filter(q=>q.left<r.right&&q.right>r.left).map(q=>q.bottom),0):0;
  return {box:[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)],h:Math.round(r.height),hudHit,lane,belowBar:r.top>=hb-0.5,inside:r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,font:Math.min(...[...b.querySelectorAll('.wn,.wt')].map(e=>parseFloat(getComputedStyle(e).fontSize)))}}"""
def start_coop(pg):
    pg.click('#bStart');pg.wait_for_timeout(900)
SIZES=((915,412,True),(844,390,True),(390,844,True),(1280,720,False))
if os.environ.get('ONLY'): SIZES=tuple(z for z in SIZES if f'{z[0]}x{z[1]}'==os.environ['ONLY'])      # one viewport per run keeps a browser turn short
for W,H,m in SIZES:
    for wave,label in ((8,'normal wave'),(10,'boss wave')):
        with coop(W,H,m) as pg:
            start_coop(pg)
            pg.evaluate(f"(()=>{{const g=__coop.c.g;g.lives=9999;g.wave={wave-1};g.phase='break';g.timer=0;g.interest.on=false}})()");pg.wait_for_timeout(650)
            r=pg.evaluate(GEOM,["#cstats, #cseats .cp, #cbar .btn, #bPause","()=>__coop.view","()=>__coop.c.g.board"]) if False else pg.evaluate("(a)=>("+GEOM+")(a[0],eval(a[1]),eval(a[2]))",["#cstats, #cseats .cp, #cbar .btn, #bPause","()=>__coop.view","()=>__coop.c.g.board"])
            ok(f'co-op {W}x{H} {label}: the banner strip is up',r is not None)
            if r:
                if wave==10: ok(f'co-op {W}x{H}: the boss warning strip is up (BOSS INCOMING with the boss name)',pg.evaluate("(()=>{const b=document.querySelector('.wbanner.bosswarn');return !!b&&/Boss incoming/i.test(b.innerText)&&/Gorgon/.test(b.innerText)})()"))
                ok(f'co-op {W}x{H} {label}: it does not touch the HUD boxes',not r['hudHit'],r['hudHit'])
                ok(f'co-op {W}x{H} {label}: it does not cover the road',r['lane']==0,r['lane'])
                ok(f'co-op {W}x{H} {label}: below the top bar, on screen, a strip (<= 48 px high, text >= 14 px)',r['belowBar'] and r['inside'] and r['h']<=48 and r['font']>=14,r)
                if W==915 and wave==10: pg.screenshot(path=f'{SHOTS}/ogtd_banner_strip_coop_{W}x{H}_{label.split()[0]}.png')
            pg.wait_for_timeout(2300 if wave!=10 else 3400);ok(f'co-op {W}x{H} {label}: gone after about 2.2 s (the boss warning 3 s)',pg.evaluate("!document.querySelector('.wbanner')"))
            ok(f'co-op {W}x{H} {label}: no page errors',not pg.errs,pg.errs[:2])
    with coop(W,H,m) as pg:       # solo
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(1200)
        pg.click('text=Play solo');pg.wait_for_timeout(900)
        pg.evaluate("(()=>{const g=__ogtd.g;g.lives=9999;g.wave=9;g.phase='break';g.timer=0;g.interest.on=false})()");pg.wait_for_timeout(650)
        r=pg.evaluate("(a)=>("+GEOM+")(a[0],eval(a[1]),eval(a[2]))",["#hud > *","()=>__ogtd.view","()=>__ogtd.g.board"])
        ok(f'solo {W}x{H} boss wave: the banner strip is up',r is not None)
        if r:
            ok(f'solo {W}x{H}: the boss warning strip is up',pg.evaluate("!!document.querySelector('.wbanner.bosswarn')"))
            ok(f'solo {W}x{H}: it does not touch the HUD boxes',not r['hudHit'],r['hudHit'])
            ok(f'solo {W}x{H}: it does not cover the road',r['lane']==0,r['lane'])
            ok(f'solo {W}x{H}: below the top bar, on screen, a strip',r['belowBar'] and r['inside'] and r['h']<=48 and r['font']>=14,r)
            pg.screenshot(path=f'{SHOTS}/ogtd_banner_strip_solo_{W}x{H}.png')
        ok(f'solo {W}x{H}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS banner strip')
