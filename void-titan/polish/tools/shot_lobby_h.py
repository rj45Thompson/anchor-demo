"""h-lobby proofs: one headless browser, page A (and page B with --two) in the lobby hub. Usage: [H_FLAGS=gate,stick] py shot_lobby_h.py OUTPREFIX [--phone] [--two]
Shots OUTPREFIX_a.png (and _b.png). H_FLAGS gate: teleports A into the gate and out, prints whether the search started and stopped.
H_FLAGS stick: drives #lStick (touch layout) at 30% and 100% push and prints the measured speed.
UC-HUB: the lobby is the hub now, entered with one press on the title. The page talks to lobby_standin.py (a local stand-in answered by
the browser context, ?server=ws://127.0.0.1:9), never to the production lobby. --two gives each page its own stand-in shard."""
import sys, time, types, json
from pathlib import Path
root = Path(__file__).resolve().parents[3]
out = sys.argv[1]; phone = "--phone" in sys.argv; two = "--two" in sys.argv
sys.path.insert(0, str(root / "void-titan/polish/tools")); sys.argv = ["x"] + (["--phone"] if phone else [])
mf = types.ModuleType('mf'); mf.__file__ = str(root / 'void-titan/polish/tools/menu_flow.py')
exec(compile((root / 'void-titan/polish/tools/menu_flow.py').read_text(encoding='utf-8').replace('sys.exit(main())', 'pass'), 'menu_flow.py', 'exec'), mf.__dict__)
from playwright.sync_api import sync_playwright
import lobby_standin as LS
srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []
ME = "(()=>{const L=__sbf.lobby,me=L.avs.get(L.id),pt=L.parties.find(p=>me&&p[0]===me.party);return {x:me.x,z:me.z,q:!!(pt&&pt[3]!=null),n:L.avs.size}})()"
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    vp = {"width": 800, "height": 400} if phone else {"width": 1280, "height": 720}
    pages = []
    for who in (["a", "b"] if two else ["a"]):
        ctx = br.new_context(viewport=vp, has_touch=phone, is_mobile=phone, device_scale_factor=1); ctx.route_web_socket(LS.PATTERN, LS.handler()); pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append("pageerror " + str(e)[:200])); pg.on("console", lambda m: m.type == "error" and errors.append("console " + m.text[:200]))
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_name','Hunter%s')" % who.upper()); pg.goto(url + LS.QUERY); pg.wait_for_function('window.__sbf&&window.__sbf.view', timeout=30000); pg.wait_for_timeout(800)
        w = mf.Walker(pg, 'lobby' + who, errors); t0 = time.time(); w.enter_hub(); pg.wait_for_function("__sbfHub.net==='online'", timeout=15000)
        print(who, "press -> hero", pg.evaluate("__sbfHub.timing.ms"), "ms; online after", round(time.time() - t0, 2), "s"); pages.append(pg)
    a = pages[0]; time.sleep(4)
    a.screenshot(path=out + "_a.png")
    if two: pages[1].screenshot(path=out + "_b.png")
    flags = [x for x in __import__('os').environ.get('H_FLAGS', '').split(',') if x]
    if "gate" in flags:
        a.evaluate("(()=>{const m=__sbf.lobby.avs.get(__sbf.lobby.id);m.x=0;m.z=-5})()"); a.wait_for_timeout(600)
        a.evaluate("(()=>{const m=__sbf.lobby.avs.get(__sbf.lobby.id);m.x=0;m.z=-11})()"); a.wait_for_timeout(1500); s1 = a.evaluate(ME); a.screenshot(path=out + "_gate_in.png")
        a.evaluate("(()=>{const m=__sbf.lobby.avs.get(__sbf.lobby.id);m.z=-4})()"); a.wait_for_timeout(1500); s2 = a.evaluate(ME)
        print("GATE in:", s1, "out:", s2)
    if "stick" in flags:
        a.evaluate("(()=>{const m=__sbf.lobby.avs.get(__sbf.lobby.id);m.x=-6;m.z=2})()"); a.wait_for_timeout(300)
        bb = a.evaluate("(()=>{const r=document.querySelector('#lStick').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width/2]})()")
        for push in (0.3, 1.0):
            m0 = a.evaluate("(()=>{const m=__sbf.lobby.avs.get(__sbf.lobby.id);m.x=-6;m.z=2;return 1})()")
            a.mouse.move(bb[0], bb[1]); a.mouse.down(); a.mouse.move(bb[0] + bb[2] * push, bb[1]); a.wait_for_timeout(100)
            x0 = a.evaluate(ME)["x"]; t0 = time.time(); a.wait_for_timeout(1000); x1 = a.evaluate(ME)["x"]; dt = time.time() - t0
            a.mouse.up(); print("STICK push", push, "speed", round((x1 - x0) / dt, 2), "u/s")
    print("state", a.evaluate(ME)); print("errors", errors)
    if a.evaluate("__sbf.lobby&&__sbf.lobby.open"): a.evaluate("__sbfHub.toTitle()"); time.sleep(1)
    br.close()
