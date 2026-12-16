# the victory card: CHOOSE NEXT BOSS is the gold, first, focused button, and the beaten boss is still in the picture (face on screen, above the floor line)
import sys; from _ui import *
VIEWS['wide'] = dict(viewport={'width': 1280, 'height': 640})
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
with sync_playwright() as p:
    port = serve()
    for v in ('land', 'wide'):
        b, pg = page(p, port, v)
        pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],2);
            await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');m.pickBoss(A.S,'champion')}""")
        pg.wait_for_function("()=>{const S=__sbf.app.S;return S&&S.phase==='play'&&S.boss.state!=='intro'}", timeout=60000)
        pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()")
        pg.wait_for_selector('#end', state='visible', timeout=90000); pg.wait_for_timeout(3500)
        r = pg.evaluate("""()=>{const bs=[...document.querySelectorAll('#end .mlist button:not([hidden])')],f=__sbf.view.faceRect();
          return {first:bs[0].id,txt:bs[0].textContent,go:bs.filter(b=>b.classList.contains('go')).map(b=>b.id),foc:document.activeElement&&document.activeElement.id,
          face:f&&[f.left,f.top,f.right,f.bottom].map(Math.round),w:innerWidth,h:innerHeight}}""")
        pg.screenshot(path=f'{SHOTS}/{tag}_victory_{v}.png'); print(v, r)
        if r['go'] != ['bAgain'] or r['first'] != 'bAgain' or r['foc'] != 'bAgain': bad.append(f"{v}: primary={r['go']} first={r['first']} focus={r['foc']}")
        f = r['face']
        if not f or not (f[3] > 0 and f[1] < r['h'] * .6 and f[2] > 0 and f[0] < r['w']): bad.append(f"{v}: beaten boss's face not in the picture: {f}")
        b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   victory leads with CHOOSE NEXT BOSS over the beaten boss'); sys.exit(1 if bad else 0)
