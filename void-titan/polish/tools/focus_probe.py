"""aaa-focus-ring: a menu draws a focus ring only while the player steers with keys or a pad.

    py void-titan/polish/tools/focus_probe.py [outdir]

At 1280x640 and 800x400: the title as loaded, the pause menu opened with the pointer, an arrow key, a pointer click again,
the pause menu opened with Esc, and Enter straight after a pointer open. A ring is any visible button, or the Menu button,
whose computed outline is drawn. Saves frames when an outdir is given. Exits 1 on any failed row. One headless browser.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
RINGS = """()=>[...document.querySelectorAll('.card:not(.ghost) button, #pause')].filter(b=>b.offsetParent!==null||b.id==='pause')
 .filter(b=>!b.closest('[hidden]')&&!b.hidden&&getComputedStyle(b).outlineStyle!=='none'&&parseFloat(getComputedStyle(b).outlineWidth)>0)
 .map(b=>(b.id||b.textContent.trim().slice(0,20))+' '+getComputedStyle(b).outlineStyle+' '+getComputedStyle(b).outlineColor)"""


def main():
    out = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
    if out: out.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, bad = [], []

    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h in ((1280, 640), (800, 400)):
                pg = br.new_page(viewport={"width": w, "height": h})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=90000); pg.wait_for_timeout(1500)

                def row(name, want, shot=None):
                    pg.wait_for_timeout(350)
                    r = pg.evaluate(RINGS)
                    ok = len(r) == want
                    print(f"{w}x{h} {'ok  ' if ok else 'FAIL'} {name}: {len(r)} ring(s), want {want} {r}")
                    if not ok: bad.append(f"{w}x{h} {name}")
                    if out and shot: pg.screenshot(path=str(out / f"{shot}_{w}x{h}.png"))

                row("title as loaded", 0, "title")
                pg.evaluate("()=>{const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0,'champion')}")
                pg.evaluate("document.querySelectorAll('.card:not(#rot)').forEach(c=>c.hidden=true)")
                pg.wait_for_selector("#pause", state="visible", timeout=30000)
                pg.click("#pause"); row("pause opened by pointer", 0, "pause_pointer")
                pg.keyboard.press("ArrowDown"); row("after an arrow key", 1, "pause_key")
                pg.mouse.click(5, h - 5); row("after a pointer click", 0)
                pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                pg.keyboard.press("Escape"); row("pause opened by Esc", 1, "pause_esc")
                pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                pg.click("#pause"); pg.wait_for_timeout(350); pg.keyboard.press("Enter"); pg.wait_for_timeout(350)
                shut = pg.evaluate("document.querySelector('#pausemenu').hidden")
                print(f"{w}x{h} {'ok  ' if shut else 'FAIL'} Enter after a pointer open presses the default button (menu closed: {shut})")
                if not shut: bad.append(f"{w}x{h} enter")
                pg.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS:", errors[:5])
    print("FAIL: " + ", ".join(bad) if bad else "PASS")
    sys.exit(1 if bad or errors else 0)


if __name__ == "__main__":
    main()
