"""payload-headroom: halve the side of the 1024 px metallic-roughness maps inside the models (the bosses already ship 512).
usage: shrink.py <repo> [--write]. Without --write it only reports. Only maps used as metallic-roughness and nothing else are touched."""
import json, struct, sys
from io import BytesIO
from pathlib import Path
from PIL import Image

game = Path(sys.argv[1]) / "void-titan"
write = "--write" in sys.argv
KEEP = {"shop/armory.glb"}   # its metal changed visibly when halved: 12.7 % of pixels in a close-up moved more than 8 levels (every other model: 4.3 % or less)
saved = 0
for f in sorted(game.rglob("*.glb")):
    if {"polish", "low"} & set(f.parts) or f.relative_to(game).as_posix() in KEEP:
        continue
    b = f.read_bytes()
    jlen = struct.unpack("<I", b[12:16])[0]
    d = json.loads(b[20:20 + jlen])
    blob = b[20 + jlen + 8:]
    textures = d.get("textures", [])
    source = [t.get("extensions", {}).get("EXT_texture_webp", {}).get("source", t.get("source")) for t in textures]
    role = {}
    for m in d.get("materials", []):
        p = m.get("pbrMetallicRoughness", {})
        for name, ref in (("base", p.get("baseColorTexture")), ("mr", p.get("metallicRoughnessTexture")),
                          ("normal", m.get("normalTexture")), ("emissive", m.get("emissiveTexture")), ("occlusion", m.get("occlusionTexture"))):
            if ref:
                role.setdefault(source[ref["index"]], set()).add(name)
        if any("Texture" in k for e in m.get("extensions", {}).values() for k in e):
            raise SystemExit(f"{f}: a material extension has textures, roles unknown")
    new = {}
    for i, im in enumerate(d.get("images", [])):
        if role.get(i) != {"mr"}:
            continue
        vi = im["bufferView"]
        v = d["bufferViews"][vi]
        assert v["buffer"] == 0
        data = blob[v.get("byteOffset", 0):][: v["byteLength"]]
        pic = Image.open(BytesIO(data))
        if max(pic.size) <= 512:
            continue
        out = BytesIO()
        pic.resize((pic.width // 2, pic.height // 2), Image.LANCZOS).save(out, "WEBP", quality=90, method=6)
        out = out.getvalue()
        if len(out) < len(data):
            new[vi] = out
    if not new:
        continue
    # repack buffer 0 in its old order, so only the replaced images change
    spans = []
    for vi, v in enumerate(d["bufferViews"]):
        ext = v.get("extensions", {}).get("EXT_meshopt_compression")
        for holder in (v, ext):
            if holder is not None and holder["buffer"] == 0:
                spans.append((holder.get("byteOffset", 0), vi, holder))
    out = bytearray()
    end = 0
    for off, vi, holder in sorted(spans, key=lambda s: s[0]):
        assert off >= end, f"{f}: views overlap"
        end = off + holder["byteLength"]
        chunk = new.get(vi, blob[off:end])
        out += b"\0" * (-len(out) % 4)
        holder["byteOffset"] = len(out)
        holder["byteLength"] = len(chunk)
        out += chunk
    out += b"\0" * (-len(out) % 4)
    d["buffers"][0]["byteLength"] = len(out)
    js = json.dumps(d, separators=(",", ":"), ensure_ascii=False).encode()
    js += b" " * (-len(js) % 4)
    glb = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack("<I4s", len(js), b"JSON") + js + struct.pack("<I4s", len(out), b"BIN\0") + out
    saved += len(b) - len(glb)
    print(f"{len(b) - len(glb):8} {f.relative_to(game).as_posix()} maps {len(new)}")
    if write:
        f.write_bytes(glb)
print("saved", saved, "bytes", "(written)" if write else "(report only)")
