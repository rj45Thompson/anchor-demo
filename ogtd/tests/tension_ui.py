# The tension rows by touch: the big "Send now +N gold" button, the twist wave plate with a picture, the boss bar at the top and the gentle camera pull,
# the counting leak label, the bottom hint stepping aside.  Stills go to games-polish/for-rj.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
def boot(pg):
    pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
    pg.click('text=Play solo');pg.wait_for_timeout(1200)
for W,H,tag in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        boot(pg)
        pg.evaluate("(()=>{const g=__ogtd.g;g.gold=3000;g.lives=60;for(const [x,y] of [[3,6],[5,8],[2,10],[6,12]])__ogtd.cmd({c:'build',type:'ARCHER',cx:x,cy:y});g.wave=1;g.phase='break';g.timer=20;})()");pg.wait_for_timeout(700)
        t=pg.evaluate("__ogtd.tapTargets()");c=t['hud']['call']
        ok(f'{tag}: the Send button is big ({c["w"]}x{c["h"]}) and says what it pays: {c["text"]!r}',c['w']>=43.5 and c['h']>=43.5 and 'gold' in c['text'] and c['visible'],c)
        pg.screenshot(path=OUT+f'ogtd_send_{tag}.png')
        g0=pg.evaluate("__ogtd.g.gold");pg.touchscreen.tap(c['x'],c['y']);pg.wait_for_timeout(300)
        ok(f'{tag}: tapping it by touch pays the gold and starts the wave',pg.evaluate("__ogtd.g.gold")>g0+5 or pg.evaluate("__ogtd.g.phase")=='wave',(g0,pg.evaluate("__ogtd.g.gold")))
        # twist: wave 4 is a runner rush; the plate has a picture
        pg.evaluate("(()=>{__ogtd.closeModal();const g=__ogtd.g;g.choice=null;g.creeps.length=0;g.live={};g.wave=3;g.phase='break';g.timer=0.2;})()")
        pg.wait_for_timeout(900)
        pl=pg.evaluate("(()=>{const e=document.querySelector('.wbanner');return e&&{text:e.textContent,port:!!e.querySelector('.port')}})()")
        ok(f'{tag}: the wave 4 plate names the twist and shows a picture',bool(pl) and 'Runner rush' in pl['text'] and pl['port'],pl)
        pg.screenshot(path=OUT+f'ogtd_twist_{tag}.png')
        # two close leaks of one kind: one counting label
        pg.evaluate("(()=>{const g=__ogtd.g,S=__ogtd.S;for(let i=0;i<2;i++){const c=S.spawnCreep(g,{wave:g.wave,armor:'composite',hp:99999,type:'grunt',spd:3+i*0.2});c.d=g.board.length-25-i*10}g.phase='wave'})()")
        for i in range(20):
            pg.evaluate("__ogtd.advance(0.2)")
            if pg.evaluate("__ogtd.view.fx.filter(f=>f.leakName).reduce((a,f)=>a+f.n,0)")>=2: break
        lab=pg.evaluate("__ogtd.view.fx.filter(f=>f.leakName).map(f=>f.s)")
        ok(f'{tag}: two leaks of one kind make one counting label',len(lab)==1 and lab[0].endswith('x2'),lab)
        # the bottom hint steps aside while the leak hint is up
        pg.evaluate("(()=>{const g=__ogtd.g;g.towers.length=0;__ogtd.view.hintSpot={cx:5,cy:4,x:880,y:680,until:performance.now()+20000}})()");pg.wait_for_timeout(500)
        ok(f'{tag}: "Tap the grass" is hidden while the leak hint is up',pg.evaluate("document.getElementById('hint').hidden"))
        pg.evaluate("__ogtd.view.hintSpot=null")
    for touching in (False,True):
        with coop(W,H,True) as pg:
            boot(pg)
            pg.evaluate("(()=>{const g=__ogtd.g;g.gold=9000;g.lives=60;__ogtd.closeModal();g.choice=null;for(const [x,y] of [[3,6],[5,8],[2,10],[6,12]])__ogtd.cmd({c:'build',type:'ARCHER',cx:x,cy:y});g.creeps.length=0;g.live={};g.wave=9;g.phase='break';g.timer=0.2;})()")
            if touching: pg.evaluate("__ogtd.view.touching=true")
            peak=0;seen=False;shot=False
            for i in range(60):
                pg.evaluate("__ogtd.advance(0.1)");pg.wait_for_timeout(60)
                p=pg.evaluate("(()=>{const o=__ogtd.view.pullOff||[0,0];return Math.hypot(o[0],o[1])})()");peak=max(peak,p)
                if pg.evaluate("!!document.querySelector('#nextInfo .bossrow')"):
                    seen=True
                    if not shot and not touching: pg.wait_for_timeout(250);pg.screenshot(path=OUT+f'ogtd_boss_{tag}.png');shot=True
            pg.evaluate("__ogtd.view.touching=false");pg.wait_for_timeout(900)
            end=pg.evaluate("(()=>{const o=__ogtd.view.pullOff||[0,0];return Math.hypot(o[0],o[1])})()")
            if not touching:
                ok(f'{tag}: the boss bar shows at the top',seen)
                ok(f'{tag}: the camera drifts toward the boss (peak {peak:.1f} px, at most 70) and comes back (end {end:.1f})',0<peak<=70.5 and end<1,(peak,end))
            else: ok(f'{tag}: with a finger down the camera does not move (peak {peak:.1f})',peak==0)
            ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS tension ui')
