# casino: reels and paytable are drawn symbols (no emoji / font glyphs), the reels rest on a line that pays nothing, the hi-lo card has a suit
import sys
from _ui import *
bad = []
with sync_playwright() as p:
    port = serve()
    for v, size in (('land', (844, 390)), ('desk', (1280, 640))):
        VIEWS[v]['viewport'] = {'width': size[0], 'height': size[1]}
        b, pg = page(p, port, v)
        pg.evaluate("document.querySelector('[data-st=pit]').click()"); pg.wait_for_timeout(2500)
        if not pg.evaluate("!!document.querySelector('#hall:not([hidden]) [data-k=slots]')"): bad.append(v + ': casino did not open'); b.close(); continue
        pg.evaluate("document.querySelector('#hall [data-k=slots]').click()"); pg.wait_for_timeout(700)
        r = pg.evaluate("""async()=>{const R=[...document.querySelectorAll('#hall .reel')],H=await import('/void-titan/hall.js');
          return {svg:R.filter(e=>e.querySelector('svg')).length,text:R.map(e=>e.textContent.trim()).join(''),syms:R.map(e=>e.querySelector('[data-sym]')?.dataset.sym),
          pay:H.slotsPay(R.map(e=>e.querySelector('[data-sym]')?.dataset.sym||'bell')),
          paysvg:document.querySelectorAll('#hall .cpays svg').length,emoji:/[\\u{1F300}-\\u{1FAFF}\\u25A4]/u.test(document.querySelector('#hallIn').textContent)}}""")
        pg.screenshot(path=f'{SHOTS}/slots-{v}.png')
        if r['svg'] != 3 or r['text']: bad.append(f'{v}: reels not drawn {r}')
        if r['pay'] != 0: bad.append(f"{v}: reels rest on a paying line {r['syms']}")
        if r['paysvg'] != 15 or r['emoji']: bad.append(f'{v}: paytable not drawn {r}')
        if v == 'desk':
            pg.evaluate("document.querySelector('#hall [data-a=spin]').click()"); pg.wait_for_timeout(2600)
            if pg.evaluate("document.querySelectorAll('#hall .reel svg').length") != 3: bad.append('desk: reels not drawn after a spin')
        pg.evaluate("document.querySelector('#hall [data-k=hilo]').click()"); pg.wait_for_timeout(700)
        pg.screenshot(path=f'{SHOTS}/hilo-{v}.png')
        if not pg.evaluate("!!document.querySelector('#hlCard svg[data-suit]')"): bad.append(v + ': hi-lo card has no suit')
        if v == 'desk':
            pg.evaluate("document.querySelector('#hall .hlb button:not([disabled])').click()"); pg.wait_for_timeout(900)
            if not pg.evaluate("!!document.querySelector('#hlCard svg[data-suit]')"): bad.append('desk: the dealt card has no suit')
        b.close()
sys.stdout.reconfigure(errors='replace')
print('FAIL ' + ' | '.join(bad) if bad else 'ok   drawn reels and paytable, resting line pays nothing, suited cards'); sys.exit(1 if bad else 0)
