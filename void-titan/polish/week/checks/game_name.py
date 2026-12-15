# one name: BOSS RIPPER on every Boss Ripper screen; "Community Game Builder" only on the School screen (#mods)
import sys, re; from _ui import *
bad = []
with sync_playwright() as p:
    port = serve(); b, pg = page(p, port, 'land')
    t = pg.evaluate("""(()=>{const o=[];o.push(['title',document.title]);o.push(['og',document.querySelector('meta[property="og:title"]').content]);o.push(['desc',document.querySelector('meta[name=description]').content]);o.push(['aria',document.querySelector('#view').getAttribute('aria-label')]);
      for(const c of document.querySelectorAll('.card')){if(c.id==='mods')continue;for(const e of c.querySelectorAll('h1,h2,.kick'))o.push([c.id+' '+e.tagName,e.textContent])}return o})()""")
    for k, v in t:
        if re.search(r'community\s*game\s*builder|the arcade|bossripperpro', v, re.I): bad.append(f'{k}: {v.strip()!r}')
    ok_school = pg.evaluate("/community game builder/i.test(document.querySelector('#mods .kick').textContent)")
    if not ok_school: bad.append('School screen lost its Community Game Builder kicker')
    b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   one game name'); sys.exit(1 if bad else 0)
