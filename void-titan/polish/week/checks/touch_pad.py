# touch fight: the move stick is a visible ring (>= ~40% opacity) and every special button carries its short name on screen
import sys; from _ui import *
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
with sync_playwright() as p:
    port = serve()
    for v in ('land', 'port', 'desk'):
        b, pg = page(p, port, v)
        pg.evaluate("__sbf.startLocal([0],0,'champion')"); pg.wait_for_timeout(2500)
        if v == 'port': pg.evaluate("document.querySelector('#rot').style.display='none'")
        r = pg.evaluate("""(()=>{const st=document.querySelector('.stick'),sp=[...document.querySelectorAll('#controls .sp')];
          const o=st?+getComputedStyle(st).opacity:null;const bc=st?getComputedStyle(st).borderTopColor:'';
          const a=(bc.match(/[\\d.]+/g)||[]).map(Number);const ring=st?(a.length>3?a[3]:1)*o:0;
          return {stick:!!st,ring,sp:sp.map(s=>{const n=s.querySelector('.nm');const r=n?n.getBoundingClientRect():null;return {name:n?n.textContent.trim():'',vis:!!r&&r.width>0&&getComputedStyle(n).visibility!=='hidden',inside:!!r&&r.bottom<=innerHeight&&r.right<=innerWidth}})}})()""")
        pg.screenshot(path=f'{SHOTS}/{tag}_touch_{v}.png')
        if v != 'desk':
            if not r['stick']: bad.append(f'{v}: no stick')
            elif r['ring'] < 0.35: bad.append(f"{v}: stick ring only {r['ring']:.2f} opaque")
            for s in r['sp']:
                if not (s['name'] and s['vis'] and s['inside']): bad.append(f'{v}: special without a visible name {s}')
        b.close()
print('FAIL ' + '; '.join(bad[:8]) if bad else 'ok   stick ring visible, specials named'); sys.exit(1 if bad else 0)
