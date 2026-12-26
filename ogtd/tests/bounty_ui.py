# The boss bounty burst (guided game): when a boss falls, coins burst from her, "+100" flies to the GOLD counter in about a second, the bank's coin sound plays, exactly once.
#   py -3 ogtd/tests/bounty_ui.py          stills: ogtd_after_bounty_{upright,landscape}.png
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for W,H,fmt in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        base=pg.url.replace('coop.html','')
        pg.goto(base+'?test=1&wave=10',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1200)
        pg.evaluate("window.__bf=0;new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.classList&&n.classList.contains('bountyfly'))window.__bf++}).observe(document.body,{childList:true});(()=>{__ogtd.g.timer=0.2})()")
        boss=None
        for i in range(160):
            boss=pg.evaluate("(()=>{const c=__ogtd.g.creeps.find(c=>c.rank==='boss'&&c.hp>0);return c?c.id:null})()")
            if boss: break
            pg.wait_for_timeout(250)
        ok(f'{fmt}: the wave-10 boss is on the road',boss is not None)
        pg.wait_for_timeout(1500)
        before=pg.evaluate("__ogtd.g.gold");s0=len(pg.evaluate("__ogtd.sounds.map(x=>x[0])"))
        pg.evaluate("(id)=>{const g=__ogtd.g,c=g.creeps.find(q=>q.id===id);__ogtd.S.hurt(g,c,1e9,'composite',null)}",boss)
        pg.wait_for_timeout(450)
        st=pg.evaluate("({fly:[...document.querySelectorAll('.bountyfly')].map(e=>e.textContent),coins:__ogtd.view.fx.filter(f=>f.k==='coin').length,gold:__ogtd.g.gold,snd:__ogtd.sounds.map(x=>x[0]).slice(-12)})")
        ok(f'{fmt}: "+100" is flying ({st["fly"]}) and the coins burst ({st["coins"]} coin sprites)',st['fly']==['+100'] and st['coins']>=10)
        ok(f'{fmt}: the gold counter got the 100 ({before} -> {st["gold"]}) and the bank coin sound played ({st["snd"]})',st['gold']-before>=100 and any('coin' in x for x in st['snd']))
        pg.screenshot(path=OUT+f'ogtd_after_bounty_{fmt}.png')
        pg.wait_for_timeout(1700)
        end=pg.evaluate("({left:document.querySelectorAll('.bountyfly').length,made:window.__bf})")
        ok(f'{fmt}: the text is gone after about a second and exactly one was made ({end})',end['left']==0 and end['made']==1)
        ok(f'{fmt}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS bounty')
