import sys,subprocess,threading,http.server,functools,socketserver
from playwright.sync_api import sync_playwright
import pathlib
root=str(pathlib.Path(__file__).resolve().parents[2])
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory=root)
H.log_message=lambda *a:None
import http.server as _h; _h.SimpleHTTPRequestHandler.log_message=lambda *a:None
srv=socketserver.ThreadingTCPServer(("127.0.0.1",0),H);port=srv.server_address[1]
threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_page();pg.goto(f"http://127.0.0.1:{port}/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=60000);pg.wait_for_timeout(800)
    # solo play: no CPU seats unless the player switches BOTS FILL SEATS on
    assert 'OFF' in pg.inner_text('#botsBtn')
    print("btn:",pg.inner_text('#botsBtn'))
    pg.click('#go');pg.wait_for_timeout(1500)
    print("solo hud:",pg.inner_text('#hud').replace("\n"," | ")[:200])
    assert 'BOT' not in pg.inner_text('#hud'), 'solo got bots'
    print('PASS solo: only the player')
    pg.reload();pg.wait_for_function('window.__swarm',timeout=60000);pg.wait_for_timeout(800);pg.click('#botsBtn');print('btn2:',pg.inner_text('#botsBtn'));pg.click('#go');pg.wait_for_timeout(1500);assert 'BOT' in pg.inner_text('#hud'), 'opt-in gave no bots'
    print('PASS opt-in bots')
    b.close()
