"""Does the save mark stay out of the way? (aaa-saved-toast)

    py void-titan/polish/tools/savemark_probe.py OUT

step 1: a first visit shows no save mark. step 2: a fight shows none while the HUD or the end card is up, then one on the next menu.
step 3: buying in the Armory shows it, over no button, at 1280x640, 800x400 and 390x844. step 2a: a placed bet and a settings save show
none. Exit 1 on a miss, 3 on a page error. One headless browser.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow as mf
from shop_fit_probe import HUB
from playwright.sync_api import sync_playwright

# every time the mark turns on, and every time it is on while the fight HUD shows
WATCH = """addEventListener('DOMContentLoaded',()=>{const t=document.getElementById('saveTick'),h=document.getElementById('hud');window.__marks=[];window.__inFight=0;let was=false;
  const see=()=>{const on=t.classList.contains('on');if(on&&!was)__marks.push({hud:!h.hidden});if(on&&!h.hidden)__inFight++;was=on};
  new MutationObserver(see).observe(t,{attributes:true});new MutationObserver(see).observe(h,{attributes:true})})"""
OVER = """()=>{const m=document.getElementById('saveTick').getBoundingClientRect();
  return [...document.querySelectorAll('button,input,select,a')].filter(e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})).filter(e=>{const r=e.getBoundingClientRect();
    return r.width&&r.left<m.right&&r.right>m.left&&r.top<m.bottom&&r.bottom>m.top}).map(e=>(e.id||e.textContent.trim().slice(0,30)))}"""
PURSE = "(()=>{const d=__sbf.save.data;d.wallet.coins=1000;d.wallet.earned=Math.max(d.wallet.earned,1000);__sbf.save.save('probe purse')})()"
READY = "window.__sbf&&window.__sbf.view&&window.__sbfShop&&window.__sbfCinema"


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/"
    errors, bad = [], []

    def check(name, ok, got):
        print(f"{name}: {'PASS' if ok else 'FAIL'} {got}")
        if not ok: bad.append(name)

    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            def page(w, h, touch, seen=True):
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script(WATCH)
                if seen: pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function(READY, timeout=60000)
                return ctx, pg

            ctx, pg = page(1280, 640, False, seen=False); pg.wait_for_timeout(6000)
            pg.screenshot(path=str(out / "first_1280x640.png"))
            check("1 first visit", pg.evaluate("__marks.length") == 0, f"{pg.evaluate('__marks.length')} marks")
            ctx.close()

            for w, h, touch in ((1280, 640, False), (800, 400, True), (390, 844, True)):
                ctx, pg = page(w, h, touch); pg.wait_for_timeout(1200)
                pg.evaluate(PURSE); pg.evaluate("document.querySelector('#bEnter').click()"); pg.wait_for_timeout(2500)
                pg.evaluate(HUB); pg.wait_for_timeout(600); pg.keyboard.press("e")
                pg.wait_for_selector("#shop:not([hidden])", timeout=20000); pg.wait_for_timeout(1500)
                before = pg.evaluate("__marks.length")
                pg.evaluate("document.querySelector('#shop [data-lbuy=\"vest\"]').click()"); pg.wait_for_timeout(500)
                shown = pg.evaluate("__marks.length") - before
                over = pg.evaluate(OVER); pg.screenshot(path=str(out / f"bought_{w}x{h}.png"))
                check(f"3 purchase {w}x{h}", shown == 1 and not over, f"{shown} mark, over buttons {over}")
                ctx.close()

            ctx, pg = page(1280, 640, False); w = mf.Walker(pg, "savemark", errors)
            pg.evaluate(PURSE)
            n = pg.evaluate("__marks.length")
            pg.evaluate("__sbf.save.save('settings');__sbf.save.save('pit bet stake');__sbf.save.save('slip placed')"); pg.wait_for_timeout(300)
            check("2a other saves", pg.evaluate("__marks.length") == n, f"{pg.evaluate('__marks.length') - n} marks")
            w.start_solo_fight(); w.kill_boss(); w.expect("win", {"phase": "end", "win": True}, timeout=12, cards=["end"])
            pg.wait_for_timeout(2500); pg.screenshot(path=str(out / "end_1280x640.png"))
            check("2 quiet in the fight", pg.evaluate("__inFight") == 0 and pg.evaluate("__marks.length") == n, f"{pg.evaluate('__inFight')} in-fight, {pg.evaluate('__marks.length') - n} marks")
            w.click("#bLeave", "leave the win card"); pg.wait_for_timeout(500)
            pg.screenshot(path=str(out / "after_fight_1280x640.png"))
            check("2 mark after the fight", pg.evaluate("__marks.length") == n + 1 and pg.evaluate("__inFight") == 0, f"{pg.evaluate('__marks.length') - n} marks, {pg.evaluate('__inFight')} in-fight")
            ctx.close()
        finally:
            br.close(); srv.shutdown()
    print("errors:", errors[:3])
    print("savemark_probe", "FAIL " + str(bad) if bad else "PASS")
    sys.exit(3 if errors else 1 if bad else 0)


if __name__ == "__main__":
    main()
