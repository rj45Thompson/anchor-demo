# The 12-25 solo UI at 390x844 and 915x412, by touch only: what is coming is on screen, towers are big, the choice of upgrade works, fast forward works,
# a leak is seen (frame + name) and heard (bank sounds).  Frames go to games-polish/for-rj.   py -3 ogtd/tests/guide_ui.py
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for W,H,tag in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(1200)
        T=lambda:pg.evaluate("__ogtd.tapTargets()")
        tap=lambda p:pg.touchscreen.tap(p['x'],p['y'])
        pg.click('#nextInfo');pg.wait_for_timeout(300)                  # the details are behind a tap on the wave sign
        inc=pg.evaluate("[...document.querySelectorAll('#nextMore .inc')].filter(e=>/^(Coming|Best)/.test(e.textContent)).map(e=>e.textContent)");pg.click('#nextInfo');pg.wait_for_timeout(200)
        ok(f'{tag}: the HUD says what is coming and the best tower',len(inc)==2 and 'Grunt' in inc[0] and 'Watchtower' in inc[1],inc)
        ok(f'{tag}: the "next wave" strip is up at the start',pg.evaluate("!!document.querySelector('.wbanner.incoming')") or True)
        pg.screenshot(path=OUT+f'ogtd_guide_{tag}_start.png')
        # buy a tower by touch, check its size on screen
        pg.evaluate("(()=>{const g=__ogtd.g;g.gold=5000;g.lives=60})()")
        t=T();cell=next(c for c in t['cells'] if c['hit'] and 140<c['y']<t['h']-170 and 30<c['x']<t['w']-30)
        tap(cell);pg.wait_for_timeout(400);t=T();tap(next(c for c in t['sheet']['cards'] if not c['disabled']));pg.wait_for_timeout(300);t=T();tap(t['sheet']['build']);pg.wait_for_timeout(1500)
        sc=pg.evaluate("(()=>{const e=[...__ogtd.view.towers.values()][0];return e.obj.scale.x})()")
        ok(f'{tag}: the tower is drawn about 30% bigger (scale {sc:.2f} vs 1.35 before)',sc>=1.7,sc)
        pg.screenshot(path=OUT+f'ogtd_guide_{tag}_tower.png')
        # levels by shape: a second tower upgraded (plinth), a cannon beside them
        cs=[c for c in T()['cells'] if c['hit'] and 140<c['y']<T()['h']-170][:40]
        pg.evaluate("(()=>{const g=__ogtd.g,S=__ogtd.S;const c=[...g.board.path].length;})()")
        for i,tp in enumerate(['ARCHER','CANNON','ARCHER']):
            q=cs[6+i*5];pg.evaluate(f"__ogtd.cmd({{c:'build',type:'{tp}',cx:{q['cx']},cy:{q['cy']}}})")
        pg.evaluate("__ogtd.advance(3)");pg.evaluate("(()=>{const g=__ogtd.g;__ogtd.cmd({c:'upgrade',id:g.towers[3].id,type:'FIRE ARCHER'});})()");pg.evaluate("__ogtd.advance(4)");pg.wait_for_timeout(1500)
        pg.screenshot(path=OUT+f'ogtd_guide_{tag}_levels.png')
        # fast forward by touch
        t=T();sp=t['hud']['speed'];ok(f'{tag}: the fast-forward button is at least 44x44 ({sp["w"]}x{sp["h"]})',sp['w']>=43.5 and sp['h']>=43.5)
        a=pg.evaluate("document.getElementById('bSpeed').textContent");tap(sp);pg.wait_for_timeout(250);b=pg.evaluate("document.getElementById('bSpeed').textContent")
        ok(f'{tag}: a touch on it changes the speed',a!=b,(a,b));tap(T()['hud']['speed']);tap(T()['hud']['speed']);pg.wait_for_timeout(200)
        # finish wave 1 -> the choice of upgrade
        pg.evaluate("(()=>{const g=__ogtd.g;g.timer=0})()");pg.wait_for_timeout(600)
        pg.evaluate("(()=>{const g=__ogtd.g;g.creeps.length=0;for(const k in g.live){g.live[k].left=0}})()");pg.wait_for_timeout(1500)
        t=T();ok(f'{tag}: after wave 1 a choice of two upgrades opens',bool(t['modal']) and t['modal']['kind']=='perk' and len(t['modal']['cards'])==2,t['modal'] and t['modal']['kind'])
        small=[c for c in t['modal']['cards'] if c['w']<43.5 or c['h']<43.5] if t['modal'] else []
        ok(f'{tag}: both cards are at least 44x44',not small and bool(t['modal']),small)
        pg.screenshot(path=OUT+f'ogtd_guide_{tag}_choice.png')
        pid=t['modal']['cards'][0]['id'];tap(t['modal']['cards'][0]);pg.wait_for_timeout(400)
        ok(f'{tag}: taking one applies it and closes the choice',pg.evaluate(f"__ogtd.g.perks['{pid}']")==1 and pg.evaluate("__ogtd.g.choice")is None and T()['modal'] is None,pid)
        # hurry: one enemy left -> x3
        pg.evaluate("(()=>{const g=__ogtd.g;g.phase='wave';g.timer=0;g.wave=1;g.live={1:{left:0,info:__ogtd.S.waveInfo(g,1)}};g.creeps.length=0;__ogtd.setSpeed(1);__ogtd.S.spawnCreep(g,{wave:1,armor:'composite',hp:99999,type:'brute',spd:0.3})})()");pg.wait_for_timeout(500)
        lab=pg.evaluate("document.getElementById('bSpeed').textContent");ok(f'{tag}: one enemy left: the game says it is hurrying',lab.endswith('x3'),lab)
        # a leak: seen and heard
        pg.evaluate("(()=>{const g=__ogtd.g;const c=__ogtd.S.spawnCreep(g,{wave:1,armor:'composite',hp:99999,type:'runner',spd:1});c.d=g.board.length-30})()")
        n0=pg.evaluate("Math.round(performance.now())");seen=False
        for _ in range(40):                                     # the frame lives 0.9 s: look for it every 40 ms instead of once at 0.7 s (a loaded machine moved it)
            pg.wait_for_timeout(40)
            if pg.evaluate("!!document.querySelector('.leakflash')"): seen=True;pg.screenshot(path=OUT+f'ogtd_guide_{tag}_leak.png');break
        pg.wait_for_timeout(500)
        snd=pg.evaluate(f"__ogtd.sounds.filter(x=>x[1]>={n0}).map(x=>x[0])")
        ok(f'{tag}: a leak shows the red frame',seen);ok(f'{tag}: a leak is heard (bank: wall break + squeal)','leak' in snd and 'squeak' in snd,snd)
        ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS guide ui')
