# hero select: a "N / 22" counter is shown and, on a touch screen, no row of 11px dots
import sys; from _ui import *
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
with sync_playwright() as p:
    port = serve()
    for v in ('land', 'port', 'desk'):
        b, pg = page(p, port, v)
        pg.evaluate("document.querySelector('#hub')"); show(pg, 'select')
        pg.evaluate("__sbfSelect3d.goHero(2)"); pg.wait_for_timeout(1200)
        r = pg.evaluate("""(()=>{const c=document.querySelector('#hcount'),d=document.querySelector('#hdots');const vis=e=>!!e&&e.offsetWidth>0;
          const dots=[...d.children].filter(x=>x.offsetWidth>0);return {count:c?c.textContent:null,cv:vis(c),dots:dots.length,dh:dots[0]?dots[0].offsetHeight:0}})()""")
        pg.screenshot(path=f'{SHOTS}/{tag}_hero_{v}.png')
        if not (r['count'] and r['cv'] and r['count'].startswith('3 / ')): bad.append(f'{v}: counter {r}')
        if v != 'desk' and r['dots'] and r['dh'] < 24: bad.append(f"{v}: {r['dots']} dots {r['dh']}px tall on touch")
        b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   hero counter shown, no tiny dots on touch'); sys.exit(1 if bad else 0)
