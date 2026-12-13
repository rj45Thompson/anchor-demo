"""Do team callouts cover the boss's attack tells? (AAA audit aaa-banner-lanes)

    py void-titan/polish/tools/banner_probe.py OUT [secs] [boss ...]

For each boss (default vharaxis, knight, champion) it plays a 1280x640 fight with the local hero idle and three CPU allies for
SECS seconds (default 45) and logs every change to the banner lanes with its exact time (a MutationObserver in the page): #warn (the main lane) and #warn2 (the team lane, once it
exists). A boss TELL is a banner whose big line is one of the boss attack names below (READ from sim.js, the boss attack
functions: each says how to survive). It counts, per fight:
  covered  - a tell was replaced in the main lane by a banner that is not a tell less than 1.0 s after it appeared
  rushed   - a team callout was replaced by another callout in the same lane less than 0.8 s after it appeared
  wrong    - samples (once #warn2 exists) where the main lane shows a banner that is not a tell, or the team lane shows a tell
Saves a 1280x300 top crop the first time a tell and a team callout are on screen together. Exits 1 if covered, rushed or wrong
is above 0 in any fight, 2 if a fight could not start, 3 on a page error. One headless browser, closed at the end.
"""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from namecard_probe import serve, START   # same local server and fight start as the name card probe

# READ sim.js (boss attack functions, lines ~427-647, and the phase change at ~280, on 2026-12-11): the banners a boss shows when an
# attack starts, grabs or changes phase
TELLS = ["BROOD", "⚠ NOVA CANNON", "⚠ BLACK HOLE", "MACE SLAM", "CHAMPION'S RALLY", "LANCE CHARGE", "SHIELD WALL", "HALO RINGS",
         "JUDGEMENT FEATHERS", "GRAVITY WELL", "VOID CLONES", "DEVOUR", "METEOR SWARM", "COLLAPSE", "EVENT HORIZON", "GRAB",
         "IT IS ENRAGED",
         "THE CHAMPION AWAKENS", "THE KNIGHT AWAKENS", "THE SERAPH AWAKENS", "THE SOVEREIGN AWAKENS", "VHARAXIS AWAKENS", "THE COLOSSUS AWAKENS"]
# every change to a lane is logged in the page with its exact time (a 100 ms poll misreads a 0.8 s hold by up to a sample)
WATCH = """()=>{window.__bl=[];const mk=id=>{const e=document.getElementById(id);if(!e)return;
  const rec=()=>{const big=(e.firstChild&&e.firstChild.nodeType===3?e.firstChild.textContent:'').replace(/ ×\\d+$/,'');   // a merged repeat (xN) is the same callout
   __bl.push({t:performance.now()/1000,k:id,big,on:e.style.opacity==='1'&&!!big})};
  new MutationObserver(rec).observe(e,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['style']})};
 mk('warn');mk('warn2');return !!document.getElementById('warn2')}"""
BOTH = "()=>{const o=id=>{const e=document.getElementById(id);return !!e&&e.style.opacity==='1'};return o('warn')&&o('warn2')}"


def is_tell(big):
    return big in TELLS or big.startswith("CAUGHT: ")


def judge(recs, two_lanes):
    """Walk the exact lane log: each appearance is checked against what it replaced in the same lane."""
    lanes = {}; covered = rushed = wrong = tells = calls = 0; log = []
    for r in sorted(recs, key=lambda r: r["t"]):
        cur, t0, on = lanes.get(r["k"], (None, 0.0, False))
        if r["on"] and (not on or r["big"] != cur):
            age = r["t"] - t0
            if on and age < 1.0 and is_tell(cur) and not is_tell(r["big"]): covered += 1; log.append(f"{r['k']} {cur} covered by {r['big']} after {age:.2f}s")
            if on and age < 0.8 and not is_tell(cur) and not is_tell(r["big"]): rushed += 1; log.append(f"{r['k']} {cur} rushed by {r['big']} after {age:.2f}s")
            if two_lanes and is_tell(r["big"]) != (r["k"] == "warn"): wrong += 1; log.append(f"{r['k']} shows {r['big']}: wrong lane")
            if is_tell(r["big"]): tells += 1
            else: calls += 1
            lanes[r["k"]] = (r["big"], r["t"], True)
        elif not r["on"] and on:
            lanes[r["k"]] = (cur, t0, False)
    return dict(tells=tells, callouts=calls, covered=covered, rushed=rushed, wrong=wrong, log=log[:8])


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    secs = float(sys.argv[2]) if len(sys.argv) > 2 else 45
    bosses = sys.argv[3:] or ["vharaxis", "knight", "champion"]
    srv, url = serve(); errors = []; bad = 0; rows = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for boss in bosses:
                ctx = br.new_context(viewport={"width": 1280, "height": 640})
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                two = pg.evaluate(WATCH)
                res = pg.evaluate(START, ["Storm", boss, 3])
                if res != "ok": print("FAILED", boss, res); sys.exit(2)
                shot = False; n = int(secs * 10)
                for _ in range(n):   # the log does the measuring; this loop only waits and takes one frame of both lanes up
                    if not shot and pg.evaluate(BOTH):
                        pg.screenshot(path=str(out / f"lanes_{boss}.png"), clip={"x": 0, "y": 0, "width": 1280, "height": 300}); shot = True
                    pg.wait_for_timeout(100)
                row = {"boss": boss, "secs": secs, **judge(pg.evaluate("()=>window.__bl"), two)}
                rows.append(row); print(json.dumps(row))
                if row["covered"] or row["rushed"] or row["wrong"]: bad += 1
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    (out / "banners.json").write_text(json.dumps(rows, indent=1))
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("FAIL" if bad else "PASS", f"{bad} of {len(rows)} fights had a covered tell, a rushed callout or a banner in the wrong lane")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
