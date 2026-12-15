# TURN SIDEWAYS must not print over open menus (pause, settings, move list) on an upright phone; alone it must be opaque
import sys; from _ui import *
bad = []
with sync_playwright() as p:
    port = serve()
    b, pg = page(p, port, 'port')
    for ids in (['pausemenu'], ['settings'], ['movelist']):
        show(pg, *ids, hud=True)
        d = pg.evaluate("getComputedStyle(document.querySelector('#rot')).display")
        pg.screenshot(path=f"{SHOTS}/{'before' if '--before' in sys.argv else 'after'}_rot_{ids[0]}_port.png")
        if d != 'none': bad.append(f'{ids[0]}: #rot display={d} over an open menu')
    show(pg, hud=True)
    bg = pg.evaluate("(()=>{const e=document.querySelector('#rot');return [getComputedStyle(e).display,getComputedStyle(e).backgroundColor]})()")
    pg.screenshot(path=f"{SHOTS}/{'before' if '--before' in sys.argv else 'after'}_rot_alone_port.png")
    if bg[0] == 'none': bad.append('#rot hidden in a bare fight')
    elif 'rgba' in bg[1] and not bg[1].endswith(', 1)'): bad.append(f'#rot background not opaque: {bg[1]}')
    b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   rot card hidden over menus, opaque alone'); sys.exit(1 if bad else 0)
