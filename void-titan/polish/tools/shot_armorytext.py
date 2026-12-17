"""pt-armory-text: nothing written on an Armory item card leaves the card, at 6 sizes. One headless browser, a local server only.

    py void-titan/polish/tools/shot_armorytext.py <out_dir>
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).resolve().parent)))
from shot_ragdoll import serve

SPILL = """()=>{let n=0,bad=[];for(const c of document.querySelectorAll('#shop .items .it')){n++;const r=c.getBoundingClientRect(),w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT);let t,worst=0,txt='';
  while(t=w.nextNode()){if(!t.textContent.trim())continue;const g=document.createRange();g.selectNodeContents(t);for(const q of g.getClientRects()){const o=Math.max(q.right-r.right,r.left-q.left);if(o>worst){worst=o;txt=t.textContent.trim()}}}
  if(worst>1)bad.push(txt+' +'+Math.round(worst))}return [n,bad]}"""
VIEWS = [("phone915", 915, 412, True), ("phone800", 800, 400, True), ("tall390", 390, 844, True), ("square1000", 1000, 1000, False), ("tall920", 920, 1000, False), ("pc1280", 1280, 640, False)]


def main(out):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/"
    bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for name, w, h, touch in VIEWS:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
                ctx.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg = ctx.new_page()
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(700)
                if pg.evaluate("!document.querySelector('#title').hidden"):
                    pg.locator("#title button:visible").filter(has_text="PLAY").first.click(); pg.wait_for_timeout(600)
                pg.locator("#gamemenu button:visible").filter(has_text="ARMORY").first.click()
                pg.wait_for_selector("#shop .items .it", timeout=15000); pg.wait_for_timeout(2500)
                n, spill = pg.evaluate(SPILL)
                ok = n > 0 and not spill; bad += not ok
                print(name, "PASS" if ok else "FAIL", f"{n} cards, {len(spill)} spilling", spill[:4])
                pg.screenshot(path=str(out / f"{name}.png"), scale="css")
                ctx.close()
        finally:
            br.close()
    srv.shutdown()
    print("FAILED" if bad else "ALL PASS"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main(sys.argv[1])
