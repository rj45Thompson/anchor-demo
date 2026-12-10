"""Render boss models in their own space with anchor markers, and raycast surface points (UC-SBF13 step 1).

    py void-titan/polish/tools/boss_anchor_shot.py view <boss> <cx> <cy> <half> <out.png> [--side] [--markers anchors|none]
    py void-titan/polish/tools/boss_anchor_shot.py hit <boss> x,y[:front|left|right] ...     # frontmost surface point per (x, y)
    py void-titan/polish/tools/boss_anchor_shot.py check <out_dir>                           # every boss, front + side, markers from bosses/anchors.json

One headless Chromium, closed at the end. Uses polish/tools/boss_anchor_view.html (three.js, the game's own loader).
"""
import sys, json, base64, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
MAN = ROOT / 'void-titan' / 'bosses' / 'anchors.json'
COL = {'eyeL': '#00ffff', 'eyeR': '#00ffff', 'eye': '#00ffff', 'mouth': '#ff00ff', 'handL': '#00ff00', 'handR': '#ffff00', 'beam': '#ff8800'}


def page():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/polish/tools/boss_anchor_view.html"


def markers_for(boss):
    if not MAN.exists(): return []
    a = json.loads(MAN.read_text())['bosses'].get(boss, {})
    return [{'p': v['p'], 'c': COL.get(k, '#fff'), 'l': k} for k, v in a.get('points', {}).items()]


def save(pg, out, *args):
    url = pg.evaluate("a=>__view(...a)", list(args))
    Path(out).parent.mkdir(parents=True, exist_ok=True); Path(out).write_bytes(base64.b64decode(url.split(',', 1)[1])); print(out)


def main():
    cmd = sys.argv[1]; srv, url = page(); errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(); pg.on("pageerror", lambda e: errors.append(str(e))); pg.goto(url); pg.wait_for_function("window.__ready", timeout=30000)
            if cmd == 'view':
                boss, cx, cy, half, out = sys.argv[2], *map(float, sys.argv[3:6]), sys.argv[6]
                pg.evaluate("id=>__load(id)", boss)
                mk = [] if '--markers' in sys.argv and sys.argv[sys.argv.index('--markers') + 1] == 'none' else markers_for(boss)
                save(pg, out, cx, cy, half, mk, '--side' in sys.argv)
            elif cmd == 'hit':
                pg.evaluate("id=>__load(id)", sys.argv[2])
                for s in sys.argv[3:]:
                    xy, _, d = s.partition(':'); x, y = map(float, xy.split(','))
                    print(s, json.dumps(pg.evaluate("a=>__hit(...a)", [x, y, d or 'front'])))
            elif cmd == 'check':
                out = Path(sys.argv[2])
                for boss, a in json.loads(MAN.read_text())['bosses'].items():
                    bb = pg.evaluate("id=>__load(id)", boss); mk = markers_for(boss); cy = (bb['min'][1] + bb['max'][1]) / 2
                    save(pg, out / f'{boss}_front.png', 0, cy, 1.0, mk, False)
                    save(pg, out / f'{boss}_side.png', 0, cy, 1.0, mk, True)
                    hv = a['headView']; save(pg, out / f'{boss}_head.png', hv[0], hv[1], hv[2], mk, False)
        finally:
            br.close(); srv.shutdown()
    if errors: print('PAGE ERRORS', errors[:5]); sys.exit(1)


if __name__ == '__main__' and sys.argv[1] != 'rig':
    main()


def rig_main():
    """py boss_anchor_shot.py rig <rig.glb served path under void-titan/> <out.png> '<pose json>' [cx cy half] [bones]"""
    srv, url = page(); errors = []
    path, out, pose = sys.argv[2], sys.argv[3], json.loads(sys.argv[4])
    cx, cy, half = (map(float, sys.argv[5:8]) if len(sys.argv) > 7 else (0, 0.95, 1.0))
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(); pg.on("pageerror", lambda e: errors.append(str(e))); pg.goto(url); pg.wait_for_function("window.__ready", timeout=30000)
            print(pg.evaluate("u=>__loadRig(u)", '../../' + path))
            pg.evaluate("m=>__pose(m)", pose)
            names = ['Hips', 'Spine', 'Spine2', 'Neck', 'Head', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand']
            bones = pg.evaluate("n=>__bones(n)", names); print(json.dumps(bones))
            mk = [{'p': v, 'c': '#ff0' if 'Right' in k else '#0f0' if 'Left' in k else '#0ff', 'l': k.replace('Shoulder', 'Sh').replace('ForeArm', 'FA')} for k, v in bones.items() if v]
            save(pg, out, cx, cy, half, mk, False)
        finally:
            br.close(); srv.shutdown()
    if errors: print('PAGE ERRORS', errors[:5]); sys.exit(1)


if __name__ == '__main__' and sys.argv[1] == 'rig':
    rig_main(); sys.exit(0)
