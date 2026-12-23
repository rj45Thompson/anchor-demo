# Boss strip layout checks: co-op with 4 seats at 915x412 (left button column + 4 player panels) and a solo phone-size picture.   py -3 ogtd/tests/bosswarn_layouts.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
GEO="""(sel,view,board)=>{const b=document.querySelector('.wbanner.bosswarn');if(!b)return null;const r=b.getBoundingClientRect();
 const boxes=[...document.querySelectorAll(sel)].map(e=>({id:e.id||e.className.toString().slice(0,14),r:e.getBoundingClientRect()})).filter(o=>o.r.width>0);
 const v=eval(view)(),bd=eval(board)(),pts=[];for(const l of bd.legs)for(let d=0;d<=l.len;d+=20){const k=d/l.len;pts.push(v.screen(l.ax+(l.bx-l.ax)*k,l.ay+(l.by-l.ay)*k))}
 const hit=boxes.filter(o=>r.left<o.r.right-.5&&r.right>o.r.left+.5&&r.top<o.r.bottom-.5&&r.bottom>o.r.top+.5).map(o=>o.id);
 const road=pts.filter(([x,y])=>x>r.left-22&&x<r.right+22&&y>r.top-22&&y<r.bottom+22).length;
 const w=(s)=>{const e=document.querySelector(s);return e?Math.round(e.getBoundingClientRect().width):0};
 return {strip:[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)],hit,road,text:b.innerText.replace(/\\n/g,' '),W:innerWidth,leftCol:w('#cbar'),rightCol:w('#cseats'),stats:[Math.round(document.querySelector('#cstats, #hud')?.getBoundingClientRect().bottom||0)]}}"""
with coop(915,412,True) as pg:
    pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(150)
    for i in range(3): pg.evaluate(f"window.__pads[{i}]={{down:[0]}}");pg.wait_for_timeout(120);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(120)
    pg.click('#bJoinScreen');pg.wait_for_function('__coop.seats.length===4',timeout=5000);pg.click('#bStart');pg.wait_for_timeout(900)
    pg.evaluate("(()=>{const g=__coop.c.g;g.lives=g.startLives=99999;g.wave=9;g.phase='break';g.timer=0})()");pg.wait_for_selector('.wbanner.bosswarn',timeout=15000);pg.wait_for_timeout(500)
    r=pg.evaluate("(a)=>("+GEO+")(a[0],a[1],a[2])",["#cstats, #cstats *, #cseats .cp, #cbar .btn, #bPause","()=>__coop.view","()=>__coop.c.g.board"])
    print('4 seats 915x412:',r)
    ok('co-op 4 seats: the boss strip touches no HUD box (lives, gold, wave, left buttons, the four player panels)',r and not r['hit'],r and r['hit'])
    ok('co-op 4 seats: and not the road',r and r['road']==0,r and r['road'])
    pg.screenshot(path=SHOTS+'/ogtd_bossWarn_coop4.png')
    print(f"left column {r['leftCol']} px + player panels {r['rightCol']} px of {r['W']} px = {round((r['leftCol']+r['rightCol'])/r['W']*100)}% of the width")
with coop(915,412,True) as pg:
    pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
    pg.click('text=Play solo');pg.wait_for_timeout(900)
    pg.evaluate("(()=>{const g=__ogtd.g;g.lives=g.startLives=99999;g.wave=9;g.phase='break';g.timer=0})()");pg.wait_for_selector('.wbanner.bosswarn',timeout=15000);pg.wait_for_timeout(500)
    r=pg.evaluate("(a)=>("+GEO+")(a[0],a[1],a[2])",["#hud > *, #hud *","()=>__ogtd.view","()=>__ogtd.g.board"])
    print('solo 915x412:',r)
    ok('solo: the boss strip touches no HUD box and not the road',r and not r['hit'] and r['road']==0,r)
    pg.screenshot(path=SHOTS+'/ogtd_bossWarn_solo.png')
if bad: print('FAILED',bad);sys.exit(1)
print('PASS boss strip layouts')
