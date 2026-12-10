"""lobby-buttons-phone: shoot the lobby hub at phone size (touch) - before/after frames. Usage: py shot_lobby_phone.py OUT.png [GAMEROOT]"""
import sys, time
from pathlib import Path
out = sys.argv[1]
root = Path(sys.argv[2] if len(sys.argv) > 2 else "D:/code/anchor-demo-polish")
sys.path.insert(0, str(root / "void-titan/polish/tools"))
sys.argv = ["x", "--phone"]
import types
mf = types.ModuleType('mf'); mf.__file__ = str(root / 'void-titan/polish/tools/menu_flow.py'); _src = (root / 'void-titan/polish/tools/menu_flow.py').read_text(encoding='utf-8').replace('sys.exit(main())', ''); exec(compile(_src, 'menu_flow.py', 'exec'), mf.__dict__)
from playwright.sync_api import sync_playwright
srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    ctx = br.new_context(viewport={"width": 800, "height": 400}, has_touch=True, is_mobile=True, device_scale_factor=1)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append("pageerror " + str(e)[:200]))
    pg.on("console", lambda m: m.type == "error" and errors.append("console " + m.text[:200]))
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_name','Shot')"); pg.goto(url); pg.wait_for_function('window.__sbf&&window.__sbf.view', timeout=30000); pg.wait_for_timeout(800)
    w = mf.Walker(pg, 'lobbyphone', errors)
    w.to_hero_select("#bLobby"); w.fight_hero(); w.expect("in the lobby", {"role": "lobby"}, timeout=20, cards=["lobby"])
    time.sleep(4)
    pg.screenshot(path=out)
    pg.tap('#lobby .lparty h3'); pg.wait_for_timeout(300); pg.screenshot(path=out.replace('.png','_open.png'))
    r = pg.evaluate("""()=>{const q=s=>{const e=document.querySelector(s);if(!e||e.offsetParent===null&&getComputedStyle(e).position!=='fixed')return null;const b=e.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]};
      return {desk:document.body.classList.contains('desk'),party:q('.card.lobby .lparty'),bar:q('.card.lobby .lbar'),top:q('.card.lobby .ltop'),stick:q('#lStick'),find:q('#lFind'),now:q('#lNow')}}""")
    area = 0
    for k in ("party", "bar", "top", "stick"):
        if r[k]: area += r[k][2] * r[k][3]
    print("rects", r); print("panel area %", round(100 * area / (800 * 400), 1)); print("errors", errors)
    if pg.evaluate("__sbf.lobby&&__sbf.lobby.open"): pg.evaluate("document.querySelector('#lExit').click()"); time.sleep(1)
    br.close()




