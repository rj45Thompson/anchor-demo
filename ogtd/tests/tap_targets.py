# Tap targets at phone size: every control on the build / upgrade sheet is at least 44x44, and a tap that lands on the road or a border near a free square picks the NEAREST
# free square within 44 px (the squares themselves are only ~37 px upright).   py -3 ogtd/tests/tap_targets.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
SHEET="""()=>{const sh=document.getElementById('sheet');if(!sh||sh.hidden)return null;return [...sh.querySelectorAll('button, .btn, .card, .close')].filter(e=>e.offsetParent&&getComputedStyle(e).display!=='none').map(e=>{const r=e.getBoundingClientRect();return [(e.id||e.className.toString().slice(0,18)||e.tagName),Math.round(r.width*10)/10,Math.round(r.height*10)/10]})}"""
CELLS="""()=>{const v=__ogtd.view,g=__ogtd.g,b=g.board,S=__ogtd.S,out=[];const c=(x,y)=>v.screen((x+.5)*b.tile,(y+.5)*b.tile);
 const tile=Math.hypot(v.screen(b.tile,0)[0]-v.screen(0,0)[0],v.screen(b.tile,0)[1]-v.screen(0,0)[1]);
 for(let cx=0;cx<b.cols;cx++)for(let cy=0;cy<b.rows;cy++){if(S.canPlace(g,cx,cy))continue;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+dx,ny=cy+dy;if(S.canPlace(g,nx,ny)!=='lane')continue;
   const a=c(cx,cy),l=c(nx,ny);out.push({free:[cx,cy],at:[a[0]+(l[0]-a[0])*.8,a[1]+(l[1]-a[1])*.8],d:Math.hypot(l[0]-a[0],l[1]-a[1])*.8})}}
 return {cells:out,tile}}"""
for W,H,tag in ((390,844,'upright 390x844'),(915,412,'landscape 915x412')):
    with coop(W,H,True) as pg:
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(900)
        pg.evaluate("(()=>{const g=__ogtd.g;g.gold=99999;g.lives=9999;for(const e in g.elem)g.elem[e]=3})()")
        info=pg.evaluate(CELLS);print(f'  {tag}: one square is {info["tile"]:.0f} px wide on screen; {len(info["cells"])} road-side test points')
        # (a) the sheet for a free square, then for a tower with upgrades
        pick=None
        for q in info['cells']:                                    # a free square in the open middle of the screen (not under the bars)
            xx,yy=pg.evaluate(f"__ogtd.view.screen(({q['free'][0]}+.5)*__ogtd.g.board.tile,({q['free'][1]}+.5)*__ogtd.g.board.tile)")
            if 130<yy<H-120 and 110<xx<W-110: pick=q['free'];break
        c0=pick or info['cells'][0]['free'];x,y=pg.evaluate(f"__ogtd.view.screen(({c0[0]}+.5)*__ogtd.g.board.tile,({c0[1]}+.5)*__ogtd.g.board.tile)")
        pg.touchscreen.tap(x,y);pg.wait_for_timeout(500)
        sh=pg.evaluate(SHEET);small=[e for e in (sh or []) if e[1]<43.5 or e[2]<43.5]
        ok(f'{tag}: the build sheet opens, and its {len(sh or [])} controls are all at least 44x44',bool(sh) and not small,small)
        pg.evaluate(f"__ogtd.cmd({{c:'build',type:'FIRE 1',cx:{c0[0]},cy:{c0[1]}}})");pg.evaluate("__ogtd.advance(2)");pg.wait_for_timeout(300)
        pg.touchscreen.tap(x,y);pg.wait_for_timeout(600)
        sh=pg.evaluate(SHEET);small=[e for e in (sh or []) if e[1]<43.5 or e[2]<43.5]
        ok(f'{tag}: the tower sheet (UPGRADE cards, Sell, Aim) opens, and its {len(sh or [])} controls are all at least 44x44',bool(sh) and not small,small)
        pg.evaluate("__ogtd.cmd({c:'sell',id:__ogtd.g.towers[0].id})");pg.wait_for_timeout(300)
        # (b) nearest free square wins
        pts=[p for p in info['cells'] if p['d']<=44][:14];wrong=[];none=0
        for p in pts:
            pg.evaluate("(()=>{const s=document.getElementById('sheet');s.hidden=true})()")
            pg.keyboard.press('Escape');pg.wait_for_timeout(60)
            pg.touchscreen.tap(*p['at']);pg.wait_for_timeout(120)
            sel=pg.evaluate("__ogtd.sel&&[__ogtd.sel.kind,__ogtd.sel.cx,__ogtd.sel.cy]")
            if not sel or sel[0]!='cell': none+=1
            elif [sel[1],sel[2]]!=p['free'] : wrong.append((p['free'],sel))
        ok(f'{tag}: {len(pts)} taps on the road edge within 44 px of a free square all pick the nearest free square',len(pts)>=6 and not wrong and none==0,(len(pts),wrong[:3],none))
        # (c) the reported bug: a card of the build sheet tapped after the sheet has just closed (sel is null) must not throw
        pg.touchscreen.tap(x,y);pg.wait_for_timeout(400)
        n=pg.evaluate("(()=>{window.__cards=[...document.querySelectorAll('#sheet .card')];return window.__cards.length})()")
        pg.keyboard.press('Escape');pg.wait_for_timeout(100)
        pg.evaluate("(()=>{for(const c of window.__cards){c.click();c.click()};for(const b of document.querySelectorAll('#sheet .btn'))b.click()})()");pg.wait_for_timeout(200)
        ok(f'{tag}: {n} stale cards/buttons clicked after the sheet closed: no error',n>0 and not pg.errs,pg.errs[:2])
        ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS tap targets')
