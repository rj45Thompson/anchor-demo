"""Read Unity VFX prefabs (Shuriken) and their materials straight off disk into a plain JSON summary (UC-SBF11 step 1).

    py void-titan/polish/tools/fx_extract.py <out.json> <prefab path relative to the private project's Assets folder> [...]

Reads ONLY from the three packs the owner approved for this game: Hovl Studio, Piloto Studio, Vefects. No Unity, nothing written
outside <out.json>. Every value is what the YAML says; a field the file does not carry comes out as null (never a default).

Rules carried over from the private project's Shuriken->Niagara converter (.opus-tools/vfxport/README.md and shuriken_ir.py), not re-derived:
  * MinMaxCurve at serializedVersion 2: minMaxState 0 = `scalar`, 3 = [minScalar, scalar]; 1/2 = scalar x curve(s).
  * Gradients: key0..7 with ctime/atime in 0..65535; m_NumColorKeys / m_NumAlphaKeys say how many are live.
  * Blend mode is the material's _DstBlend NUMBER (1 = One = additive, 10 = OneMinusSrcAlpha = alpha blend); the shader name lies.
  * A renderer with m_Enabled 0 draws nothing.
  * Document anchors are SIGNED 64-bit fileIDs.
"""
import json, os, re, sys
from pathlib import Path
import yaml

ASSETS = Path(os.environ.get("VFX_ASSETS_DIR", "Assets"))   # the Unity project's Assets folder (env VFX_ASSETS_DIR)
PACKS = ["Hovl Studio", "Piloto Studio", "Vefects"]
DOC_RE = re.compile(r"^--- !u!(\d+) &(-?\d+)(?: stripped)?\s*$", re.M)


class L(yaml.CSafeLoader):
    pass


L.add_multi_constructor("tag:unity3d.com,2011:", lambda ld, suf, node: ld.construct_mapping(node, deep=True))
L.yaml_implicit_resolvers = {k: [(t, rx) for t, rx in v if t not in ("tag:yaml.org,2002:int", "tag:yaml.org,2002:bool")]
                             for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()}
L.add_implicit_resolver("tag:yaml.org,2002:int", re.compile(r"^[-+]?(?:0|[1-9][0-9]*)$"), list("-+0123456789"))


def load(path):
    text = open(path, encoding="utf-8", errors="ignore").read()
    marks = [(m.start(), m.end(), m.group(1), m.group(2)) for m in DOC_RE.finditer(text)]
    out = {}
    for i, (s, e, cls, fid) in enumerate(marks):
        end = marks[i + 1][0] if i + 1 < len(marks) else len(text)
        d = yaml.load(text[e:end], Loader=L)   # a parse error is an error: no fallback (IRON LAW 2)
        if isinstance(d, dict) and len(d) == 1:
            d = list(d.values())[0]
        out[fid] = (cls, d if isinstance(d, dict) else {})
    return out


_G = None


def guid_map():
    global _G
    if _G is None:
        _G = {}
        for p in PACKS:
            for root, _, files in os.walk(ASSETS / p):
                for f in files:
                    if f.endswith(".meta"):
                        fp = os.path.join(root, f)
                        with open(fp, encoding="utf-8", errors="ignore") as fh:
                            for line in fh:
                                if line.startswith("guid:"):
                                    _G[line.split()[1]] = os.path.relpath(fp[:-5], ASSETS).replace("\\", "/")
                                    break
    return _G


def gpath(ref):
    if not isinstance(ref, dict) or not ref.get("guid"):
        return None
    return guid_map().get(ref["guid"], "UNRESOLVED guid " + ref["guid"] + " (outside the three packs)")


def curve(c):
    return [[round(k.get("time", 0), 4), round(k.get("value", 0), 4)] for k in (c or {}).get("m_Curve") or [] if isinstance(k, dict)]


def minmax(d):
    if not isinstance(d, dict):
        return None
    st = d.get("minMaxState", 0)
    if st == 0:
        return {"const": d.get("scalar")}
    if st == 3:
        return {"min": d.get("minScalar"), "max": d.get("scalar")} if "minScalar" in d else {"UNREAD": "randomConstants without minScalar"}
    o = {"scalar": d.get("scalar"), "curve": curve(d.get("maxCurve"))}
    if st == 2:
        o["curveMin"] = curve(d.get("minCurve"))
    return o


def col(c):
    return [round(float(c.get(k, 1.0)), 4) for k in "rgba"] if isinstance(c, dict) else None


def gradient(g):
    if not isinstance(g, dict):
        return None
    nc, na = g.get("m_NumColorKeys", 0), g.get("m_NumAlphaKeys", 0)
    cs = [[round(g["ctime%d" % i] / 65535, 3)] + col(g["key%d" % i])[:3] for i in range(nc) if ("key%d" % i) in g]
    al = [[round(g["atime%d" % i] / 65535, 3), round(g["key%d" % i].get("a", 1.0), 3)] for i in range(na) if ("key%d" % i) in g]
    return {"color": cs, "alpha": al}


