import os
QS = os.environ.get("MB_QS", "")
import sys,threading,http.server,functools,socketserver,pathlib
from playwright.sync_api import sync_playwright
root=sys.argv[1] if len(sys.argv)>1 else str(pathlib.Path(__file__).resolve().parents[2])
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory=root);H.log_message=lambda *a:None
http.server.SimpleHTTPRequestHandler.log_message=lambda *a:None
srv=socketserver.ThreadingTCPServer(("127.0.0.1",0),H);port=srv.server_address[1];threading.Thread(target=srv.serve_forever,daemon=True).start()
errs=[];bad=[]
with sync_playwright() as p:
  b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--autoplay-policy=user-gesture-required"])
  pg=b.new_page(viewport={'width':915,'height':412})
  pg.add_init_script("window.__ac=[];window.__starts=0;const A=window.AudioContext;window.AudioContext=class extends A{constructor(...a){super(...a);window.__ac.push(this)}};const S=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){window.__starts++;return S.apply(this,a)}")
  pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
  pg.on('pageerror',lambda e: errs.append(str(e)))
  pg.on('requestfailed',lambda r: bad.append(r.url))
  pg.on('response',lambda r: bad.append(r.url) if r.status>=400 else None)
  pg.goto(f"http://127.0.0.1:{port}/minebot/{QS}");pg.wait_for_timeout(2500)
  print("label:",pg.inner_text('#snd'))
  pg.click('#start');pg.wait_for_timeout(2500)
  print('ctx states:',pg.evaluate('__ac.map(c=>c.state)'),'sources started:',pg.evaluate('__starts'))
  assert pg.evaluate('__ac.some(c=>c.state==="running")') and pg.evaluate('__starts')>0
  pg.click('#snd');pg.wait_for_timeout(300);l1=pg.inner_text('#snd');ls=pg.evaluate("localStorage.getItem('minebot.sound')")
  pg.keyboard.press('m');pg.wait_for_timeout(300);l2=pg.inner_text('#snd');ls2=pg.evaluate("localStorage.getItem('minebot.sound')")
  print("after click:",l1,ls,"after M:",l2,ls2)
  assert l1=='SOUND OFF' and ls=='off' and l2=='SOUND' and ls2=='on'
  print("errors:",errs[:5],"bad:",bad[:5])
  b.close()
