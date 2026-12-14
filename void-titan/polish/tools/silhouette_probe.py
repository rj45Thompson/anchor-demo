"""seraph-silhouette: how well the boss's outline separates from what is behind it.

Freezes the fight after the intro, shoots the frame with the boss shown and hidden (the difference is the boss's mask), then
measures WCAG contrast between a thin band just inside the outline and a thin band just outside it, in blocks round the edge.
    py void-titan/polish/tools/silhouette_probe.py [--boss seraph] [--tag before]
Frames go to polish/out/silhouette/.
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import check  # noqa: E402  (serve lives there)

SHOW = "v=>{__sbf.view.showcase.bossRoot.visible=v}"


def boss_mask(on_path, off_path):
    """Taken with a magenta backdrop, so a boss part as pale as the real sky is still part of the outline."""
    import numpy as np
    from PIL import Image, ImageFilter
    on = np.asarray(Image.open(on_path).convert("RGB"), dtype=float) / 255
    off = np.asarray(Image.open(off_path).convert("RGB"), dtype=float) / 255
    mask = Image.fromarray(((np.abs(on - off).max(axis=2) > 0.08) * 255).astype("uint8"))
    return mask.filter(ImageFilter.MedianFilter(5))


def measure(on_path, mask):
    import numpy as np
    from PIL import Image, ImageFilter
    on = np.asarray(Image.open(on_path).convert("RGB"), dtype=float) / 255
    inner = (np.asarray(mask) > 0) & ~(np.asarray(mask.filter(ImageFilter.MinFilter(9))) > 0)
    outer = (np.asarray(mask.filter(ImageFilter.MaxFilter(9))) > 0) & ~(np.asarray(mask) > 0)
    lin = np.where(on <= 0.04045, on / 12.92, ((on + 0.055) / 1.055) ** 2.4)
    lum = lin @ np.array([0.2126, 0.7152, 0.0722])
    ratios, top = [], []
    step = 24
    rows = np.nonzero(np.asarray(mask))[0]
    mid = (rows.min() + rows.max()) / 2   # upper half: head and arms, where a wind-up reads
    for y in range(0, lum.shape[0], step):
        for x in range(0, lum.shape[1], step):
            i = inner[y:y + step, x:x + step]
            o = outer[y:y + step, x:x + step]
            if i.sum() < 12 or o.sum() < 12:
                continue
            # pixel by pixel: averaging the edge would mix white armour with dark purple into "the same as the sky"
            a = lum[y:y + step, x:x + step][i]
            b = lum[y:y + step, x:x + step][o].mean()
            r = (np.maximum(a, b) + 0.05) / (np.minimum(a, b) + 0.05)
            ratios.append(r)
            if y < mid:
                top.append(r)
    if not ratios:
        raise SystemExit("silhouette_probe: no boss outline found (mask empty)")
    r, t = np.concatenate(ratios), np.concatenate(top)
    return {"median": round(float(np.median(r)), 2), "weak_share": round(float((r < 1.3).mean()), 3),
            "upper_median": round(float(np.median(t)), 2), "upper_weak": round(float((t < 1.3).mean()), 3)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--boss", default="seraph")
    ap.add_argument("--tag", default="now")
    ap.add_argument("--variants", default="", help="JSON [[name, {stage keys}], ...] compared on one frozen frame; a null drops a key")
    a = ap.parse_args()
    variants = json.loads(a.variants) if a.variants else [["now", {}]]
    from playwright.sync_api import sync_playwright
    out = HERE.parent / "out" / "silhouette"
    out.mkdir(parents=True, exist_ok=True)
    srv = check.serve(HERE.parents[2])
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?shadercheck=1&b={a.boss}"
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for w, h in ((1280, 640), (800, 400)):
                pg = br.new_page(viewport={"width": w, "height": h})
                errs = []
                pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
                pg.goto(url)
                pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],2);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);m.pickBoss(A.S,id)}""", a.boss)
                pg.wait_for_function("__sbf.app.S.boss&&__sbf.app.S.boss.state!=='intro'", timeout=40000)
                pg.wait_for_timeout(2500)
                pg.evaluate("()=>{__sbf.app.paused=true}")
                pg.wait_for_timeout(2500)
                def apply(over):
                    pg.evaluate("""([id,o])=>{const s=__sbf.view.showcase,T=s.STAGES[id];if(!T.__base)T.__base={...T};
                        for(const k in T)if(k!=='__base'&&!(k in T.__base))delete T[k];Object.assign(T,T.__base,o);s.setStage(id==='void'?'knight':'void');s.setStage(id)}""", [a.boss, over])
                    pg.wait_for_timeout(1200)

                apply({"top": "#ff00ff", "hor": "#ff00ff", "low": "#ff00ff", "abyss": "#ff00ff", "back": ["#ff00ff", 1]})
                pg.screenshot(path=str(out / "_m_on.png"))
                pg.evaluate(SHOW, False)
                pg.wait_for_timeout(150)
                pg.screenshot(path=str(out / "_m_off.png"))
                pg.evaluate(SHOW, True)
                mask = boss_mask(out / "_m_on.png", out / "_m_off.png")
                mask.save(out / f"{a.tag}_{a.boss}_{w}_mask.png")
                for name, over in variants:
                    apply(over)
                    shot = out / f"{a.tag}_{a.boss}_{w}_{name}.png"
                    pg.screenshot(path=str(shot))
                    print(a.boss, w, h, name, measure(shot, mask))
                if errs:
                    raise SystemExit(f"page errors: {errs}")
                pg.close()
        finally:
            br.close()
            srv.shutdown()


if __name__ == "__main__":
    main()
