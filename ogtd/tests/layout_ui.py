# Layout rows of the balance branch: the x3 card is in view (no scrolling) at 390 and 360 wide and sideways, in the order plain, plain, right, wrong..., weak;
# and the wave plates ("Wave 8" + names) are at most 2 lines at 390 and 360 wide for every wave of the first map.
#   py -3 ogtd/tests/layout_ui.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
LINES="""(()=>{const v=__ogtd.view,S=__ogtd.S,g=__ogtd.g,out=[];
 const lines=(e)=>{if(!e)return 0;const cs=getComputedStyle(e);const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.2;return Math.round(e.getBoundingClientRect().height/lh)};
 for(let n=1;n<=24;n++){const a=S.adviseWave(g,n);
  for(const kind of ['banner','incoming']){document.querySelectorAll('.wbanner').forEach(x=>x.remove());
   if(kind==='banner')v.bannerNow({n,rank:a.rank,kinds:a.kinds.map(k=>k.id),twist:a.twist,thief:a.thief});else v.incomingNow({n,rank:a.rank,text:a.text,twist:a.twist,thief:a.thief});
   const el=document.querySelector('.wbanner');if(!el)continue;const wn=el.querySelector('.wn'),wt=el.querySelector('.wt');
   const L=lines(wn)+lines(wt);out.push({n,kind,L,t:(wn?wn.innerText:'')+' / '+(wt?wt.innerText:''),w:Math.round(el.getBoundingClientRect().width),vw:innerWidth,r:Math.round(el.getBoundingClientRect().right)})}}
 document.querySelectorAll('.wbanner').forEach(x=>x.remove());return out})()"""
for W,H,fmt in ((390,844,'390'),(360,740,'360'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        base=pg.url.replace('coop.html','')
        pg.goto(base+'?test=1&wave=8',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1200)
        pg.evaluate("(()=>{const g=__ogtd.g;for(const e in g.elem)g.elem[e]=3;g.towers.length=0;g.creeps.length=0;g.live={};g.phase='break';g.timer=60;__ogtd.closeModal()})()");pg.wait_for_timeout(500)
        c=pg.evaluate("__ogtd.tapTargets()")['good'][0];pg.touchscreen.tap(c['x'],c['y']);pg.wait_for_timeout(800)
        info=pg.evaluate("""(()=>{const box=document.querySelector('#sheet .cards').getBoundingClientRect();return [...document.querySelectorAll('#sheet .cards .card')].map(b=>{const r=b.getBoundingClientRect();return {id:b.dataset.tower,fx:b.dataset.fx||'plain',l:Math.round(r.left),r:Math.round(r.right),inView:r.left>=box.left-1&&r.right<=box.right+1&&r.top>=0&&r.bottom<=innerHeight}})})()""")
        order=[x['fx'] for x in info]
        ok(f'{fmt}: card order plain, plain, right, then wrong ones, then weak {order}',order[:3]==['plain','plain','good'] and order.index('weak')>max(i for i,x in enumerate(order) if x=='half'))
        good=[x for x in info if x['fx']=='good'][0]
        ok(f'{fmt}: the x3 card is fully in view without scrolling {good}',good['inView'])
        pg.screenshot(path=OUT+f'ogtd_after_cards_order_{fmt}.png')
        pg.keyboard.press('Escape');pg.wait_for_timeout(300)
        if fmt!='landscape':
            rows=pg.evaluate(LINES)
            worst=max(rows,key=lambda r:r['L']);over=[r for r in rows if r['L']>2 or r['r']>r['vw']]
            ok(f'{fmt}: every wave plate (banner and next-wave) is at most 2 lines and inside the screen; worst {worst["L"]} lines: {worst["t"]!r}',not over,over[:2])
            # still of a wave 8 plate
            pg.evaluate("(()=>{const a=__ogtd.S.adviseWave(__ogtd.g,8);__ogtd.view.bannerNow({n:8,rank:a.rank,kinds:a.kinds.map(k=>k.id)})})()");pg.wait_for_timeout(400);pg.screenshot(path=OUT+f'ogtd_after_plate_wave8_{fmt}.png')
        ok(f'{fmt}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS layout')
