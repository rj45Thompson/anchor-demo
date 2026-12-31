# Proof for kit/charmotion.js in the Suds street: Silas Starch (white coat) walks, stops, turns round, takes a hit, walks on.
#   py -3 brawler/tests/motion_proof.py video <out folder> off|on        one 8 s run recorded at phone size (844x390)
#   py -3 brawler/tests/motion_proof.py perf  <out json>                 frame time with 1 and 6 Starches, module off and on (uncapped frame rate)
#   py -3 brawler/tests/motion_proof.py shots <out folder> off|on        a still every 0.25 s of the 8 s run
import http.server, functools, os, socket, sys, threading, json, time
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.environ.get('SERVE') or os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()

SETUP = """async (on) => {
  const {CharMotion} = await import('/kit/charmotion.js');
  const S = window.__suds, view = S.view, g = S.g;
  const cm = new CharMotion(window.THREE, window.__cmOpts || {});
  cm.on = !!on; window.__cm = cm;
  const orig = view.r.render.bind(view.r);
  const stat = window.__stat = {n: 0, cpu: 0, step: 0, frames: []};
  let last = performance.now();
  view.r.render = (sc, cam) => {
    const t0 = performance.now();
    if (cm.on) {
      const dt = Math.min(0.05, (t0 - last) / 1000);
      for (const f of S.g.fighters) {
        const p = view.puppets.get(f.id); if (!p) continue;
        if (!p.motion) cm.attach(p, p.kind === 'starch' ? {coat: {luma: [0.38, 0.55]}} : {});
        cm.step(p, S.g.hitstop > 0 ? 0 : dt, {face: f.face, hurt: f.state === 'hurt', attack: f.state === 'attack', yawTarget: f.face > 0 ? -0.38 : Math.PI + 0.38});
      }
    }
    const t1 = performance.now(); stat.step += t1 - t0;
    orig(sc, cam);
    const t2 = performance.now(); stat.cpu += t2 - t1; stat.n++; stat.frames.push(t2 - last); last = t2;
  };
  return true;
}"""

def boot(pw, out=None, record=False, nstark=1, on=False, closeup=False):
    b = pw.chromium.launch(channel='chrome', args=['--disable-frame-rate-limit', '--disable-gpu-vsync'] if not record else [])
    kw = dict(viewport={'width': 844, 'height': 390}, device_scale_factor=int(os.environ.get('DSF', '1')), is_mobile=True, has_touch=True)
    if record: kw.update(record_video_dir=out, record_video_size={'width': 844, 'height': 390})
    ctx = b.new_context(**kw)
    if os.environ.get('CM_TURN') == '0': ctx.add_init_script('window.__cmOpts = {turn: false}')
    page = ctx.new_page()
    page.on('console', lambda m: print('console:', m.text[:200]) if m.type in ('error',) else None)
    page.on('pageerror', lambda e: print('pageerror:', str(e)[:300]))
    page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&fighter=starch'); page.wait_for_timeout(1200)
    for _ in range(3):
        try: page.click('text=SKIP', timeout=600)
        except Exception: pass
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=90000); page.wait_for_timeout(800)
    page.evaluate("""(n) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.spawnT = 1e9; p.hp = 1e5; p.maxhp = 1e5;
        g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 80; });
        for (let i = 1; i < n; i++) { const f = C.spawnForTest(g, 'starch', p.x + 2 + i * 1.3, p.z + ((i % 3) - 1) * 0.9); f.team = 0; f.hp = 1e5; f.wait = 1e9; }
        window.__ready = true; }""", nstark)
    if closeup:
        try: page.click('#closeBtn', timeout=1500)
        except Exception as e: print('no closeup', e)
        page.wait_for_timeout(1200)
    return b, ctx, page

def script_hit_mid_punch(page):
    page.wait_for_timeout(700); page.keyboard.down('KeyD'); page.wait_for_timeout(500); page.keyboard.up('KeyD'); page.wait_for_timeout(500)   # run, stop
    page.keyboard.press('KeyU'); page.wait_for_timeout(110)                                                                              # a blow starts...
    page.evaluate("() => { const g = __suds.g, C = __suds.core, p = g.players[0]; console.log('state', p.state, p.move); C.damage(g, p, 9, -1, 3.2, false, null); }")   # ...and he is hit in its wind-up
    page.wait_for_timeout(1300)

