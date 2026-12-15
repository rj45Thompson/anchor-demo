# Versus team card on a phone: every hero's name is readable in full (not squeezed out by the arrows), upright and sideways
import sys; from _ui import *
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
M = """()=>{const out=[];for(const t of ['#vsRed','#vsBlue']){const e=document.querySelector(t+' .vsnm'),own=e.textContent;
 for(const n of new Set([own,...__sbf.ROSTER.map(c=>c.n)])){e.textContent=n;const r=e.getBoundingClientRect(),c=e.closest('.vsteam').getBoundingClientRect();
  if(r.width<40||e.scrollWidth>e.clientWidth+1||r.left<c.left||r.right>c.right)out.push(t+' '+n+' '+Math.round(r.width)+'/'+e.scrollWidth+'px')}
 e.textContent=own}return out}"""
with sync_playwright() as p:
    port = serve()
    for v in ('port', 'land'):
        b, pg = page(p, port, v)
        pg.evaluate("""()=>{const c=s=>document.querySelector(s).click();c('#bVersus');c('#vsAddC');
            if(!document.querySelector('#vsBlue .vsrow'))c('#vsRed [data-act=swap][data-i="1"]')}""")
        show(pg, 'vsset'); pg.screenshot(path=f'{SHOTS}/{tag}_versus_{v}.png')
        out = pg.evaluate(M)
        if out: bad.append(f'{v}: {len(out)} names cut, e.g. ' + '; '.join(out[:3]))
        b.close()
print('FAIL ' + ' | '.join(bad) if bad else 'ok   every hero name shows in full'); sys.exit(1 if bad else 0)
