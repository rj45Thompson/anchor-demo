# review-bossripper-5: end = a tap in the first moment of the results card does nothing; sell = selling an Armory item asks for a second tap; stakes = bets staked but not placed survive looking at another boss
import sys; from _ui import *
case = sys.argv[1]; bad = []
with sync_playwright() as p:
    port = serve(); b, pg = page(p, port, 'land', '?offline&play')
    pg.wait_for_timeout(1500)
    pg.evaluate('__sbf.hub.home()'); pg.wait_for_timeout(1200)
    if case == 'end':
        pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
          await __sbf.view.loadBoss('knight');m.pickBoss(A.S,'knight')}""")
        pg.wait_for_function("()=>__sbf.app.S&&__sbf.app.S.phase==='play'", timeout=30000); pg.wait_for_timeout(2500)
        pg.evaluate("()=>{const S=__sbf.app.S;S.phase='end';S.win=false}")
        pg.wait_for_function("()=>!document.querySelector('#end').hidden", polling=30, timeout=30000)
        pg.evaluate("""()=>{window.__got=0;document.querySelector('#bLeave').onclick=()=>__got++}""")
        def tap():
            pg.evaluate("""()=>{const e=document.querySelector('#bLeave');e.scrollIntoView({block:'center'});for(const a of e.closest('.card').getAnimations({subtree:true}))a.finish()}""")
            r = pg.evaluate("(()=>{const r=document.querySelector('#bLeave').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
            pg.touchscreen.tap(*r); pg.wait_for_timeout(120)
        tap()
        if pg.evaluate('__got'): bad.append('a tap as the results card appears already presses BACK TO MENU')
        pg.wait_for_timeout(1500); tap()
        if pg.evaluate('__got') != 1: bad.append('BACK TO MENU does not work after the first moment')
    elif case == 'sell':
        def click(s): pg.evaluate("s=>document.querySelector(s).click()", s); pg.wait_for_timeout(600)
        pg.evaluate("""()=>{window.__L=['a','b'];const ids=__L;window.__api={list:()=>__L,coins:()=>500,price:()=>100,refund:()=>70,whyNot:()=>'',buy(){},sell:i=>__L.splice(i,1)}}""")
        pg.evaluate("""async()=>{const m=await import('./sim.js');__L.splice(0,2,m.ITEMS[0].id,m.ITEMS[1].id);__sbfShop.browse(()=>{},__api)}"""); pg.wait_for_timeout(1500)
        click('#shop [data-lsell="0"]')
        if pg.evaluate('__L.length') != 2: bad.append('one tap on an item in the loadout sold it')
        else:
            t = pg.evaluate("document.querySelector('#shop [data-lsell=\"0\"]').textContent")
            if 'TAP AGAIN' not in t: bad.append(f'the slot does not say a second tap sells: {t!r}')
            pg.screenshot(path=f'{SHOTS}/br5_sell.png')
            click('#shop [data-lsell="0"]')
            if pg.evaluate('__L.length') != 1: bad.append('the second tap does not sell')
            click('#shop [data-lsell="0"]')
            if pg.evaluate('__L.length') != 1: bad.append('the item that moved into the slot was sold by one tap')
        click('#shop [data-close]')
        pg.evaluate("""async()=>{const m=await import('./sim.js');window.__id=m.ITEMS[0].id;const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);A.S.heroes?0:0}""")
        pg.wait_for_timeout(2500)
        pg.evaluate("""()=>{const S=__sbf.app.S,h=(S.h||S.heroes)[0];h.items=[__id];window.__h=h;__sbfShop.open()}"""); pg.wait_for_timeout(1500)
        click('#shop [data-sell="0"]')
        if pg.evaluate('__h.items.length') != 1: bad.append('one tap on a backpack item sold it between bosses')
        else:
            click('#shop [data-sell="0"]')
            if pg.evaluate('__h.items.length') != 0: bad.append('the second tap does not sell between bosses')
    else:
        def click(s): pg.evaluate("s=>document.querySelector(s).click()", s); pg.wait_for_timeout(600)
        pg.evaluate("__sbf.app.settings.sound=false")
        pg.evaluate("__sbf.betWallet.add(500,'check');__sbf.bets.openSlip({})"); pg.wait_for_timeout(1500)
        if pg.evaluate("document.querySelector('#bets').hidden"): print('FAIL bets card did not open'); sys.exit(2)
        v = lambda: pg.evaluate("[...document.querySelectorAll('#bpRows .bv')].map(e=>e.textContent)")
        click('#bpRows .bprow [data-a=plus]')
        before = v()
        if not any(x != '0' for x in before): print('FAIL could not stake', before); sys.exit(2)
        click('#bets [data-a=bnext]'); click('#bets [data-a=bprev]')
        if v() != before: bad.append(f'staked {before}, looked at the next boss and came back to {v()}')
    b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
