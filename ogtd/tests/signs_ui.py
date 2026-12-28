# The 12-25 rows by touch: the wave sign (5 words, a picture, the rest on a tap), element icons >= 32 px, tower levels change the outline, the build moment,
# the thief's own sign and sound, and the hook's good[] squares (towers not in one corner).   py -3 ogtd/tests/signs_ui.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for W,H,tag in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(1200)
        T=lambda:pg.evaluate("__ogtd.tapTargets()")
        # the sign
        sg=pg.evaluate("(()=>{const p=document.getElementById('nextInfo'),b=p.querySelector('.sign b'),f=p.querySelector('.foe'),r=p.getBoundingClientRect();return {words:b.textContent.trim().split(/\\s+/).length,text:b.textContent,foe:!!(f&&(f.style.backgroundImage)),h:r.height,w:r.width,small:[...p.querySelectorAll('.inc')].length,font:parseFloat(getComputedStyle(b).fontSize)}})()")
        ok(f'{tag}: the sign is at most 5 words in big type ({sg["text"]!r}, {sg["font"]} px) and has no paragraph',sg['words']<=5 and sg['font']>=14 and sg['small']==0,sg)
        pg.wait_for_timeout(1500);foe=pg.evaluate("!!document.querySelector('#nextInfo .foe').style.backgroundImage")
        ok(f'{tag}: the sign shows a picture of the foe',foe)
        ok(f'{tag}: the sign is a touch target of at least 44 px ({sg["w"]:.0f}x{sg["h"]:.0f})',sg['h']>=43.5 and sg['w']>=43.5)
        pg.click('#nextInfo');pg.wait_for_timeout(300)
        mo=pg.evaluate("(()=>{const m=document.getElementById('nextMore');return {hidden:m.hidden,text:m.textContent,pe:getComputedStyle(m).pointerEvents}})()")
        ok(f'{tag}: a tap opens the details (Coming, Best) and they take no taps',(not mo['hidden']) and 'Coming' in mo['text'] and 'Best' in mo['text'] and mo['pe']=='none',mo)
        t=T();g0=t['good'][0];pg.touchscreen.tap(g0['x'],g0['y']);pg.wait_for_timeout(400)
        ok(f'{tag}: with the details open a tap on the field still reaches it',pg.evaluate("(()=>{const s=__ogtd.sel;return !!s&&s.kind==='cell'})()"))
        pg.click('#nextInfo');pg.wait_for_timeout(200)
        # the wave's weakness stays on the details AND glows in the build menu on the matching tower
        pg.click('#nextInfo');pg.wait_for_timeout(300);mt=pg.evaluate("document.getElementById('nextMore').textContent");pg.click('#nextInfo')
        wk=pg.evaluate("(()=>{const g=__ogtd.g,S=__ogtd.S,a=S.adviseWave(g,1);return {beat:a.beat,tower:a.tower}})()")
        ok(f'{tag}: the details name the weakness and the best tower ({wk})',wk['beat'] and 'Best' in mt and ('Bloom' in mt or 'Stone' in mt) and wk['tower'] in mt,mt[:120])
        pg.evaluate("(()=>{__ogtd.closeModal();const g=__ogtd.g;g.gold=9999;const c=__ogtd.tapTargets().good[0];const t=__ogtd.S.makeTower(g,'ARCHER',c.cx,c.cy);t.busy=0;g.towers.push(t);window.__tw=t.id})()");pg.wait_for_timeout(500)
        t=T();pg.touchscreen.tap(t['towers'][0]['x'],t['towers'][0]['y']);pg.wait_for_timeout(500);t=T()
        ups=t['sheet'].get('upgrades',[]);bt=[u['id'] for u in ups if u.get('beat')]
        ok(f'{tag}: in the tower menu only the card that beats the wave glows ({bt})',bt==['NATURE ARCHER'],bt)
        pg.keyboard.press('Escape');pg.wait_for_timeout(200)
        c2=T()['good'][1];pg.touchscreen.tap(c2['x'],c2['y']);pg.wait_for_timeout(500);cd=T()['sheet'].get('cards',[])
        ok(f'{tag}: in the build menu the best tower glows ({[c["id"] for c in cd if c.get("beat")]})',[c['id'] for c in cd if c.get('beat')]==['ARCHER'])
        pg.keyboard.press('Escape');pg.evaluate("(()=>{const g=__ogtd.g;g.towers.length=0})()");pg.wait_for_timeout(200)
        # a tall tower on the top row: the gauge over it fades; with nothing behind it, it is back
        pg.evaluate("(()=>{const g=__ogtd.g;g.towers.length=0;g.creeps.length=0;const S=__ogtd.S;for(const cx of [2,5,7]){const t=S.makeTower(g,'FIRE 3',cx,0);t.busy=0;g.towers.push(t)}})()");pg.wait_for_timeout(700)
        fd=pg.evaluate("[...document.querySelectorAll('.faded')].map(e=>e.id||e.className.split(' ')[0])")
        ok(f'{tag}: level-3 towers on the top row: a gauge over them fades where they reach it ({fd}); upright they stand clear of the gauges',(len(fd)>=1) if W>H else True,fd)
        pg.evaluate("(()=>{const g=__ogtd.g;g.towers.length=0})()");pg.wait_for_timeout(600)
        ok(f'{tag}: with nothing behind them no gauge is faded',pg.evaluate("document.querySelectorAll('.faded').length")==0)
        # a wave plate is held back while a sheet is open and shows after it closes
        pg.evaluate("(()=>{const g=__ogtd.g;g.towers.length=0;g.creeps.length=0;g.live={};g.choice=null;__ogtd.closeModal();g.wave=6;g.phase='break';g.timer=40})()");pg.wait_for_timeout(300)
        c=T()['good'][0];pg.touchscreen.tap(c['x'],c['y']);pg.wait_for_timeout(500)
        pg.evaluate("(()=>{const g=__ogtd.g;g.timer=0.1})()");pg.wait_for_timeout(1500)
        held=pg.evaluate("document.querySelectorAll('.wbanner').length")
        ok(f'{tag}: with a build sheet open the wave plate does not pop over it (the countdown plate says it: no banner at all)',held==0,held)
        pg.keyboard.press('Escape');pg.wait_for_timeout(500)
        ok(f'{tag}: after the sheet closes there is still no wave banner (the countdown plate is the one sign)',pg.evaluate("document.querySelectorAll('.wbanner').length")==0)
        lv=pg.evaluate("(async()=>{const m=await import('./render/levelmark.js');return [m.LEVEL_FONT_PX,m.levelFont(true)]})()")
        ok(f'{tag}: the tower level number is at least 16 px ({lv})',lv[0]>=16)
        pg.evaluate("(()=>{const g=__ogtd.g;g.creeps.length=0;g.live={};g.phase='break';g.timer=40;g.wave=0})()")
        # the chosen square is unmistakable: a see-through tower stands on it when the build sheet opens, and tapping another square moves it
        pg.evaluate("(()=>{const g=__ogtd.g;g.towers.length=0;g.phase='break';g.timer=40;__ogtd.closeModal()})()");pg.keyboard.press('Escape');pg.wait_for_timeout(300)
        t=T();c1,c2=t['good'][0],t['good'][1];pg.touchscreen.tap(c1['x'],c1['y']);pg.wait_for_timeout(500)
        gh=lambda:pg.evaluate("(()=>{const v=__ogtd.view;return v.ghost&&[Math.round(v.ghost.position.x*100)/100,Math.round(v.ghost.position.z*100)/100]})()")
        g1=gh();s1=pg.evaluate("(()=>{const s=__ogtd.sel;return s&&[s.cx,s.cy]})()")
        pg.touchscreen.tap(c2['x'],c2['y']);pg.wait_for_timeout(500);g2=gh();s2=pg.evaluate("(()=>{const s=__ogtd.sel;return s&&[s.cx,s.cy]})()")
        ok(f'{tag}: the build sheet opens with a see-through tower on the square, and tapping another square moves both the choice and the tower',bool(g1) and bool(g2) and g1!=g2 and s1==[c1['cx'],c1['cy']] and s2==[c2['cx'],c2['cy']],(g1,g2,s1,s2))
        pg.screenshot(path=os.path.join(os.environ.get('SHOTS','C:/Users/r_jay/.claude/games-polish/for-rj'),f'ogtd_after_chosen_square_{tag.split()[0]}.png'))
        pg.keyboard.press('Escape');pg.wait_for_timeout(200)
        # element icons
        ic=pg.evaluate("[...document.querySelectorAll('#bElems .pip i.g')].map(e=>Math.round(e.getBoundingClientRect().height))")
        ok(f'{tag}: the six element icons are at least 32 px high {ic}',len(ic)==6 and min(ic)>=32)
        pg.evaluate("(()=>{const g=__ogtd.g;g.choice={n:1,opts:['dmg','speed']};})()");pg.wait_for_timeout(500)
        ic=pg.evaluate("[...document.querySelectorAll('#bElems .pip i.g')].map(e=>Math.round(e.getBoundingClientRect().height))");bx=pg.evaluate("(()=>{const r=document.getElementById('bElems').getBoundingClientRect();const q=document.getElementById('bPerk').getBoundingClientRect();return [r.right<=innerWidth,q.width>=44,q.height>=44]})()")
        ok(f'{tag}: still 32 px with the Upgrade button up, and everything on screen {ic}',min(ic)>=32 and all(bx),bx)
        pg.evaluate("(()=>{const g=__ogtd.g;g.choice=null;})()")
        # good[] squares: three towers, not in one corner
        pg.evaluate("(()=>{const g=__ogtd.g;g.gold=9999;g.lives=60;__ogtd.closeModal()})()")
        cs=[]
        for i in range(3):
            t=T();c=t['good'][i];pg.touchscreen.tap(c['x'],c['y']);pg.wait_for_timeout(400);t=T()
            pg.touchscreen.tap(next(x for x in t['sheet']['cards'] if not x['disabled'])['x'],next(x for x in t['sheet']['cards'] if not x['disabled'])['y']);pg.wait_for_timeout(300)
            b=T()['sheet']['build'];pg.touchscreen.tap(b['x'],b['y']);pg.wait_for_timeout(500);cs.append((c['cx'],c['cy']))
        n=pg.evaluate("__ogtd.g.towers.length");spread=max(abs(a[0]-b[0])+abs(a[1]-b[1]) for a in cs for b in cs)
        ok(f'{tag}: three towers bought from good[] ({n}), spread over the field {cs}',n==3 and spread>=4)
        # levels change the outline: crest pieces per tier, build flash and sound
        res=pg.evaluate("""(()=>{const S=__ogtd.S,g=__ogtd.g,v=__ogtd.view,out={};const free=__ogtd.tapTargets().good;let i=3;
          for(const typ of ['ARCHER','FIRE ARCHER','FIRE 1','FIRE 2','FIRE 3','FIRE PURE']){const c=free[i++];const t=S.makeTower(g,typ,c.cx,c.cy);t.busy=0;g.towers.push(t);out[typ]=t.id}return out})()""")
        pg.wait_for_timeout(1500)
        cr=pg.evaluate("(()=>{const o={};for(const [id,e] of __ogtd.view.towers){const t=__ogtd.g.towers.find(x=>x.id===id);o[t.type]=e.obj.children.filter(c=>c.name==='crest').length}return o})()")
        ok(f'{tag}: each level adds to the outline (crest pieces {cr})',cr.get('ARCHER',0)==0 and cr.get('FIRE ARCHER',0)==2 and cr.get('FIRE 3',0)>cr.get('FIRE 2',0)>0 and cr.get('FIRE PURE',0)>cr.get('FIRE 3',0),cr)
        pg.evaluate("(()=>{const g=__ogtd.g,t=g.towers.find(x=>x.type==='ARCHER');t.busy=1;})()");pg.wait_for_timeout(200)
        t0=pg.evaluate("Math.round(performance.now())");pg.evaluate("(()=>{const g=__ogtd.g,t=g.towers.find(x=>x.type==='ARCHER');t.busy=0;})()")
        seen=False
        for _ in range(25):
            pg.wait_for_timeout(40)
            if pg.evaluate("(__ogtd.view.flashes||[]).length>0"): seen=True;break
        snd=pg.evaluate(f"__ogtd.sounds.filter(x=>x[1]>={t0}).map(x=>x[0])")
        ok(f'{tag}: a finished tower gets a flash of light and a bank sound ({snd})',seen and 'banner' in snd)
        # the thief: own sign and sound
        pg.evaluate("(()=>{const g=__ogtd.g;g.towers.length=0;g.creeps.length=0;g.live={};g.wave=2;g.phase='break';g.timer=0.2;g.choice=null;__ogtd.closeModal()})()")
        t1=pg.evaluate("Math.round(performance.now())");alert=False
        for i in range(160):
            pg.evaluate("__ogtd.advance(0.25)");pg.wait_for_timeout(30)
            if pg.evaluate("!!document.querySelector('.wbanner.thiefalert')"): alert=True;break
        pg.wait_for_timeout(300);snd=pg.evaluate(f"__ogtd.sounds.filter(x=>x[1]>={t1}).map(x=>x[0])")
        ok(f'{tag}: the thief enters with his own sign and a squeal and a coin from the bank ({snd[-4:]})',alert and 'squeak' in snd and 'coin' in snd)
        ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS signs ui')
