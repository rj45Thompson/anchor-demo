# The HUD plates never fade away: GOLD, LIVES, WAVE, the pause button, the Send button and the build bar stay at least 75% visible (computed opacity, sampled every 200 ms)
# over a whole wave-10 and wave-20 fight with towers standing behind them, 844x390 and 915x412 (and 390x844). Red on a build that fades them to 35%.
#   py -3 ogtd/tests/fade_ui.py [tag]       stills: ogtd_<tag>_hudfade_<w>x<h>_wave<n>.png
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
TAG=sys.argv[1] if len(sys.argv)>1 else 'after'
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
OP=r"""(()=>{const out={};const op=(k,e)=>{if(!e||!e.offsetParent)return;let o=1,n=e;while(n&&n!==document.body){o*=parseFloat(getComputedStyle(n).opacity);n=n.parentElement}out[k]=+o.toFixed(2)};
 const stat=(id)=>{const e=document.getElementById(id);return e&&(e.closest('.stat')||e)};
 op('gold',stat('gold'));op('lives',stat('lives'));op('wave',stat('wave'));op('pause',document.getElementById('bMenu'));op('send',document.getElementById('bCall'));op('buildbar',document.getElementById('bar'));op('plate',document.getElementById('nextInfo'));return out})()"""
for W,H in ((844,390),(915,412),(390,844)):
    with coop(W,H,True) as pg:
        base=pg.url.replace('coop.html','')
        for n in (10,20):
            pg.goto(base+f'?test=1&wave={n}&set=good',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1000)
            pg.evaluate("(()=>{__ogtd.g.timer=0.2})()")
            mn={};faded_seen=0;shot=False;boss_seen=False
            for i in range(300):
                pg.wait_for_timeout(200)
                st=pg.evaluate(OP)
                for k,v in st.items(): mn[k]=min(mn.get(k,1),v)
                faded_seen+=pg.evaluate("document.querySelectorAll('.faded').length")
                alive=pg.evaluate("__ogtd.g.creeps.some(c=>c.rank==='boss'&&c.hp>0)")
                boss_seen=boss_seen or alive
                if not shot and i>20 and pg.evaluate("document.querySelectorAll('.faded').length")>=1: pg.screenshot(path=OUT+f'ogtd_{TAG}_hudfade_{W}x{H}_wave{n}.png');shot=True
                if boss_seen and not alive and i>25: break
            ok(f'{W}x{H} wave {n}: lowest opacity over the whole fight {mn} (a plate had a tower behind it in {faded_seen} samples)',all(v>=0.75 for v in mn.values()))
            ok(f'{W}x{H} wave {n}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS hud fade')
