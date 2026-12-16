# Versus draws its stage's own ledges (stage one: broken stone), not the plain mod slab; the stage-one skyline is painted layers, not extruded boxes
import sys, re; from _ui import *
VIEWS['wide'] = dict(viewport={'width': 1280, 'height': 640})
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
src = (ROOT / 'void-titan/view.js').read_text(encoding='utf8')
sun = src[src.index('  sunset(){'):src.index('  citadel(){')]
n = len(re.findall(r'BoxGeometry', sun)); layers = len(re.findall(r'skyLayer\(\{', sun))
if n or layers < 3: bad.append(f'stage-one skyline: {n} extruded box kinds, {layers} painted depth layers')
with sync_playwright() as p:
    port = serve()
    for v in ('land', 'wide'):
        b, pg = page(p, port, v)
        pg.evaluate("""()=>{const c=s=>document.querySelector(s).click();c('#bVersus');c('#vsAddC');
            if(!document.querySelector('#vsBlue .vsrow'))c('#vsRed [data-act=swap][data-i="1"]');c('#vsGo')}""")
        pg.wait_for_function("()=>{const S=__sbf.app.S;return S&&S.vs&&S.phase==='play'}", timeout=60000); pg.wait_for_timeout(6000)
        try: pg.wait_for_function("__sbf.view.platNow()===__sbf.app.S.vs.stage", timeout=15000)
        except Exception: pass
        r = pg.evaluate("({id:__sbf.view.platNow(),st:__sbf.app.S.vs.stage,ph:__sbf.app.S.phase,over:__sbf.app.S.vs.over,hook:!!__sbf.view.hook})")
        pg.screenshot(path=f'{SHOTS}/{tag}_scenery_versus_{v}.png'); print(v, r)
        if r['id'] != r['st']: bad.append(f"{v}: versus on {r['st']} draws platform set {str(r['id'])[:40]}")
        b.close()
        b, pg = page(p, port, v)
        pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],2);
            await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');m.pickBoss(A.S,'champion')}""")
        pg.wait_for_function("()=>{const S=__sbf.app.S;return S&&S.phase==='play'&&S.boss.state!=='intro'}", timeout=60000); pg.wait_for_timeout(2500)
        pg.screenshot(path=f'{SHOTS}/{tag}_scenery_fight_{v}.png'); b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   stone ledges in versus, painted skyline'); sys.exit(1 if bad else 0)
