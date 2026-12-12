"""Do hero name tags stay off the HUD? (backlog cpu-tags-on-bossbar, cpu-tag-on-card, tags-over-party)

    py void-titan/polish/tools/tags_probe.py OUT [boss] [secs]

For each of 1280x640, 920x1000 and 800x400 (touch) it starts a fight with three CPU allies against one boss (default vharaxis), waits
out the intro, then samples every 100 ms for `secs` (default 25) seconds in two halves: the fight as it plays, then with the heroes
held high and at the left and right ends of the walkway, where a tag would reach the HUD. Each shown tag (.tag, its box plus the
arrow) is checked against #party, #tutor, #bossbar, #coinhud, #team and #effects. Prints one row per size, saves a frame at the worst moment
and one forced frame, exits 1 on any overlap (or no tags seen), 2 if a fight could not start, 3 on a page error.
"""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from numbers_probe import serve, START, SIZES

SAMPLE = """()=>{const box=e=>{const b=e.getBoundingClientRect();return b.width&&b.height?{t:b.top,b:b.bottom,l:b.left,r:b.right}:null};
 const hud=['#party','#tutor','#bossbar','#coinhud','#team','#effects'].map(s=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);
  if(c.display==='none'||c.visibility==='hidden'||+c.opacity<.2)return null;const b=box(e);return b&&[s,b]}).filter(Boolean);
 const out={n:0,hud:{},ex:null};
 for(const d of document.querySelectorAll('.tag')){if(d.style.display==='none'||!d.textContent.trim()||!d.style.transform)continue;const b=box(d);if(!b)continue;out.n++;
  for(const [s,h] of hud){const w=Math.min(b.r,h.r)-Math.max(b.l,h.l),v=Math.min(b.b,h.b)-Math.max(b.t,h.t);if(w>2&&v>2){out.hud[s]=(out.hud[s]||0)+1;out.ex=out.ex||{s,txt:d.textContent,d:b,h}}}}
 return out}"""
# hold the four heroes high up, two at each end: the sim owns them, so this is re-applied before every sample
FORCE = """(k)=>{const S=__sbf.app.S,H=Object.values(S.heroes||{});H.forEach((h,i)=>{h.x=(i%2?1:-1)*(9+(i>>1)*1.5);h.y=5+(k%20)*.25;h.vy=0})}"""


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    boss = sys.argv[2] if len(sys.argv) > 2 else "vharaxis"
    secs = int(sys.argv[3]) if len(sys.argv) > 3 else 25
    srv, url = serve(); errors = []; bad = 0; rows = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                res = pg.evaluate(START, ["Storm", boss, 3])
                if res != "ok": print("FAILED", boss, res); sys.exit(2)
                pg.wait_for_function("!document.getElementById('cinema').classList.contains('showName')", timeout=30000)
                row = {"size": f"{w}x{h}", "boss": boss}
                for half in ("played", "forced"):
                    seen, hud, worst, ex = 0, {}, 0, None
                    for k in range(secs * 5):
                        if half == "forced":
                            pg.evaluate(FORCE, k); pg.wait_for_timeout(50)
                        s = pg.evaluate(SAMPLE)
                        seen += s["n"]; ex = ex or s["ex"]
                        for key, v in s["hud"].items(): hud[key] = hud.get(key, 0) + v
                        score = sum(s["hud"].values())
                        if score > worst:
                            worst = score; pg.screenshot(path=str(out / f"{half}_worst_{w}x{h}.png"))
                        pg.wait_for_timeout(100)
                    pg.screenshot(path=str(out / f"{half}_last_{w}x{h}.png"))
                    row[half] = {"tag_samples": seen, "on_hud": hud, "first": ex}
                    if hud or seen == 0: bad += 1
                rows.append(row); print(json.dumps(row))
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    (out / "tags.json").write_text(json.dumps(rows, indent=1))
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("FAIL" if bad else "PASS", f"{bad} of {len(rows) * 2} runs put a tag on the HUD (or saw no tags)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