def mmgrad(d):
    if not isinstance(d, dict):
        return None
    st = d.get("minMaxState", 0)
    if st == 0:
        return {"color": col(d.get("maxColor"))}
    if st == 1:
        return {"gradient": gradient(d.get("maxGradient"))}
    if st == 2:
        return {"min": col(d.get("minColor")), "max": col(d.get("maxColor"))}
    if st == 3:
        return {"gradientMin": gradient(d.get("minGradient")), "gradient": gradient(d.get("maxGradient"))}
    if st == 4:   # RandomColor: "a list of colors chosen from at random" = the gradient sampled at a random time per particle
        return {"gradient": gradient(d.get("maxGradient")), "randomColor": True}
    return {"UNREAD": "gradient minMaxState %s" % st}


_MAT = {}


def material(rel):
    if rel in _MAT:
        return _MAT[rel]
    _MAT[rel] = _material(rel)
    return _MAT[rel]


def _material(rel):
    if not rel or rel.startswith("UNRESOLVED"):
        return {"UNREAD": rel or "no material"}
    docs = load(ASSETS / rel)
    m = next(d for c, d in docs.values() if c == "21")
    sp = m.get("m_SavedProperties") or {}
    tex = {}
    for e in sp.get("m_TexEnvs") or []:
        for k, v in e.items():
            p = gpath(v.get("m_Texture"))
            if p:
                tex[k] = {"path": p, "scale": [v["m_Scale"]["x"], v["m_Scale"]["y"]], "offset": [v["m_Offset"]["x"], v["m_Offset"]["y"]]}
    fl = {k: v for e in sp.get("m_Floats") or [] for k, v in e.items()}
    cl = {k: col(v) for e in sp.get("m_Colors") or [] for k, v in e.items()}
    dst = fl.get("_DstBlend")
    blend = {1: "additive", 10: "alpha"}.get(dst, None if dst is None else "dst%s" % dst)
    return {"path": rel, "shader": gpath(m.get("m_Shader")) or m.get("m_Shader"), "keywords": m.get("m_ValidKeywords") or (m.get("m_ShaderKeywords") or "").split(), "tex": tex, "DstBlend": dst, "SrcBlend": fl.get("_SrcBlend"),
            "blend": blend if dst is not None else "UNREAD: material has no _DstBlend", "colors": cl,
            "floats": fl}


