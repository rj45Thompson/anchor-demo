# one button style: every visible button on the menu, casino, trainer, versus, School and profile screens is the plate (grey, 6px, brown line)
# or the gold primary / gold-line selected variant; icon-only buttons may be round. Text must not spill out of its button.
import sys; from _ui import *
sys.stdout.reconfigure(encoding='utf-8')
OK = {('rgb(35, 31, 44)', 'rgb(77, 66, 50)'), ('rgb(240, 205, 122)', 'rgb(240, 205, 122)'), ('rgb(74, 56, 20)', 'rgb(240, 205, 122)'), ('rgb(35, 31, 44)', 'rgb(240, 205, 122)'), ('rgb(48, 42, 59)', 'rgb(240, 205, 122)')}
JS = """()=>[...document.querySelectorAll('button')].filter(b=>b.offsetWidth>0&&!b.closest('[hidden]')&&!b.closest('#hud,#controls,#bgrid,#bthumbs,#hdots,.bc,.bt,.dot')).map(b=>{const c=getComputedStyle(b);return {n:(b.id||b.className||'').toString().slice(0,16)+' '+b.textContent.trim().slice(0,14),r:c.borderRadius,bg:c.backgroundColor,bd:c.borderTopColor,ov:b.scrollWidth>b.clientWidth+1,len:b.textContent.trim().length}})"""
bad = []
with sync_playwright() as p:
    port = serve()
    for v in ('land', 'port', 'desk'):
        b, pg = page(p, port, v)
        for st in ('', 'pit', 'training', 'workshop', 'gate'):
            if st: pg.evaluate(f"__sbfHub.open('{st}')"); pg.wait_for_timeout(1200)
            else: pg.evaluate("__sbfHub.home&&__sbfHub.home()"); show(pg, 'gamemenu')
            if st == 'training': pg.evaluate("document.querySelector('#bTrainer').click()"); pg.wait_for_timeout(1200)
            if st == 'workshop': pg.screenshot(path=f"{SHOTS}/{'before' if '--before' in sys.argv else 'after'}_look_school_{v}.png")
            for x in pg.evaluate(JS):
                if (x['bg'], x['bd']) not in OK and not (x['bg'] == 'rgba(0, 0, 0, 0)' and x['bd'] == 'rgba(0, 0, 0, 0)'): bad.append(f"{v}/{st or 'menu'} {x['n']!r}: {x['bg']} {x['bd']}")
                elif x['r'] not in ('6px',) and not (x['len'] <= 2 and x['r'] == '50%'): bad.append(f"{v}/{st or 'menu'} {x['n']!r}: radius {x['r']}")
                if x['ov']: bad.append(f"{v}/{st or 'menu'} {x['n']!r}: text spills")
        b.close()
print(('FAIL %d: ' % len(bad)) + '; '.join(sorted(set(bad))[:14]) if bad else 'ok   one button style'); sys.exit(1 if bad else 0)
