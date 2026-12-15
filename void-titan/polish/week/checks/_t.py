import sys, json, collections; from _ui import *
sys.stdout.reconfigure(encoding='utf-8')
JS="""()=>[...document.querySelectorAll('button, .chip, [class*=pill], .stp, [class*=step]')].filter(b=>b.offsetWidth>0&&!b.closest('[hidden]')).map(b=>{const c=getComputedStyle(b);return [(b.id||b.className||'').toString().slice(0,14),b.textContent.trim().slice(0,10),c.borderRadius,c.backgroundColor,c.borderTopColor,c.fontFamily.slice(0,10),c.fontSize,b.scrollWidth>b.clientWidth+1?'OVERFLOW':'']})"""
with sync_playwright() as p:
    port=serve(); b,pg=page(p,port,'land')
    for st in ('pit','training','workshop'):
        pg.evaluate(f"__sbfHub.open('{st}')"); pg.wait_for_timeout(1500)
        if st=='training': pg.evaluate("document.querySelector('#bTrainer').click()"); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{SHOTS}/before_look_{st}_land.png')
        r=pg.evaluate(JS); print('##',st,len(r))
        for k,v in collections.Counter(tuple(x[2:7]) for x in r).items(): print(v,k)
        for x in r:
            if x[7]: print(x)
    b.close()
