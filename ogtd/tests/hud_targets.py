# B51 (sideways): the sheet's close button never lies on a tower card (and is a 44 px target), and the HUD plates' small lines (GOLD / LIVES / WAVE labels, the interest line) are at least 12 px.
#   py -3 ogtd/tests/hud_targets.py        844x390 and 667x375
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
TAG=sys.argv[1] if len(sys.argv)>1 else 'after'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
SHEET=r"""(()=>{const s=document.querySelector('#sheet');if(!s||s.hidden)return null;const x=s.querySelector('.close'),cards=[...s.querySelectorAll('.cards .card')];const r=e=>{const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom)]};
 const X=x&&r(x);const over=cards.map(r).filter(c=>X&&X[0]<c[2]&&X[2]>c[0]&&X[1]<c[3]&&X[3]>c[1]);return {x:X,w:X&&X[2]-X[0],h:X&&X[3]-X[1],cards:cards.length,over}})()"""
FONTS=r"""(()=>{const f=(sel)=>[...document.querySelectorAll(sel)].filter(e=>e.offsetParent).map(e=>parseFloat(getComputedStyle(e).fontSize));return {labels:f('.stat i'),interest:f('.stat s'),values:f('.stat b')}})()"""
for W,H in ((844,390),(667,375)):
    with coop(W,H,True) as pg:
        base=pg.url.replace('coop.html','')
        pg.goto(base+'?test=1&wave=8',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1500)
        f=pg.evaluate(FONTS)
        ok(f'{W}x{H}: GOLD / LIVES / WAVE labels and the interest line are at least 12 px (labels {f["labels"]}, interest {f["interest"]}, values {f["values"]})',f['labels'] and f['interest'] and min(f['labels']+f['interest'])>=12)
        t=pg.evaluate("__ogtd.tapTargets()");c=t['good'][0];pg.touchscreen.tap(c['x'],c['y']);pg.wait_for_timeout(700)
        sh=pg.evaluate(SHEET)
        ok(f'{W}x{H}: the build sheet is open with its cards ({sh and sh["cards"]})',bool(sh) and sh['cards']>=3)
        ok(f'{W}x{H}: the close button is a 44 px target ({sh and sh["w"]}x{sh and sh["h"]}) and lies on no tower card {sh and sh["x"]} {sh and sh["over"]}',bool(sh) and sh['w']>=44 and sh['h']>=44 and not sh['over'])
        pg.screenshot(path=OUT+f'ogtd_{TAG}_b51_sheet_{W}x{H}.png')
        pg.keyboard.press('Escape');pg.wait_for_timeout(300)
        tw=pg.evaluate("__ogtd.tapTargets()")['towers'][0];pg.touchscreen.tap(tw['x'],tw['y']);pg.wait_for_timeout(700)
        sh2=pg.evaluate(SHEET)
        ok(f'{W}x{H}: the tower (upgrade) sheet: close button 44 px and on no card {sh2 and sh2["x"]} {sh2 and sh2["over"]}',bool(sh2) and sh2['w']>=44 and sh2['h']>=44 and not sh2['over'])
        pg.screenshot(path=OUT+f'ogtd_{TAG}_b51_upgrade_{W}x{H}.png');pg.keyboard.press('Escape');pg.wait_for_timeout(200)
        pg.screenshot(path=OUT+f'ogtd_{TAG}_b51_hud_{W}x{H}.png')
        ok(f'{W}x{H}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS hud targets')
