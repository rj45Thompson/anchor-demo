# Balance branch check (guided game): the three effect states on the build cards, the sign / sheet / pause texts, a saved run loads, and the producer's three wave-sign rows.
#   py -3 ogtd/tests/balance_ui.py after|before        (before = stills of rows 1-3 only, on a build without the balance change)
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
TAG=sys.argv[1] if len(sys.argv)>1 else 'after'
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
with coop(390,844,True) as pg0:
    base=pg0.url.replace('coop.html','')
for W,H,fmt in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        base=pg.url.replace('coop.html','')
        def T(): return pg.evaluate("__ogtd.tapTargets()")
        # rows 1-3: wave 15 (thief plate over the old hint), wave 20 (boss warning, rings), long boss name
        for n in (15,20,10):
            pg.goto(base+f'?test=1&wave={n}',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1500)
            pg.evaluate("(()=>{__ogtd.g.timer=0.2})()")
            shots=[]
            for i in range(60):
                pg.wait_for_timeout(250)
                st=pg.evaluate("(()=>({plates:[...document.querySelectorAll('.wbanner')].map(x=>({t:x.innerText.replace(/\\n/g,' | '),w:x.scrollWidth,cw:x.clientWidth,wt:(x.querySelector('.wt')||{}).scrollWidth,wc:(x.querySelector('.wt')||{}).clientWidth,ell:(x.querySelector('.wt')?getComputedStyle(x.querySelector('.wt')).textOverflow:'')})),toast:document.querySelector('#toast.show')?document.querySelector('#toast').textContent:''}))()")
                if st['plates'] and not shots: pg.screenshot(path=OUT+f'ogtd_{TAG}_wave{n}_plate_{fmt}.png');shots.append(st)
                if st['plates'] and TAG=='after':
                    if n==15: ok(f'{fmt} wave 15: no old "first tower" hint under a new plate',not st['toast'],st['toast'])
                    if n in (10,20): ok(f'{fmt} wave {n}: boss plate text never truncated {st["plates"][0]["t"]}',st['plates'][0]['ell']!='ellipsis' and st['plates'][0]['wt']<=st['plates'][0]['wc']+1)
                if shots and (n==20 or i>=30): break
            if n==20:
                alive="__ogtd.g.creeps.some(c=>c.rank==='boss'&&c.hp>0)"
                for i in range(160):
                    if pg.evaluate(alive) or pg.evaluate("__ogtd.g.wave")>20: break
                    pg.wait_for_timeout(250)
                pg.wait_for_timeout(1500)
                info=pg.evaluate("(()=>({wave:__ogtd.g.wave,boss:__ogtd.g.creeps.filter(c=>c.rank==='boss'&&c.hp>0).length}))()")
                if TAG=='after': ok(f'{fmt} wave 20: still taken during the fight with the Brood Queen alive {info}',info['wave']==20 and info['boss']>=1)
                pg.screenshot(path=OUT+f'ogtd_{TAG}_wave20_fight_{fmt}.png')
            if n==15 and TAG=='before': pass
        if TAG!='after': continue
        # the three effect states on the build cards
        pg.goto(base+'?test=1&wave=8',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1200)
        pg.evaluate("(()=>{const g=__ogtd.g;for(const e in g.elem)g.elem[e]=3;g.towers.length=0;g.creeps.length=0;g.live={};g.phase='break';g.timer=60;__ogtd.closeModal()})()");pg.wait_for_timeout(500)
        c=T()['good'][0];pg.touchscreen.tap(c['x'],c['y']);pg.wait_for_timeout(700)
        fx=pg.evaluate("[...document.querySelectorAll('#sheet .card[data-fx]')].map(b=>[b.dataset.tower,b.dataset.fx,(b.querySelector('.fxb')||{}).textContent])")
        kinds=sorted(set(x[1] for x in fx))
        ok(f'{fmt}: the build cards show three states apart (good / half / weak) {fx}',kinds==['good','half','weak'] and sum(1 for x in fx if x[1]=='good')==1 and sum(1 for x in fx if x[1]=='weak')==1)
        ok(f'{fmt}: each state has its own shape mark',len(set(x[2].split()[0] for x in fx))==3)
        geo=pg.evaluate("[...document.querySelectorAll('#sheet .card[data-fx]')].map(b=>{const f=b.querySelector('.fxb').getBoundingClientRect(),i=b.querySelector('img').getBoundingClientRect(),p=b.querySelector('i').getBoundingClientRect();const ov=(a,c)=>Math.max(0,Math.min(a.right,c.right)-Math.max(a.left,c.left))*Math.max(0,Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top));return [Math.round(f.width),Math.round(f.height),Math.round(ov(f,i)),Math.round(ov(f,p))]})")
        ok(f'{fmt}: badges are small ({geo}) and never cover the price',all(x[0]<=44 and x[1]<=18 and x[3]==0 for x in geo))
        pg.screenshot(path=OUT+f'ogtd_after_cards3_{fmt}.png')
        pg.keyboard.press('Escape');pg.wait_for_timeout(300)
        # the wave sign and the details (tip text)
        pg.evaluate("document.querySelector('#nextInfo').click()");pg.wait_for_timeout(500)
        more=pg.evaluate("(document.querySelector('#nextMore')||{}).innerText||''")
        ok(f'{fmt}: the sign details say triple / half, and no "double"',('triple' in more.lower()) and ('double' not in more.lower()),more[:160])
        pg.screenshot(path=OUT+f'ogtd_after_sign_details_{fmt}.png')
        pg.evaluate("document.querySelector('#nextInfo').click()");pg.wait_for_timeout(200)
        # tower sheet with the x-vs line: build a Fire Watchtower and open its sheet
        pg.evaluate("(()=>{const g=__ogtd.g,S=__ogtd.S;const t=S.makeTower(g,'FIRE ARCHER',5,8);t.busy=0;g.towers.push(t)})()");pg.wait_for_timeout(500)
        tt=T()['towers'][0];pg.touchscreen.tap(tt['x'],tt['y']);pg.wait_for_timeout(700)
        mul=pg.evaluate("(document.querySelector('#sheet .mul')||{}).textContent||''");sl=pg.evaluate("(()=>{const e=document.querySelector('#sheet .mulline');const sh=document.querySelector('#sheet').getBoundingClientRect();if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.right),Math.round(sh.right)]})()")
        ok(f'{fmt}: the effect line has its own line, inside the sheet {sl}',bool(sl) and sl[0]<=sl[1])
        ok(f'{fmt}: the tower sheet shows the effect line with a shape mark ({mul})',len(mul)>2 and mul[0] in '\u25B2\u25AC\u25BC')
        pg.screenshot(path=OUT+f'ogtd_after_towersheet_{fmt}.png');pg.keyboard.press('Escape');pg.wait_for_timeout(300)
        # the paused menu: words + table
        pg.click('#bMenu');pg.wait_for_timeout(500);hp=pg.evaluate("(document.querySelector('.modal.menu .help')||{}).innerText||''")
        ok(f'{fmt}: the paused help says Right element: triple, Wrong one: half, Weak here',('Right element' in hp) and ('Wrong one' in hp) and ('Weak here' in hp),hp[:120])
        pg.screenshot(path=OUT+f'ogtd_after_pausehelp_{fmt}.png');pg.click('.modal.menu .btn:has-text("Resume")');pg.wait_for_timeout(300)
        # saved run: write the running game as the old save format, reload, Continue
        pg.evaluate("localStorage.setItem('ogtd-save-v1',JSON.stringify(Object.assign({v:1},JSON.parse(JSON.stringify(__ogtd.g)))))")
        pg.goto(base,wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(1200)
        has=pg.evaluate("[...document.querySelectorAll('button')].some(b=>/^Continue/.test(b.textContent))")
        ok(f'{fmt}: a saved run offers Continue',has)
        if has:
            pg.click('button:has-text("Continue")');pg.wait_for_timeout(800);pg.evaluate("(()=>{__ogtd.g.timer=0.1})()");pg.wait_for_timeout(5000)
            ok(f'{fmt}: the saved run continues under the new numbers ({pg.evaluate("[__ogtd.g.wave,__ogtd.g.towers.length,__ogtd.g.phase]")})',pg.evaluate("__ogtd.g.towers.length")>=1)
        ok(f'{fmt}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS balance ui')
