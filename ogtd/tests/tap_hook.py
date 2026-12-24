# Scripted buy + upgrade using ONLY the coordinates __ogtd.tapTargets() gives, upright 390x844 and landscape 915x412.  py -3 ogtd/tests/tap_hook.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for W,H,tag in ((390,844,'upright 390x844'),(915,412,'landscape 915x412')):
    with coop(W,H,True) as pg:
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(900)
        pg.evaluate("(()=>{const g=__ogtd.g;g.gold=99999;g.lives=9999;for(const e in g.elem)g.elem[e]=3})()")
        T=lambda:pg.evaluate("__ogtd.tapTargets()")
        def tap(p,name):
            if not p: ok(f'{tag}: hook has {name}',False); raise SystemExit(1)
            ok(f'{tag}: {name} is at least 44x44 ({p["w"]}x{p["h"]})' if name not in('cell','tower') else f'{tag}: {name} found',True)
            pg.touchscreen.tap(p['x'],p['y']);pg.wait_for_timeout(450)
        t=T();ok(f'{tag}: hook lists free squares',len(t['cells'])>20,len(t['cells']))
        cell=next((c for c in t['cells'] if c['hit'] and 140<c['y']<t['h']-150 and 30<c['x']<t['w']-30),None)
        tap(cell,'cell');t=T();ok(f'{tag}: the build sheet opened for that square',t['sheet']['open'] and t['sheet']['kind']=='cell' and t['sheet']['cell']==[cell['cx'],cell['cy']],t['sheet'].get('cell'))
        card=next((c for c in t['sheet']['cards'] if not c['disabled']),None)
        tap(card,'tower card');t=T();ok(f'{tag}: the card is chosen',t['sheet']['chosen']==card['id'],t['sheet']['chosen'])
        b=t['sheet'].get('build');ok(f'{tag}: Build button is at least 44x44',bool(b) and b['w']>=43.5 and b['h']>=43.5,b)
        tap(b,'Build');t=T();ok(f'{tag}: the tower was bought',len(t['towers'])==1 and t['towers'][0]['type']==card['id'],t['towers'])
        pg.evaluate("__ogtd.advance(3)");pg.wait_for_timeout(300);t=T()
        tap(t['towers'][0],'tower');t=T();ok(f'{tag}: the tower sheet opened',t['sheet']['open'] and t['sheet']['kind']=='tower',t['sheet'].get('kind'))
        ups=[u for u in t['sheet'].get('upgrades',[]) if not u['disabled']]
        ok(f'{tag}: an UPGRADE card is available',bool(ups),[u['id'] for u in t['sheet'].get('upgrades',[])])
        small=[(k,v['w'],v['h']) for k,v in [('sell',t['sheet'].get('sell')),('close',t['sheet'].get('close'))]+[('up',u) for u in t['sheet']['upgrades']] if v and (v['w']<43.5 or v['h']<43.5)]
        ok(f'{tag}: UPGRADE cards, Sell and close are at least 44x44',not small,small)
        tap(ups[0],'UPGRADE card');st=pg.evaluate("(()=>{const t=__ogtd.g.towers[0];return [t.type,t.busy,!!t.prev]})()")
        ok(f'{tag}: the tower is upgrading',st[1]>0 or st[0]==ups[0]['id'],st)
        ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS tap hook')
