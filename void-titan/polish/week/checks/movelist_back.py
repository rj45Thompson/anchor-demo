# the move list: BACK sits below the scrolling rows (never across them) and fully on screen, at three screen shapes
import sys; from _ui import *
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
with sync_playwright() as p:
    port = serve()
    for v in ('land', 'port', 'desk'):
        b, pg = page(p, port, v)
        pg.evaluate("""async()=>{const m=await import('./learn.js');const h=await import('./heroes.js');
          const ids=Object.keys(h.HEROES||h.default||{});document.querySelector('#mlBody').innerHTML=m.moveListHtml(ids[0]||0,0)+m.moveListHtml(ids[1]||0,1)}""")
        show(pg, 'movelist', hud=True)
        r = pg.evaluate("""(()=>{const q=s=>document.querySelector(s).getBoundingClientRect();const body=q('#mlBody'),back=q('#mlBack'),pan=q('#movelist .panel');
          const e=document.querySelector('#mlBody');return {body:[body.top,body.bottom],back:[back.top,back.bottom],pan:[pan.top,pan.bottom],vh:innerHeight,rows:e.scrollHeight,ch:e.clientHeight,ov:getComputedStyle(e).overflowY}})()""")
        pg.screenshot(path=f'{SHOTS}/{tag}_movelist_{v}.png')
        if r['back'][0] < r['body'][1] - 1: bad.append(f"{v}: BACK top {r['back'][0]:.0f} is above the rows' bottom {r['body'][1]:.0f}")
        if r['back'][1] > r['vh'] + 1 or r['pan'][0] < -1: bad.append(f"{v}: panel/BACK off screen {r}")
        b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   move list BACK is outside the scrolling rows'); sys.exit(1 if bad else 0)
