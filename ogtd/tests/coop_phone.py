# Co-op on a phone-sized screen, portrait 390x844 and landscape 844x390, with 1 and 4 seats, in the lobby and in play:
# every button is at least 44x44, nothing runs off the screen, no two controls overlap, button text fits, the board is not under the HUD.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
RECTS="""(sel)=>[...document.querySelectorAll(sel)].filter(e=>!e.hidden&&e.offsetParent!==null||getComputedStyle(e).position==='fixed').map(e=>{const r=e.getBoundingClientRect();return {id:e.id||e.className.toString().slice(0,18)||e.tagName,x:r.left,y:r.top,w:r.width,h:r.height,txt:(e.innerText||'').slice(0,18),ov:e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='hidden'?1:0,clip:e.scrollWidth>e.clientWidth+1?1:0}})"""
def inter(a,b): return a['x']<b['x']+b['w']-0.5 and b['x']<a['x']+a['w']-0.5 and a['y']<b['y']+b['h']-0.5 and b['y']<a['y']+a['h']-0.5
def contains(a,b): return a['x']<=b['x']+.5 and a['y']<=b['y']+.5 and a['x']+a['w']>=b['x']+b['w']-.5 and a['y']+a['h']>=b['y']+b['h']-.5
def check(pg,label,W,H,btnsel,boxsel):
    bt=pg.evaluate(RECTS,btnsel);bx=pg.evaluate(RECTS,boxsel)
    small=[b for b in bt if b['w']<44-0.5 or b['h']<44-0.5]
    ok(f'{label}: {len(bt)} buttons, all >= 44x44',len(bt)>0 and not small,[(b['id'],round(b['w']),round(b['h'])) for b in small])
    off=[b['id'] for b in bt+bx if b['x']<-0.5 or b['y']<-0.5 or b['x']+b['w']>W+0.5 or b['y']+b['h']>H+0.5]
    ok(f'{label}: nothing off the screen',not off,off)
    allr=bt+bx;seen=set();hits=[]
    for i,a in enumerate(allr):
        for j,b in enumerate(allr):
            if i<j and inter(a,b) and not (contains(a,b) or contains(b,a)): hits.append((a['id'],b['id']))   # Pause sits inside the stats plate on purpose
    ok(f'{label}: no two controls overlap',not hits,hits[:4])
    clip=[b['id']+':'+b['txt'] for b in bt if b['clip']]
    ok(f'{label}: button text fits',not clip,clip)
def join_four(pg):
    pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(200)
    for i in range(3): pg.evaluate(f"window.__pads[{i}]={{down:[0]}}");pg.wait_for_timeout(120);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(120)
    pg.click('#bJoinScreen');pg.wait_for_timeout(300)
for W,H,tag in ((390,844,'portrait'),(844,390,'landscape')):
    for seatsN in (1,4):
        with coop(W,H,mobile=True) as pg:
            if seatsN==4: join_four(pg)
            ok(f'{tag} {seatsN}: {seatsN} seats',pg.evaluate("__coop.seats.length")==seatsN)
            # lobby: panel scrolls inside itself, so only buttons and the sticky Start row are checked against the screen
            lb=pg.evaluate(RECTS,".modal .btn, .modal summary, .modal a.btn")
            small=[b for b in lb if b['w']<44-0.5 or b['h']<44-0.5]
            ok(f'{tag} {seatsN} lobby: {len(lb)} buttons, all >= 44x44',len(lb)>0 and not small,[(b['id'],round(b['w']),round(b['h'])) for b in small])
            ok(f'{tag} {seatsN} lobby: Start is on screen',pg.evaluate("(()=>{const r=document.querySelector('#bStart').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth})()"))
            pg.screenshot(path=f'{SHOTS}/ogtd_coop_{tag}_{seatsN}seat_lobby.png')
            pg.click('#bStart');pg.wait_for_timeout(1500)
            pg.evaluate("__coop.pilots.forEach(p=>p.menu=null)")
            for i in range(seatsN): pg.evaluate(f"__coop.press({i},0)")
            pg.wait_for_timeout(400)
            check(pg,f'{tag} {seatsN} play',W,H,"#cbar .btn, #bPause","#cstats, #cseats .cp")
            # the board is not hidden under the HUD: its four corners lie outside every HUD box
            r=pg.evaluate("""(()=>{const v=__coop.view,b=__coop.c.g.board;const W=b.kind==='maze'?b.gw*b.cell:b.cols*b.tile,H=b.kind==='maze'?b.gh*b.cell:b.rows*b.tile;const pts=[[0,0],[W,0],[W,H],[0,H]].map(([x,y])=>v.screen(x,y));
              const boxes=[...document.querySelectorAll('#cstats,#cseats .cp,#cbar .btn')].map(e=>e.getBoundingClientRect());
              const hid=pts.filter(([x,y])=>boxes.some(r=>x>r.left&&x<r.right&&y>r.top&&y<r.bottom)).length;
              return {hid,pts:pts.map(p=>p.map(Math.round))}})()""")
            ok(f'{tag} {seatsN} play: the whole board is clear of the HUD',r['hid']==0,r)
            pg.screenshot(path=f'{SHOTS}/ogtd_coop_{tag}_{seatsN}seat_play.png')
            ok(f'{tag} {seatsN}: no page errors',not pg.errs,pg.errs)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS co-op phone viewports')
