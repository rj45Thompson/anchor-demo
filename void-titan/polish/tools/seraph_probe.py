"""seraph-washout probe: play a boss fight the way check.py's image row does, grab a frame every 0.25 s, and log
the white-pixel fraction (same measure as check.py image_stats) beside the boss's state at that moment.

usage: py void-titan/polish/tools/seraph_probe.py [--boss seraph] [--secs 45] [--runs 1] [--save-over 0.05]
Writes polish/out/seraph_probe/<boss>_<run>.jsonl (one row per frame) and saves frames whose white fraction is over --save-over.
"""
import argparse, io, json, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import check  # noqa: E402  (serve, image_stats live there; the probe must measure exactly what the gate measures)

STATE_JS = """()=>{const S=__sbf.app.S;if(!S||!S.boss)return null;const b=S.boss,o={};
for(const [k,v] of Object.entries(b)){if(typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&isFinite(v)))o[k]=typeof v==='number'?Math.round(v*100)/100:v}
o.projs=(S.projs||[]).length;o.phase=S.phase;o.heroes=S.heroes.map(h=>[h.n||h.id,h.sup&&h.sup.st||'',h.act&&h.act.k||'']);o.sums=(S.sums||[]).map(s=>s.k);return o}"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--boss", default="seraph")
    ap.add_argument("--secs", type=float, default=45)
    ap.add_argument("--runs", type=int, default=1)
    ap.add_argument("--save-over", type=float, default=0.05)
    ap.add_argument("--eval", default="", help="JS run in the page once the fight starts (A/B experiments)")
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    from PIL import Image
    root = HERE.parents[2]
    out = HERE.parent / "out" / "seraph_probe"
    out.mkdir(parents=True, exist_ok=True)
    srv = check.serve(root)
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?shadercheck=1&b={a.boss}"
    worst = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for run in range(a.runs):
                pg = br.new_page(viewport={"width": 1280, "height": 640})
                errs = []
                pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],2);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);m.pickBoss(A.S,id)}""", a.boss)
                if a.eval: pg.evaluate(a.eval)
                rows, t0 = [], time.time()
                log = out / f"{a.boss}_{run}.jsonl"
                tmp = out / "_frame.png"
                with log.open("w") as f:
                    while time.time() - t0 < a.secs:
                        png = pg.screenshot()
                        tmp.write_bytes(png)
                        st = check.image_stats(tmp)
                        state = pg.evaluate(STATE_JS)
                        row = {"wall": round(time.time() - t0, 2), "white": round(st["white"], 4), "mean": round(st["mean"], 3), "state": state}
                        f.write(json.dumps(row) + "\n")
                        rows.append(row)
                        if st["white"] > a.save_over:
                            Image.open(io.BytesIO(png)).resize((640, 320)).save(out / f"{a.boss}_{run}_{row['wall']:.2f}.png")
                        pg.wait_for_timeout(250)
                hi = [r for r in rows if r["white"] > a.save_over]
                print(f"run {run}: {len(rows)} frames, max white {max(r['white'] for r in rows):.3f}, over {a.save_over}: {len(hi)}, errors {len(errs)}")
                worst += hi
                pg.close()
        finally:
            br.close(); srv.shutdown()
    for r in sorted(worst, key=lambda r: -r["white"])[:12]:
        print(json.dumps(r)[:500])


if __name__ == "__main__":
    main()
