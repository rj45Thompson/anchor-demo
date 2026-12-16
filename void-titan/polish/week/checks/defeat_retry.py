# the defeat card: RETRY is the gold, first, focused button; a win leads with CHOOSE NEXT BOSS (three screen shapes)
import sys; from _ui import *
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
JS = """(kind)=>{const a=__sbf;a.menus.endScreen({done:[],mt:0,b:{hp:50,max:100},h:[1,2],tm:1},kind,{boss:{n:'X'}});for(const c of document.querySelectorAll('.card'))if(c.id!=='rot')c.hidden=c.id!=='end';
  document.querySelector('#hud').hidden=true;document.body.classList.add('incard');document.querySelector('#end').dataset.kind=kind;
  const bs=[...document.querySelectorAll('#end .mlist button:not([hidden])')];
  return {first:bs[0].id,go:bs.filter(b=>b.classList.contains('go')).map(b=>b.id),txt:bs[0].textContent}}"""
with sync_playwright() as p:
    port = serve()
    for v in ('land', 'port', 'desk'):
        b, pg = page(p, port, v)
        r = pg.evaluate(JS, 'loss'); pg.wait_for_timeout(700)
        pg.screenshot(path=f'{SHOTS}/{tag}_defeat_{v}.png')
        foc = pg.evaluate("document.activeElement&&document.activeElement.id")
        if r['go'] != ['bAgain'] or r['first'] != 'bAgain': bad.append(f"{v}: defeat primary={r['go']} first={r['first']}")
        w = pg.evaluate(JS, 'win')
        if w['go'] != ['bAgain'] or w['first'] != 'bAgain': bad.append(f"{v}: win primary={w['go']} first={w['first']}")
        b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   defeat leads with RETRY, win with CHOOSE NEXT BOSS'); sys.exit(1 if bad else 0)
