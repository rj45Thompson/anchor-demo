"""Do the boss status effects draw solid flat shapes? (backlog green-leaf-ovals)

    py void-titan/polish/tools/oval_probe.py OUT [effect]

Starts a Vharaxis fight at 1280x640 with three CPU allies, waits out the intro, then holds one boss status on
(default corrode) and saves 6 frames 0.35 s apart, plus one strip of the middle of each.
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from numbers_probe import serve, START


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    eff = sys.argv[2] if len(sys.argv) > 2 else "corrode"
    srv, url = serve(); errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_context(viewport={"width": 1280, "height": 640}).new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
            want = sys.argv[3] if len(sys.argv) > 3 else ""   # an ally that must be in the party; the CPU picks are random
            for tries in range(12):
                res = pg.evaluate(START, ["Storm", "vharaxis", 3])
                if res != "ok": print("FAILED", res); sys.exit(2)
                pg.wait_for_timeout(300)
                party = pg.inner_text("#party")
                if want in party: break
                pg.reload(); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
            else: print("never drew", want); sys.exit(2)
            print("party", " | ".join(l for l in party.splitlines() if "CPU" in l))
            pg.wait_for_function("__sbf.app.S.boss.state!=='intro'&&!document.getElementById('cinema').classList.contains('showName')", timeout=30000)
            pg.wait_for_timeout(600)
            for i in range(6):
                pg.evaluate("e=>{const b=__sbf.app.S.boss;if(e==='corrode')b.corrode=10;else if(e==='mark')b.marks=10;else if(e!=='none')b.fz[e]=5}", eff)
                pg.wait_for_timeout(350)
                pg.screenshot(path=str(out / f"{eff}_{i}.png"))
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("saved", out)


if __name__ == "__main__":
    main()
