# The menu button is named after the screen it opens, and the credits-name placeholder fits its field (phone both ways + desktop)
import sys; from _ui import *
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
M = """()=>{const e=document.querySelector('#sName');if(!e)return 'no name field';const s=getComputedStyle(e),x=document.createElement('canvas').getContext('2d');
 x.font=s.font;const need=x.measureText(e.placeholder).width+(parseFloat(s.letterSpacing)||0)*e.placeholder.length,room=e.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight);
 return need>room?'placeholder cut: needs '+Math.round(need)+'px, has '+Math.round(room):''}"""
with sync_playwright() as p:
    port = serve()
    for v in ('port', 'land', 'desk', 'wide'):
        if v == 'wide': VIEWS[v] = dict(viewport={'width': 1280, 'height': 640})
        b, pg = page(p, port, v, '')
        t = pg.evaluate("""()=>{const b=document.querySelector('[data-st=workshop]');return b.textContent.replace(/\u00a0/g,' ')}""")
        if t != 'BUILD WITH US': bad.append(f'{v}: button says {t}')
        pg.evaluate("()=>document.querySelector('[data-st=workshop]').click()"); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{SHOTS}/{tag}_school_{v}.png')
        out = pg.evaluate(M)
        if out: bad.append(f'{v}: {out}')
        b.close()
print('FAIL ' + ' | '.join(bad) if bad else 'ok   BUILD WITH US opens BUILD WITH US, placeholder fits'); sys.exit(1 if bad else 0)
