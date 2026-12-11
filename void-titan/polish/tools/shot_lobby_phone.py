"""lobby-buttons-phone: shoot the lobby hub at phone size (touch) - before/after frames. Usage: py shot_lobby_phone.py OUT.png [GAMEROOT]
UC-HUB: the hub is entered with one tap on the title; the lobby socket goes to lobby_standin.py (local), never to the production lobby."""
import sys, time
from pathlib import Path
out = sys.argv[1]
root = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[3]   # this checkout (it used to default to another one)
sys.path.insert(0, str(root / "void-titan/polish/tools")); sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.argv = ["x", "--phone"]
import types
mf = types.ModuleType('mf'); mf.__file__ = str(root / 'void-titan/polish/tools/menu_flow.py'); _src = (root / 'void-titan/polish/tools/menu_flow.py').read_text(encoding='utf-8').replace('sys.exit(main())', 'pass'); exec(compile(_src, 'menu_flow.py', 'exec'), mf.__dict__)
from playwright.sync_api import sync_playwright
import lobby_standin as LS
srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    ctx = br.new_context(viewport={"width": 800, "height": 400}, has_touch=True, is_mobile=True, device_scale_factor=1); ctx.route_web_socket(LS.PATTERN, LS.handler())
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append("pageerror " + str(e)[:200]))
    pg.on("console", lambda m: m.type == "error" and errors.append("console " + m.text[:200]))
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_name','Shot')"); pg.goto(url + LS.QUERY); pg.wait_for_function('window.__sbf&&window.__sbf.view', timeout=30000); pg.wait_for_timeout(800)
    w = mf.Walker(pg, 'lobbyphone', errors)
    w.expect("title", {}, cards=["title"]); pg.touchscreen.tap(400, 340); w.expect("in the hub", {"role": "lobby"}, timeout=20, cards=["lobby"]); pg.wait_for_function("__sbfHub.net==='online'", timeout=15000)
    time.sleep(4)
    pg.screenshot(path=out)
    pg.tap('#lobby .lparty h3'); pg.wait_for_timeout(300); pg.screenshot(path=out.replace('.png','_open.png'))
    r = pg.evaluate("""()=>{const q=s=>{const e=document.querySelector(s);if(!e||e.offsetParent===null&&getComputedStyle(e).position!=='fixed')return null;const b=e.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]};
      return {desk:document.body.classList.contains('desk'),party:q('.card.lobby .lparty'),bar:q('.card.lobby .lbar'),top:q('.card.lobby .ltop'),stick:q('#lStick'),find:q('#lFind'),now:q('#lNow')}}""")
    area = 0
    for k in ("party", "bar", "top", "stick"):
        if r[k]: area += r[k][2] * r[k][3]
    print("rects", r); print("panel area %", round(100 * area / (800 * 400), 1)); print("errors", errors)
    if pg.evaluate("__sbf.lobby&&__sbf.lobby.open"): pg.evaluate("__sbfHub.toTitle()"); time.sleep(1)
    br.close()




