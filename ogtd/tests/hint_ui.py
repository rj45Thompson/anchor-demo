# After the first leak: one hint (strip + ring + arrow) on a free square, taps still pass through; smoothed early waves.  Stills go to games-polish/for-rj.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for W,H,tag in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(1200)
        pg.evaluate("(()=>{const g=__ogtd.g;g.timer=0.01})()")
        for i in range(80):
            pg.evaluate("__ogtd.advance(1)")
            if pg.evaluate("!!__ogtd.view.hintSpot"): break
        pg.wait_for_timeout(700)
        lives=pg.evaluate("__ogtd.g.lives")
        ok(f'{tag}: the first leak cost a few lives, not the game ({50-lives} lost)',0<50-lives<=8,50-lives)
        hs=pg.evaluate("(()=>{const h=__ogtd.view.hintSpot;return h&&[h.cx,h.cy]})()")
        ok(f'{tag}: a hint spot was chosen',bool(hs),hs)
        st=pg.evaluate("(()=>{const e=document.querySelector('.wbanner.hintbar');return e&&{text:e.textContent,pe:getComputedStyle(e).pointerEvents}})()")
        ok(f'{tag}: the hint strip is up and takes no taps',bool(st) and st['pe']=='none',st)
        pg.screenshot(path=OUT+f'ogtd_hint_{tag}.png')
        t=pg.evaluate("__ogtd.tapTargets()");cell=next((c for c in t['cells'] if hs and c['cx']==hs[0] and c['cy']==hs[1]),None)
        ok(f'{tag}: the hinted square is a free square and a tap there reaches the board',bool(cell) and cell['hit'],cell)
        if cell and cell['hit']:
            pg.touchscreen.tap(cell['x'],cell['y']);pg.wait_for_timeout(500)
            sel=pg.evaluate("(()=>{const s=__ogtd.sel;return s&&[s.kind,s.cx,s.cy]})()");ok(f'{tag}: tapping it opens the build sheet',sel==['cell',hs[0],hs[1]],sel)
        # one hint only: let a second leak happen
        pg.evaluate("(()=>{const g=__ogtd.g;const c=__ogtd.S.spawnCreep(g,{wave:g.wave||1,armor:'composite',hp:99999,type:'runner',spd:3});g.phase='wave';g.live[g.wave||1]=g.live[g.wave||1]||{left:0,info:__ogtd.S.waveInfo(g,g.wave||1)};})()")
        n0=pg.evaluate("document.querySelectorAll('.wbanner.hintbar').length")
        for i in range(30): pg.evaluate("__ogtd.advance(1)")
        ok(f'{tag}: a second leak shows no second hint',pg.evaluate("document.querySelectorAll('.wbanner.hintbar').length")<=n0 and pg.evaluate("__ogtd.g.hinted")==True)
        # smoothed waves: towers in place, wave 3 and wave 5 on screen
        pg.evaluate("(()=>{const g=__ogtd.g;g.gold=9999;g.lives=50;for(const [x,y] of [[3,6],[5,8],[2,10],[6,12]])__ogtd.cmd({c:'build',type:'ARCHER',cx:x,cy:y});})()")
        for w in (3,5):
            pg.evaluate(f"(()=>{{const g=__ogtd.g;g.creeps.length=0;g.live={{}};g.wave={w-1};g.phase='break';g.timer=0.01}})()")
            for i in range(40):
                pg.evaluate("__ogtd.advance(0.5)")
                if pg.evaluate("__ogtd.g.creeps.length")>=6: break
            pg.evaluate("(()=>{__ogtd.closeModal();const g=__ogtd.g;g.choice=null})()");pg.wait_for_timeout(700)
            c=pg.evaluate("__ogtd.g.creeps.length");pg.screenshot(path=OUT+f'ogtd_wave{w}_{tag}.png')
            ok(f'{tag}: wave {w} on screen ({c} creeps so far)',c>=1)
        ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS hint ui')
