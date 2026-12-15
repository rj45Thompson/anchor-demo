# a fight on an upright phone: TURN SIDEWAYS keeps its hint, the fight is paused, and a finger-sized LEAVE FIGHT goes back to the menu
import sys; from _ui import *
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
ST = """()=>{const v=s=>{const e=document.querySelector(s);return !!e&&e.checkVisibility()};
 return {rot:v('#rot'),hud:v('#hud'),paused:!!__sbf.app.paused,hint:v('#rot p')&&/landscape/.test(document.querySelector('#rot').innerText)}}"""
with sync_playwright() as p:
    port = serve(); b, pg = page(p, port, 'port')
    pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],2);
        await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');m.pickBoss(A.S,'knight')}""")
    pg.wait_for_function("()=>{const S=__sbf.app.S;return S&&S.phase==='play'}", timeout=30000); pg.wait_for_timeout(2000)
    s = pg.evaluate(ST); pg.screenshot(path=f'{SHOTS}/{tag}_rotate_port.png')
    for k in ('rot', 'hint', 'paused'):
        if not s[k]: bad.append(f'upright fight: {k} is false')
    btn = pg.locator('#rot button:visible', has_text='LEAVE FIGHT')
    if not btn.count(): bad.append('no LEAVE FIGHT button on the TURN SIDEWAYS card')
    else:
        bb = btn.bounding_box()
        if bb['height'] < 44: bad.append(f"button is {bb['height']:.0f}px tall, want 44")
        pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.wait_for_timeout(2500)
        t = pg.evaluate(ST); pg.screenshot(path=f'{SHOTS}/{tag}_rotate_left.png')
        if t['rot'] or t['hud']: bad.append(f'after the tap still in the fight: {t}')
        if pg.evaluate("document.querySelector('#cinema').classList.contains('cinOn')"): bad.append('the boss name card stays drawn over the menu after leaving')
    b.close()
    b, pg = page(p, port, 'land')
    if pg.evaluate(ST)['rot']: bad.append('TURN SIDEWAYS shows in landscape')
    b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   upright fight has a way out'); sys.exit(1 if bad else 0)