def script(page, shots=None):
    t0 = time.time(); seq = [(0.5, None), (1.6, 'KeyD'), (0.9, None), (0.5, 'KeyA'), (0.9, None), ('HIT', None), (1.6, None), (1.2, 'KeyD'), (0.8, None)]
    n = 0
    for dur, key in seq:
        if dur == 'HIT':
            page.evaluate("() => { const g = __suds.g, C = __suds.core, p = g.players[0]; C.damage(g, p, 9, 1, 3.2, false, null); }")
            continue
        if key: page.keyboard.down(key)
        end = time.time() + dur
        while time.time() < end:
            if shots is not None and time.time() - t0 >= n * 0.25: page.screenshot(path=os.path.join(shots, f'{n:03d}.png')); n += 1
            page.wait_for_timeout(15)
        if key: page.keyboard.up(key)

if __name__ == '__main__':
    mode, out = sys.argv[1], os.path.abspath(sys.argv[2])
    with sync_playwright() as pw:
        if mode in ('video', 'shots'):
            on = sys.argv[3] == 'on'; os.makedirs(out, exist_ok=True)
            b, ctx, page = boot(pw, out, record=False, closeup=False)
            page.evaluate(SETUP, on); page.wait_for_timeout(2600)   # the street's captions fade first
            if mode == 'video':
                import base64
                cdp = ctx.new_cdp_session(page); frames = []
                def got(ev):
                    frames.append((ev['metadata']['timestamp'], base64.b64decode(ev['data']))); cdp.send('Page.screencastFrameAck', {'sessionId': ev['sessionId']})
                cdp.on('Page.screencastFrame', got)
                cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 88, 'maxWidth': 844 * int(os.environ.get('DSF', '1')), 'maxHeight': 390 * int(os.environ.get('DSF', '1')), 'everyNthFrame': 1})
                (script_hit_mid_punch if os.environ.get('UGLY') else script)(page)
                page.wait_for_timeout(200); cdp.send('Page.stopScreencast')
                lst = []
                for i, (t, d) in enumerate(frames):
                    open(os.path.join(out, f'f{i:04d}.jpg'), 'wb').write(d)
                    lst.append(f"file 'f{i:04d}.jpg'\nduration {(frames[i + 1][0] - t) if i + 1 < len(frames) else 0.04:.5f}")
                open(os.path.join(out, 'list.txt'), 'w').write('\n'.join(lst) + f"\nfile 'f{len(frames) - 1:04d}.jpg'\n")
                print('frames', len(frames), 'span', round(frames[-1][0] - frames[0][0], 2), 's')
            else:
                script(page, shots=out)
            ctx.close(); b.close()
            print('saved', out)
        elif mode == 'perf':
            res = {}
            for n in (1, 6):
                for on in (False, True):
                    b, ctx, page = boot(pw, None, record=False, nstark=n)
                    page.evaluate(SETUP, on); page.wait_for_timeout(1500)
                    page.evaluate("() => { const s = window.__stat; s.n = 0; s.cpu = 0; s.step = 0; s.frames.length = 0; }")
                    page.keyboard.down('KeyD'); page.wait_for_timeout(2500); page.keyboard.up('KeyD'); page.keyboard.down('KeyA'); page.wait_for_timeout(2500); page.keyboard.up('KeyA')
                    r = page.evaluate("""() => { const s = window.__stat, f = s.frames.slice().sort((a, b) => a - b); const gl = __suds.view.r.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info');
                        return {frames: s.n, frame_ms_avg: f.reduce((a, b) => a + b, 0) / f.length, frame_ms_p95: f[Math.floor(f.length * 0.95)], render_cpu_ms: s.cpu / s.n, motion_step_ms: s.step / s.n, tris: __suds.view.r.info.render.triangles, calls: __suds.view.r.info.render.calls,
                        gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'}; }""")
                    res[f"{n}_starks_{'on' if on else 'off'}"] = r; print(n, on, json.dumps(r)); ctx.close(); b.close()
            json.dump(res, open(out, 'w'), indent=1)
