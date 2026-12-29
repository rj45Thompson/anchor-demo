# Trailer shots of Suds & Thunder (LIVE site): a heavy punch and a kick on a foe, close camera, side view, HUD hidden, 576x720 at 1.875 = 1080x1350, screencast jpegs with times -> mp4 + json with the hit times.
#   py -3 brawler/tests/film.py <out folder> [live url]
import sys, os, json, base64, subprocess, time
from playwright.sync_api import sync_playwright
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); URL = sys.argv[2] if len(sys.argv) > 2 else 'https://rj45thompson.github.io/anchor-demo/brawler/'
FF = 'C:/Users/r_jay/AppData/Local/Programs/Python/Python310/lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe'
HIDE = "#hud, #touch, #keyhints, #strikes, #prompt, #banner, #trail, #helpline, #place, #pads, #closeBtn, #pauseBtn, #money, #bars, #foe, #boss, #says, #edgeArrow, #zoneBar, #shopHint { display: none !important; }"
def take(kind, tag, name, secs=3.2):
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--mute-audio']); ctx = b.new_context(viewport={'width': 576, 'height': 720}, device_scale_factor=1.875); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(URL + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=120000); page.wait_for_timeout(1500)
        page.add_style_tag(content=HIDE)
        page.evaluate("([kind]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e9; p.hold = null; p.x = 22; p.z = 2.2; p.face = 1; p.state = 'idle'; p.stats.punch = 16; p.stats.kick = 16; const f = C.spawnForTest(g, kind, 23.1, 2.2); f.hp = f.max = 1e6; f.think = 99; f.inv = 0; window.__ff = f; __suds.view.close = true; window.__hits = []; window.__hold = true; let last = f.hp; const t = () => { const hp0 = __suds.g.players[0]; if (window.__hold && window.__go && hp0.state === 'attack' && hp0.t >= 0.2) window.__hold = false; if (window.__hold) { const q = window.__ff; q.x = 23.1; q.z = 2.2; q.vx = q.vz = 0; q.state = 'idle'; q.face = -1; } if (window.__ff.hp < last - 0.5) window.__hits.push([Date.now() / 1000, last - window.__ff.hp, window.__ff.state]); last = window.__ff.hp; requestAnimationFrame(t); }; requestAnimationFrame(t); }", [kind]); page.wait_for_timeout(1200)
        cdp = ctx.new_cdp_session(page); frames = []
        cdp.on('Page.screencastFrame', lambda e: (frames.append((e['metadata']['timestamp'], base64.b64decode(e['data']))), cdp.send('Page.screencastFrameAck', {'sessionId': e['sessionId']})))
        cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'maxWidth': 1080, 'maxHeight': 1350, 'everyNthFrame': 1})
        page.wait_for_timeout(500); page.evaluate("() => { window.__go = true; }"); page.evaluate("(t) => __suds.press(t)", tag); page.wait_for_timeout(int(secs * 1000)); cdp.send('Page.stopScreencast')
        hits = page.evaluate("() => window.__hits"); print('foe at end:', page.evaluate("() => { const f = window.__ff, g = __suds.g; return [f.state, Math.round(f.x * 10) / 10, f.hp, g.fighters.length, g.players[0].x, g.players[0].state, __suds.view.puppets.has(f.id)]; }"), flush=True); b.close()
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True); lst = ''
    for i, (t, data) in enumerate(frames):
        open(f'{d}/f{i:04d}.jpg', 'wb').write(data); lst += f"file 'f{i:04d}.jpg'\nduration {(frames[i + 1][0] - t) if i + 1 < len(frames) else 0.016:.4f}\n"
    open(f'{d}/l.txt', 'w').write(lst + f"file 'f{len(frames) - 1:04d}.jpg'\n")
    subprocess.run([FF, '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{d}/l.txt', '-vf', 'fps=60', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', os.path.join(OUT, name + '.mp4')], check=True)
    t0 = frames[0][0]; ev = [{'t': round(h[0] - t0, 2), 'dmg': round(h[1], 1), 'state': h[2]} for h in hits]
    print(name, len(frames), 'frames over', round(frames[-1][0] - t0, 2), 's; hits', ev, 'errors', errs[:1], flush=True); return ev
only = os.environ.get('ONLY', '')
jpath = os.path.join(OUT, 'own-suds.json'); old = json.load(open(jpath)) if os.path.exists(jpath) else {'hits': []}
res = {}
if only in ('', 'punch'): res['punch'] = take('pigeon', os.environ.get('PTAG', 'HP'), 'own-suds-punch')
if only in ('', 'kick'): res['kick'] = take('baker', 'HK', 'own-suds-kick')
keep = [h for h in old['hits'] if h['what'] not in res]
json.dump({'hits': keep + [{'t': h['t'], 'what': k, 'from': max(0, h['t'] - 0.4), 'to': h['t'] + 0.8, 'sound': 'audio/sudsprops'} for k, v in res.items() for h in v[:1]]}, open(jpath, 'w'), indent=1)
