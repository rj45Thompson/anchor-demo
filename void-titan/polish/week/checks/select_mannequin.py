# hero select: a stick hero is drawn only when it is the one in the middle, never as a gold/white mannequin beside a modelled hero
import sys; from _ui import *
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
VIEWS['desk'] = dict(viewport={'width': 1280, 'height': 640})
with sync_playwright() as p:
    port = serve()
    for v in ('land', 'desk'):
        b, pg = page(p, port, v); None
        for _ in range(12):
            if not pg.evaluate("document.querySelector('#lobby').hidden"): break
            pg.keyboard.press('KeyE'); pg.wait_for_timeout(1500)
        pg.wait_for_timeout(2500); pg.evaluate("__sbfHub.open('mirror')"); pg.wait_for_timeout(2500)
        for i, want in ((0, []), (19, []), (21, ['Sketch']), (20, ['Doodle']), (0, [])):
            pg.evaluate(f"__sbfSelect3d.goHero({i})"); pg.wait_for_timeout(4500)
            r = pg.evaluate("__sbfSelect3d.probe().sticks")
            if r != want: bad.append(f'{v} hero {i}: stick figures drawn {r}, want {want}')
        pg.screenshot(path=f'{SHOTS}/{tag}_mannequin_{v}.png'); b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   stick heroes show only when selected'); sys.exit(1 if bad else 0)
