"""UC-SBF10 evidence: render one hero alone in every action clip at 3 phases into a grid PNG (no fight, no VFX).
    py void-titan/polish/tools/pose_sheet.py <HeroName> <out.png> [json map action->clip name for heroes with their own clips]
    Each tile is labelled with the action, the phase and the lowest foot-bone height."""
import sys, json, base64, threading, functools, http.server, socketserver, io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT=Path(__file__).resolve().parents[3]; name,outp=sys.argv[1],sys.argv[2]
JS="""async(name)=>{const THREE=await import('three');const SU=await import('three/addons/utils/SkeletonUtils.js');
const ch=__sbf.ROSTER.findIndex(r=>r.n===name);const src=await __sbf.view.loadHero(ch);
const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(220,300);R.outputColorSpace=THREE.SRGBColorSpace;
const s=new THREE.Scene();s.background=new THREE.Color('#556070');s.add(new THREE.HemisphereLight(0xffffff,0x334455,1.8));const d=new THREE.DirectionalLight(0xffffff,2);d.position.set(2,4,5);s.add(d);
const fl=new THREE.Mesh(new THREE.PlaneGeometry(6,6),new THREE.MeshStandardMaterial({color:'#2a2f38'}));fl.rotation.x=-Math.PI/2;s.add(fl);
const c=new THREE.PerspectiveCamera(30,220/300,.1,50);c.position.set(2.2,1.6,7.5);c.lookAt(0,1.4,0);
const m=SU.clone(src.scene);m.scale.setScalar(src.k);m.rotation.y=.5;s.add(m);const mx=new THREE.AnimationMixer(m);const out=[];
const names=window.__acts||['idle','run','jump','slash','punch','shoot','cast','hit','super'];
const art=src.animations;const clipsMap=window.__clipsOf;
for(const a of names){const clip=src.animations.find(x=>x.name===((window.__map||{})[a]||a))||null;if(!clip){out.push([a,null]);continue}
 for(const f of [.15,.45,.75]){mx.stopAllAction();const act=mx.clipAction(clip);act.reset().play();mx.setTime(clip.duration*f);m.updateMatrixWorld(true);
  let minY=1e9;m.traverse(n=>{if(n.isBone){const p=n.getWorldPosition(new THREE.Vector3());if(/Foot|Toe/.test(n.name))minY=Math.min(minY,p.y)}});
  R.render(s,c);out.push([a+' '+f+' footY='+minY.toFixed(2),R.domElement.toDataURL('image/png')])}}
return out}"""
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=socketserver.ThreadingTCPServer(("127.0.0.1",0),functools.partial(Q,directory=str(ROOT)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
errs=[]
with sync_playwright() as p:
    br=p.chromium.launch(args=["--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist"])
    pg=br.new_page(); pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:m.type=="error" and errs.append(m.text))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"); pg.wait_for_function("window.__sbf&&window.__sbf.view",timeout=30000)
    pg.evaluate('m=>{window.__map=m}', json.loads(sys.argv[3]) if len(sys.argv)>3 else {}); res=pg.evaluate(JS,name); br.close()
from PIL import ImageDraw
tiles=[(l,Image.open(io.BytesIO(base64.b64decode(u.split(',',1)[1])))) for l,u in res if u]
cols=9; rows=(len(tiles)+cols-1)//cols; sh=Image.new('RGB',(220*cols,300*rows),'black'); dr=ImageDraw.Draw(sh)
for i,(l,im) in enumerate(tiles):
    x,y=(i%cols)*220,(i//cols)*300; sh.paste(im,(x,y)); dr.text((x+4,y+4),l,fill='white')
Path(outp).parent.mkdir(parents=True,exist_ok=True); sh.save(outp); print(outp, [l for l,u in res if not u], 'ERR',errs[:3])
print([l for l,u in res if u])
