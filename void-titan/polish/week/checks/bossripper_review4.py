# review-bossripper-4: run = LEAVE with bosses beaten in this run asks for a second tap; cancel = FINDING A FIGHT has a CANCEL that stays cancelled; pause = LEAVE FIGHT in the pause menu asks too
import sys; from _ui import *
case = sys.argv[1]; bad = []
def vis(pg, s): return pg.evaluate("s=>document.querySelector(s).checkVisibility()", s)
with sync_playwright() as p:
    port = serve(); b, pg = page(p, port, 'land', '?offline&play')
    pg.wait_for_timeout(1500)
    click = lambda s: (pg.evaluate("s=>document.querySelector(s).click()", s), pg.wait_for_timeout(700))
    pg.evaluate('__sbf.hub.home()'); pg.wait_for_timeout(1200)
    if case == 'run':
        for btn, ph in (('#bsLeave', 'select'), ('#bLeave', 'end')):
            pg.evaluate("""ph=>{const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);A.S.done=['knight','x2','x3'];
              if(ph==='end'){A.S.phase='end';A.S.win=true;A.S.bossId='knight';A.paused=true}}""", ph)
            if ph == 'end': pg.evaluate("()=>{const A=__sbf.app;A.screen='#end';for(const c of document.querySelectorAll('.card'))if(c.id!=='rot')c.hidden=c.id!=='end'}")
            pg.wait_for_timeout(1500)
            click(btn)
            if pg.evaluate("__sbf.app.role") != 'local': bad.append(f'one tap on {btn} threw away a run with 3 bosses beaten'); continue
            t = pg.evaluate("s=>document.querySelector(s).textContent", btn)
            if 'RUN' not in t: bad.append(f'{btn} does not say the run will end: {t!r}')
            if vis(pg, btn): pg.screenshot(path=f'{SHOTS}/br4_run_{ph}.png')
            click(btn)
            if pg.evaluate("__sbf.app.role") == 'local': bad.append(f'the second tap on {btn} does not leave')
        pg.evaluate("()=>{const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0)}"); pg.wait_for_timeout(1200)
        click('#bsLeave')
        if pg.evaluate("__sbf.app.role") == 'local': bad.append('LEAVE asks even with nothing to lose')
    elif case == 'pause':
        pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);A.S.done=['x1','x2','x3'];
          await __sbf.view.loadBoss('knight');m.pickBoss(A.S,'knight')}""")
        pg.wait_for_function("()=>__sbf.app.S&&__sbf.app.S.phase==='play'", timeout=30000); pg.wait_for_timeout(2500)
        pg.evaluate('__sbf.menus.openPause()'); pg.wait_for_timeout(900)
        click('#pmLeave')
        if pg.evaluate("__sbf.app.role") != 'local': bad.append('one tap on LEAVE FIGHT threw away a run with 3 bosses beaten')
        else:
            if not vis(pg, '#pausemenu'): bad.append('the pause menu closed on the first tap')
            pg.screenshot(path=f'{SHOTS}/br4_run_pause.png')
            click('#pmLeave')
            if pg.evaluate("__sbf.app.role") == 'local': bad.append('the second tap on LEAVE FIGHT does not leave')
    else:
        pg.evaluate("""()=>{window.__socks=[];window.WebSocket=class{constructor(u){this.readyState=0;__socks.push(this)}send(){}close(){this.readyState=3;this.onclose&&this.onclose()}}}""")
        click('#bQuick'); pg.wait_for_timeout(2500); click('#bFight')
        if not vis(pg, '#loadcard'): bad.append('no waiting card')
        h = pg.evaluate("(()=>{const e=document.querySelector('#lcCancel');return e&&e.checkVisibility()?e.getBoundingClientRect().height:0})()")
        pg.screenshot(path=f'{SHOTS}/br4_cancel.png')
        if h < 39: bad.append(f'FINDING A FIGHT has no finger-sized CANCEL ({h} px)')
        else:
            click('#lcCancel')
            if not vis(pg, '#gamemenu'): bad.append('CANCEL does not return to the menu')
            if pg.evaluate("__socks.some(s=>s.readyState!==3)"):
                pg.evaluate("__socks.at(-1).onmessage({data:JSON.stringify({t:'welcome',id:7})})"); pg.wait_for_timeout(800)
                if pg.evaluate("__sbf.app.role") == 'guest': bad.append('a room that answers after CANCEL pulls you into the fight')
            pg.wait_for_timeout(10500)
            if pg.evaluate("document.body.innerText.includes('did not answer')"): bad.append('the cancelled search still reports its timeout')
    b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