def prefab(rel):
    docs = load(ASSETS / rel)
    go = {f: d for f, (c, d) in docs.items() if c == "1"}
    rend = {str(d.get("m_GameObject", {}).get("fileID")): d for f, (c, d) in docs.items() if c == "199"}
    tr_of = {str(d.get("m_GameObject", {}).get("fileID")): d for f, (c, d) in docs.items() if c == "4"}
    tr_by = {f: d for f, (c, d) in docs.items() if c == "4"}

    def qmul(a, b):
        ax, ay, az, aw = a; bx, by, bz, bw = b
        return (aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz)

    def world_rot(gid):
        """the emitter's rotation inside the prefab: m_LocalRotation composed up the m_Father chain (root included)"""
        t, q = tr_of.get(gid), (0.0, 0.0, 0.0, 1.0)
        while t:
            r = t.get("m_LocalRotation") or {}
            q = qmul((float(r.get("x", 0)), float(r.get("y", 0)), float(r.get("z", 0)), float(r.get("w", 1))), q)
            t = tr_by.get(str((t.get("m_Father") or {}).get("fileID")))
        return [round(v, 5) for v in q]
    ems = []
    for f, (c, ps) in docs.items():
        if c != "198":
            continue
        gid = str(ps.get("m_GameObject", {}).get("fileID"))
        name = go.get(gid, {}).get("m_Name")
        r = rend.get(gid) or {}
        init = ps.get("InitialModule") or {}
        uv = ps.get("UVModule") or {}
        colm, size, shape, emis, rot, tr, vel = (ps.get(k) or {} for k in ("ColorModule", "SizeModule", "ShapeModule", "EmissionModule", "RotationModule", "TrailModule", "VelocityModule"))
        mats = [gpath(m) for m in r.get("m_Materials") or []]
        e = {"emitter": name, "duration": ps.get("lengthInSec"), "looping": ps.get("looping"),
             "simulationSpace": {0: "Local", 1: "World", 2: "Custom"}.get(ps.get("moveWithTransform"), ps.get("moveWithTransform")),
             "startDelay": minmax(ps.get("startDelay")),
             "prefabRotation": world_rot(gid), "rotation3D": init.get("rotation3D"), "startRotationX": minmax(init.get("startRotationX")) if init.get("rotation3D") else None,
             "renderer": {"mesh": (lambda m: m and {"fileID": m.get("fileID"), "guid": m.get("guid")})(r.get("m_Mesh")), "alignment": r.get("m_RenderAlignment"),
                          "enabled": r.get("m_Enabled"), "mode": {0: "Billboard", 1: "Stretch", 2: "Horizontal", 3: "Vertical", 4: "Mesh", 5: "None"}.get(r.get("m_RenderMode"), r.get("m_RenderMode")),
                          "lengthScale": r.get("m_LengthScale"), "velocityScale": r.get("m_VelocityScale")},
             "startLifetime": minmax(init.get("startLifetime")), "startSpeed": minmax(init.get("startSpeed")),
             "startSize": minmax(init.get("startSize")), "size3D": init.get("size3D"), "startSizeY": minmax(init.get("startSizeY")) if init.get("size3D") else None,
             "startColor": mmgrad(init.get("startColor")), "startRotation": minmax(init.get("startRotation")),
             "gravity": minmax(init.get("gravityModifier")), "maxParticles": init.get("maxNumParticles"),
             "emission": {"rate": minmax(emis.get("rateOverTime")), "bursts": [{"time": b.get("time"), "count": minmax(b.get("countCurve"))} for b in emis.get("m_Bursts") or []]} if emis.get("enabled") else None,
             "shape": {"type": shape.get("type"), "radius": (shape.get("radius") or {}).get("value"), "angle": shape.get("angle"),
                       "rotation": [float((shape.get("m_Rotation") or {}).get(k, 0)) for k in "xyz"]} if shape.get("enabled") else None,
             # Velocity over Lifetime (final pass 2026-12-10): read, so a layer that only moves by it (Piloto's flecks drift up) is not drawn frozen
             "velocityOverLifetime": {"x": minmax(vel.get("x")), "y": minmax(vel.get("y")), "z": minmax(vel.get("z")), "space": {0: "Local", 1: "World"}.get(vel.get("inWorldSpace"), vel.get("inWorldSpace")),
                                      "orbital": any((minmax(vel.get(k)) or {}).get("const") for k in ("orbitalX", "orbitalY", "orbitalZ")),
                                      "radial": (minmax(vel.get("radial")) or {}).get("const"), "speedModifier": minmax(vel.get("speedModifier"))} if vel.get("enabled") else None,
             "colorOverLifetime": gradient((colm.get("gradient") or {}).get("maxGradient")) if colm.get("enabled") else None,
             "sizeOverLifetime": minmax(size.get("curve")) if size.get("enabled") else None,
             "rotationOverLifetime": minmax(rot.get("curve")) if rot.get("enabled") else None,
             "sheet": {"tilesX": uv.get("tilesX"), "tilesY": uv.get("tilesY"), "animationType": uv.get("animationType"), "frameOverTime": minmax(uv.get("frameOverTime")),
                       "startFrame": minmax(uv.get("startFrame")), "cycles": uv.get("cycles")} if uv.get("enabled") else None,
             "trail": {"lifetime": minmax(tr.get("lifetime")), "widthOverTrail": minmax(tr.get("widthOverTrail")), "colorOverTrail": mmgrad(tr.get("colorOverTrail"))} if tr.get("enabled") else None,
             "materials": [material(m) for m in mats]}
        ems.append(e)
    lines = []
    for f, (c, lr) in docs.items():
        if c not in ("120", "96"):   # LineRenderer / TrailRenderer: the beam body of Hovl's lasers is one of these
            continue
        gid = str(lr.get("m_GameObject", {}).get("fileID"))
        p = lr.get("m_Parameters") or {}
        lines.append({"kind": {"120": "LineRenderer", "96": "TrailRenderer"}[c], "object": go.get(gid, {}).get("m_Name"), "enabled": lr.get("m_Enabled"),
                      "widthMultiplier": p.get("widthMultiplier"), "widthCurve": curve(p.get("widthCurve")), "colorGradient": gradient(p.get("colorGradient")),
                      "textureMode": p.get("textureMode"), "time": lr.get("m_Time"), "materials": [material(gpath(m)) for m in lr.get("m_Materials") or []]})
    scripts = []
    for f, (c, mb) in docs.items():   # MonoBehaviour fields that drive the look (Hovl's laser script: texture length along the beam)
        if c == "114" and any(k in mb for k in ("MainTextureLength", "NoiseTextureLength", "HitOffset", "MaxLength")):
            scripts.append({k: mb[k] for k in ("MainTextureLength", "NoiseTextureLength", "HitOffset", "MaxLength") if k in mb})
    return {"prefab": rel, "emitters": ems, "lines": lines, "scripts": scripts}


if __name__ == "__main__":
    out = Path(sys.argv[1])
    res = []
    for rel in sys.argv[2:]:
        if not any(rel.startswith(p + "/") for p in PACKS):
            sys.exit("refused: %s is not in Hovl Studio, Piloto Studio or Vefects" % rel)
        res.append(prefab(rel))
    out.write_text(json.dumps(res, indent=1))
    print(out, len(res), "prefabs", sum(len(r["emitters"]) for r in res), "emitters")
