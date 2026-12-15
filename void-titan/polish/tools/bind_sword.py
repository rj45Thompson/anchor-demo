"""blade-sword-bent: bind a modelled sword rigidly to the hand that holds it.

The auto-rig weighted Blade's sword to the leg, hip and loose extra bones, so it bent like rubber in every clip.
This picks the sword's vertices by their distance from the pommel-to-tip line in the bind pose and writes a glTF
SPARSE override on JOINTS_0 / WEIGHTS_0: those vertices follow mixamorigRightHand only. The mesh, the textures and
the compressed data are left as they are. It reads the rig's own weights to tell the sword from the belt, so run it
on the model as the rig made it (it refuses a file that already carries the override).

    py void-titan/polish/tools/bind_sword.py          # rewrite both Blade models
"""
import functools, http.server, json, socketserver, struct, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
MODELS = ["heroes/blade.meshy.glb", "low/heroes/blade.meshy.glb"]
HAND = "mixamorigRightHand"
# pommel and tip in the bind pose (metres), read off orthographic front and side renders of the unposed model
POMMEL, TIP = (-0.655, 1.082, 0.05), (0.146, 0.274, 0.568)
# reach from that line: the blade and grip, and wider where the crossguard is (there the leather belt flaps come close,
# so anything the rig gave to the legs, hips or spine stays with the body)
BLADE_R, GUARD_R, GUARD = 0.055, 0.10, (0.12, 0.34)

JS = """async(url)=>{const THREE=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const L=new GLTFLoader();L.setMeshoptDecoder(MeshoptDecoder);const g=await L.loadAsync(url);
let mesh;g.scene.traverse(n=>{if(n.isSkinnedMesh)mesh=n});g.scene.updateMatrixWorld(true);
const P=mesh.geometry.attributes.position,I=mesh.geometry.attributes.skinIndex,W=mesh.geometry.attributes.skinWeight,v=new THREE.Vector3(),pos=[],top=[];
for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);mesh.applyBoneTransform(i,v);v.applyMatrix4(mesh.matrixWorld);pos.push([v.x,v.y,v.z]);let k=0;for(let c=1;c<4;c++)if(W.getComponent(i,c)>W.getComponent(i,k))k=c;top.push(mesh.skeleton.bones[I.getComponent(i,k)].name)}
return {pos,top,bones:mesh.skeleton.bones.map(b=>b.name)}}"""


def on_sword(p, bone):
    d = [b - a for a, b in zip(POMMEL, TIP)]
    t = sum((x - a) * k for x, a, k in zip(p, POMMEL, d)) / sum(k * k for k in d)
    if not -0.08 < t < 1.04:
        return False
    c = max(0.0, min(1.0, t))
    dist = sum((x - a - c * k) ** 2 for x, a, k in zip(p, POMMEL, d)) ** 0.5
    body = any(k in bone for k in ("Leg", "Hips", "Spine"))
    return dist < BLADE_R or (GUARD[0] < t < GUARD[1] and dist < GUARD_R and not body)


def patch(path, picked, hand):
    raw = path.read_bytes()
    jlen = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:20 + jlen])
    blen = struct.unpack_from("<I", raw, 20 + jlen)[0]
    blob = bytearray(raw[28 + jlen:28 + jlen + blen])
    attrs = doc["meshes"][0]["primitives"][0]["attributes"]
    acc = [doc["accessors"][attrs["JOINTS_0"]], doc["accessors"][attrs["WEIGHTS_0"]]]
    if any(a["componentType"] != 5121 or a["type"] != "VEC4" for a in acc):
        raise SystemExit(f"{path}: joints / weights are not byte VEC4, this tool would write them wrong")
    if "sparse" in acc[0]:
        raise SystemExit(f"{path}: already carries the override; take the rig's own file from git before running this")

    def view(data):
        while len(blob) % 4:
            blob.append(0)
        doc["bufferViews"].append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data)})
        blob.extend(data)
        return len(doc["bufferViews"]) - 1

    n = len(picked)
    ind = view(struct.pack(f"<{n}H", *picked))
    for a, quad in zip(acc, ((hand, 0, 0, 0), (255, 0, 0, 0))):
        a["sparse"] = {"count": n, "indices": {"bufferView": ind, "componentType": 5123},
                       "values": {"bufferView": view(bytes(quad) * n)}}
    while len(blob) % 4:
        blob.append(0)
    doc["buffers"][0]["byteLength"] = len(blob)
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    path.write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(blob)) + struct.pack("<II", len(text), 0x4E4F534A)
                     + text + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))


def main():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page()
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html")
            pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            for m in MODELS:
                got = pg.evaluate(JS, m)
                picked = [i for i, q in enumerate(got["pos"]) if on_sword(q, got["top"][i])]
                if not 300 < len(picked) < 3000:
                    raise SystemExit(f"{m}: {len(picked)} vertices on the sword line, the model has changed; nothing written")
                patch(ROOT / "void-titan" / m, picked, got["bones"].index(HAND))
                print(m, len(picked), "vertices bound to", HAND)
        finally:
            br.close(); srv.shutdown()


if __name__ == "__main__":
    main()
