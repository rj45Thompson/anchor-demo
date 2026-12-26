# Sideways, no message box ever sits over the road during a boss wave: samples every 200 ms over a whole wave 10 and wave 20 (good set), 844x390 and 915x412.
# Message boxes = .wbanner (wave plates, boss warning, thief alert, "It got through" hint) and the toast. The flying "+100" bounty text and the red frame are effects, not messages.
#   py -3 ogtd/tests/edge_msgs.py
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
HINTS=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
SAMPLE=r"""(()=>{const v=__ogtd.view,g=__ogtd.g,b=g.board,cv=v.canvas.getBoundingClientRect();
 const cells=b.path.map(s=>{const [c,r]=s.split(',').map(Number);const xs=[],ys=[];for(const [dx,dy] of [[0,0],[1,0],[1,1],[0,1]]){const [px,py]=v.screen((c+dx)*b.tile,(r+dy)*b.tile,0);xs.push(cv.left+px);ys.push(cv.top+py)}return {l:Math.min(...xs),r:Math.max(...xs),t:Math.min(...ys),b:Math.max(...ys)}});
 const boxes=[];for(const e of document.querySelectorAll('.wbanner')){const r=e.getBoundingClientRect();boxes.push({k:'banner '+(e.className.replace('wbanner','').trim()),t:e.innerText.replace(/\n/g,' / '),l:r.left,r:r.right,tp:r.top,b:r.bottom})}
 const t=document.getElementById('toast');if(t&&getComputedStyle(t).opacity>0.05){const r=t.getBoundingClientRect();boxes.push({k:'toast',t:t.textContent,l:r.left,r:r.right,tp:r.top,b:r.bottom})}
 const hits=[];for(const m of boxes)for(const c of cells)if(m.l<c.r&&m.r>c.l&&m.tp<c.b&&m.b>c.t){hits.push([m.k,m.t,'box',Math.round(m.l),Math.round(m.tp),Math.round(m.r),Math.round(m.b),'cell',Math.round(c.l),Math.round(c.t),Math.round(c.r),Math.round(c.b)]);break}
 return {boxes:boxes.map(m=>m.k+': '+m.t),hits,bounty:document.querySelectorAll('.bountyfly').length,boss:g.creeps.some(c=>c.rank==='boss'&&c.hp>0),wave:g.wave}})()"""
for W,H in ((844,390),(915,412)):
    with coop(W,H,True) as pg:
        base=pg.url.replace('coop.html','')
        for n in (10,20):
            pg.goto(base+f'?test=1&wave={n}&set=good',wait_until='domcontentloaded',timeout=120000)
            try: pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000)
            except Exception as ex: print('PAGE NOT READY',W,H,n,pg.errs[:3]);raise;pg.wait_for_timeout(1000)
            pg.evaluate("(()=>{__ogtd.g.timer=0.2})()")
            seen=set();hits=[];samples=0;boss_seen=False;poked=0;shot=False
            for i in range(300):
                pg.wait_for_timeout(200)
                st=pg.evaluate(SAMPLE);samples+=1
                for b in st['boxes']: seen.add(b.split(':')[0].split(' ')[0]+':'+b.split(':')[1][:24])
                hits+=st['hits']
                boss_seen=boss_seen or st['boss']
                if i==15 and poked<1:        # push one enemy through (a leak, the hint and the red flash on LIVES) and ask for a toast, in the middle of the fight
                    pg.evaluate("(()=>{const g=__ogtd.g,c=g.creeps.find(q=>q.rank!=='boss'&&q.hp>0);if(c)c.d=g.board.length-5;__ogtd.cmd({c:'build',type:'ARCHER',cx:1,cy:0})})()");poked=1
                if not shot and any('hintbar' in b for b in st['boxes']):
                    pg.screenshot(path=OUT+f'ogtd_after_edge_msg_{W}x{H}_wave{n}.png');shot=True
                if boss_seen and not st['boss'] and i>25: break
            ok(f'{W}x{H} wave {n}: {samples} samples over the fight, messages seen {sorted(seen)[:6]}, none over a road cell',not hits and len(seen)>=2,hits[:3])
            HINTS.append(shot)
            ok(f'{W}x{H} wave {n}: no page errors',not pg.errs,pg.errs[:2])
ok(f'the "It got through" hint showed (and was photographed) in {sum(HINTS)} of {len(HINTS)} fights (it needs the first leak of a game: at least 3 of 4)',sum(HINTS)>=3)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS edge messages')
