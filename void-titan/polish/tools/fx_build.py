"""Build void-titan/fx/fx.json and the fx textures from the owner's Unity VFX packs (UC-SBF11 steps 1-2).

    py -B void-titan/polish/tools/fx_build.py

The ONLY choices made here are which prefab plays which game effect (SPEC) and which porting rules apply per shader (below).
Every particle number in fx.json is READ from the prefab or material YAML by fx_extract.py and carries its source; a feature
this port does not draw is listed per layer under "notPorted" (never silently dropped), and a layer that cannot be drawn
faithfully is left out with its reason under "skipped".

Shader rules - each one READ from the shader itself, never from its name:
  Hovl HS_Blend_CG.shadergraph (traced node by node, 2026-12-09):
      colour = MainTex.rgb x Noise.rgb x vertexColour x _Color x _Emission ;  alpha = MainTex.a x Noise.a x vc.a x _Color.a x _Opacity
      (the Noise multiply, the Flow/Mask UV distortion, the depth fade and "Use center glow" are listed as notPorted)
  Piloto UberFXSG.shadergraph (traced): colour = vc x pick(MainTex, _MainTextureChannel) ; alpha = vc.a x pick(MainTex, _MainAlphaChannel)
      Only layers with colour ramping, fresnel, UV offset, alpha override and distortion all OFF are ported; erosion (dissolve by
      the Shuriken custom-data stream) ON is listed notPorted.
  Vefects SH_Vefects_URP_Unlit_Flipbook_Pixel_01.shader (read, frag lines 439-449): colour = vc x lerp(lerp(lerp(_Outline,_B,t.b),_G,t.g),_R,t.r)
      x _Emissive ; alpha = vc.a x t.a. The palette lerp is baked into the texture; HDR palette colours above 1 are kept as the layer gain.
Blend: the material's _DstBlend NUMBER (1 additive, 10 alpha). Texture filtering: the importer's filterMode (0 = point) from the .meta.
"""
import hashlib, json, re, sys
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import fx_extract as X

GAME = Path(__file__).resolve().parents[2]
OUT = GAME / "fx"
H, HA = "Hovl Studio", "Hovl Studio/AAA Projectiles Vol 1/Prefabs"
P = "Piloto Studio/Elemental VFX Mega Bundle"
V = "Vefects/Pixel Craft VFX URP/VFX"
hh = lambda kind, n: f"{HA}/{'Projectiles 2D/2D Projectile' if kind == 'P' else 'Flash and hits/' + kind} {n}.prefab"

# effect id -> prefab. The game side (which game event plays it, scale, tint) lives in fx.json "map" and in view.js.
SPEC = {}
HOVL_EL = {"shock": "2 electro", "light": "4 yellow arrow", "ice": "26 blue crystal", "fire": "16 fire", "phys": "8 dagger",
           "earth": "25 orange explosion", "dark": "3 black fire", "sound": "15 pink crystal", "time": "9 water", "cosmic": "22 cute star",
           "acid": "12 slime", "nature": "1 nature arrow", "boss": "17 nova violet"}
for el, n in HOVL_EL.items():
    SPEC[el + ".proj"] = {"light": f"{P}/Light/Projectile_Light.prefab", "sound": f"{P}/Disco/SoundOrb.prefab"}.get(el) or hh("P", n)   # Hovl's yellow arrow and pink crystal are mesh particles
    SPEC[el + ".hit"] = hh("Hit", n)
    SPEC[el + ".cast"] = hh("Flash", n) if el != "phys" else f"{V}/Sword Slash/Particles/VFX_Sword_Slash_01_Mask_Static.prefab"
BIG = {"fire": f"{P}/Fire/AOE_Explosion_Fire.prefab", "ice": f"{P}/Frost/AOE_Explosion_Frost.prefab", "shock": f"{H}/AOE Magic spells Vol.1/Prefabs/Lightning strike.prefab",
       "light": f"{P}/Light/AOE_Explosion_Light.prefab", "dark": f"{P}/Dark/AOE_Explosion_Dark.prefab", "phys": f"{P}/Wind/AOE_Explosion_Wind.prefab",
       "earth": f"{H}/AOE Magic spells Vol.1/Prefabs/Meteor hit.prefab", "sound": f"{P}/Disco/CS_Impact_Disco.prefab", "time": f"{P}/Arcane/AOE_Explosion_Arcane.prefab",
       "cosmic": f"{P}/Universe/AOE_Explosion_Universe.prefab", "acid": f"{P}/Poison And Acid/Green/17_Impact_Goo.prefab", "nature": f"{P}/Nature/AOE_Explosion_Nature.prefab",
       "boss": f"{P}/Void/AOE_Explosion_Void.prefab"}
for el, p in BIG.items():
    SPEC[el + ".big"] = p
SPEC.update({
    "spark": f"{V}/Impact Sparks/Particles/VFX_Impact_Sparks_01_Mask_Static.prefab",
    "hurt": f"{H}/RPG VFX Bundle/Random effect prefabs/Punch Hit.prefab",
    "crit": f"{V}/Critical Attack/Particles/VFX_Critical_Attack_01_Mask.prefab",
    "heal": f"{V}/Heal/Particles/VFX_Heal_01_Mask_Static.prefab",
    "revive": f"{V}/Respawn/Particles/VFX_Respawn_01_Mask_Static.prefab",
    "blink": f"{V}/Teleport/Particles/VFX_Teleport_01_Mask_Static.prefab",
    "block": f"{V}/Shield/Particles/VFX_Shield_01_Mask_Static.prefab",
    "dust": f"{V}/Dust/Particles/VFX_Dust_01_Mask_Bunch.prefab",
    "corrode": f"{V}/Poison Debuff/Particles/VFX_Poison_Debuff_01_Mask_Static.prefab",
    "magic": f"{V}/Magic Impact/Particles/VFX_Magic_Impact_01_Mask_Static.prefab",
    "ring": f"{HA}/Flash and hits/Hit 19 circle bomb.prefab",
    "flare": f"{HA}/Flash and hits/Flash 18 nova orange.prefab",
    "meteor": f"{H}/AOE Magic spells Vol.1/Prefabs/Meteor.prefab",
    "blackhole": f"{P}/Void/BlackHole_Void_Loop.prefab",
    "circle.sun": f"{H}/Magic circles/Prefabs/Magic circle sun.prefab",
    "circle.dark": f"{H}/Magic circles/Prefabs/Magic circle dark star.prefab",
    "circle.blood": f"{H}/Magic circles/Prefabs/Magic circle blood.prefab",
    "circle.fire": f"{H}/Magic circles/Prefabs/Magic circle fire.prefab",
    "circle.water": f"{H}/Magic circles/Prefabs/Magic circle water.prefab",
    "circle.nature": f"{H}/Magic circles/Prefabs/Magic circle forest archer.prefab",
    "circle.electro": f"{H}/Magic circles/Prefabs/Magic circle electro.prefab",
    "circle.pink": f"{H}/Magic circles/Prefabs/Magic circle pink.prefab",
    "shield.runes": f"{H}/Magic circles/Prefabs/Magic shield runes.prefab",
})
# beams: the LineRenderer body of Hovl's lasers (their impact particles are separate effects)
BEAMS = {"laser.red": "Laser beam 4 red", "laser.electro": "Laser beam 2 electro", "laser.magic": "Laser beam 5 magic", "laser.fire": "Laser beam 10 fire",
         "laser.ray": "Laser beam 9 ray", "laser.dark": "Laser beam 3 dark fire", "laser.soul": "Laser beam 8 soul", "laser.nature": "Laser beam 1 nature"}
MAX_LAYERS = 6


def fam(shader):
    s = str(shader)
    if s.endswith("HS_Blend_CG.shadergraph"):
        return "hovl"
    if s.endswith("UberFXSG.shadergraph"):
        return "piloto"
    if "SH_Vefects_URP_Unlit_Flipbook_Pixel_01.shader" in s:
        return "vefects"
    return None


def num(mm):
    """a READ MinMaxCurve -> (lo, hi) for a constant or random-between-constants; a curve's scalar x its key range; None when unread"""
    if not mm:
        return None
    if "const" in mm:
        return [mm["const"], mm["const"]]
    if "min" in mm:
        return sorted([mm["min"], mm["max"]])
    if "curve" in mm and mm["curve"]:
        vs = [v for _, v in mm["curve"]] + [v for _, v in mm.get("curveMin", [])]
        return [mm["scalar"] * min(vs), mm["scalar"] * max(vs)]
    return None


def curve01(mm):
    """a size/frame-over-lifetime curve as [[t, v], ...] with the scalar applied (constant -> two keys)"""
    if not mm:
        return None
    if "const" in mm:
        return [[0, mm["const"]], [1, mm["const"]]]
    if "curve" in mm and mm["curve"]:
        return [[t, v * mm["scalar"]] for t, v in mm["curve"]]
    if "min" in mm:
        return [[0, (mm["min"] + mm["max"]) / 2], [1, (mm["min"] + mm["max"]) / 2]]
    return None


def filter_mode(rel):
    m = re.search(r"filterMode: (-?\d+)", (X.ASSETS / (rel + ".meta")).read_text(encoding="utf-8", errors="ignore"))
    return int(m.group(1)) if m else None


TEX = {}


def bake(rel, fmly, mat):
    """convert one source texture to webp (<= 512 px); returns (file, gain, note). The bake per shader family is stated above."""
    key = (rel, fmly, json.dumps(mat.get("colors", {}).get("_MainTextureChannel")), json.dumps(mat.get("colors", {}).get("_MainAlphaChannel")),
           json.dumps([mat.get("colors", {}).get(k) for k in ("_R", "_G", "_B", "_Outline")]) if fmly == "vefects" else "")
    if key in TEX:
        return TEX[key]
    im = Image.open(X.ASSETS / rel).convert("RGBA")
    gain, note = 1.0, None
    # the texture importer's Alpha Source (TextureImporter.alphaUsage, READ from the .meta): 0 None = opaque, 1 Input = the file's
    # alpha, 2 From Gray Scale. The grayscale weights Unity uses are NOT read here: PIL's "L" (ITU-R 601 luma) stands in, noted per texture.
    au = re.search(r"alphaUsage: (\d+)", (X.ASSETS / (rel + ".meta")).read_text(encoding="utf-8", errors="ignore"))
    if not au:
        raise SystemExit(f"{rel}.meta has no alphaUsage")
    au = int(au.group(1))
    if au == 0:
        im.putalpha(255)
    elif au == 2:
        im.putalpha(im.convert("L"))
        note = "alpha from grayscale (alphaUsage 2; ITU-R 601 luma, Unity's weights not read)"
    elif au != 1:
        raise SystemExit(f"{rel}: alphaUsage {au} not handled")
    if fmly == "piloto":
        cc, ac = mat["colors"].get("_MainTextureChannel"), mat["colors"].get("_MainAlphaChannel")
        if cc is None or ac is None:
            raise SystemExit(f"{mat['path']}: no _MainTextureChannel/_MainAlphaChannel - cannot bake")
        import numpy as np
        t = np.asarray(im, dtype=np.float32) / 255
        # Functions/Channel Picker.shadersubgraph: per channel tex x weight (Combine of 4 Multiply); .rgb is the colour
        rgb = t[..., :3] * np.array(cc[:3], dtype=np.float32)
        # Functions/Channel Picker Add.shadersubgraph: saturate(sum of tex x weight) is the alpha
        a = np.clip((t * np.array(ac[:4], dtype=np.float32)).sum(-1, keepdims=True), 0, 1)
        gain = max(1.0, float(rgb.max()))
        im = Image.fromarray((np.concatenate([np.clip(rgb / gain, 0, 1), a], -1) * 255).round().astype(np.uint8), "RGBA")
        note = (note + "; " if note else "") + "UberFXSG channel pickers baked (colour %s, alpha %s); gain %.3g" % (cc, ac, gain)
    elif fmly == "vefects":
        c = mat["colors"]
        pal = [c.get(k) for k in ("_Outline", "_B", "_G", "_R")]
        if None in pal:
            raise SystemExit(f"{mat['path']}: palette colour missing")
        gain = max(1.0, *[max(p[:3]) for p in pal])
        pal = [[x / gain for x in p[:3]] for p in pal]
        import numpy as np
        t = np.asarray(im, dtype=np.float32) / 255
        pal = np.array(pal, dtype=np.float32)
        col = pal[0] + (pal[1] - pal[0]) * t[..., 2:3]
        col = col + (pal[2] - col) * t[..., 1:2]
        col = col + (pal[3] - col) * t[..., 0:1]
        im = Image.fromarray(np.concatenate([np.clip(col, 0, 1), t[..., 3:4]], -1).__mul__(255).round().astype(np.uint8), "RGBA")
        note = (note + "; " if note else "") + "palette _Outline/_B/_G/_R baked; HDR gain %.3g" % gain
    s = 512 / max(im.size)
    if s < 1:
        im = im.resize((max(1, round(im.size[0] * s)), max(1, round(im.size[1] * s))), Image.LANCZOS if filter_mode(rel) != 0 else Image.NEAREST)
    name = re.sub(r"[^A-Za-z0-9]+", "_", Path(rel).stem) + ("" if fmly == "hovl" else "_" + hashlib.md5(repr(key).encode()).hexdigest()[:6]) + ".webp"
    im.save(OUT / name, "WEBP", quality=88, method=6)
    TEX[key] = (name, gain, note)
    return TEX[key]


def layer(e, src):
    """one Shuriken emitter -> a drawable layer, or ("skip", reason)"""
    r = e["renderer"]
    if not r["enabled"]:
        return "skip", "renderer disabled (m_Enabled 0) - Unity draws nothing"
    if r["mode"] in ("Billboard", "Mesh") and r.get("alignment") in (1, 2):
        # World / Local alignment: the quad keeps the prefab's own orientation. READ that rotation and turn the quad's normal (local -Z):
        # facing up or down -> a ground decal (Horizontal); facing the camera axis (+-Z) -> drawn camera-facing; anything else is not ported.
        import math
        x, y, z, w = e["prefabRotation"]
        n0 = (0.0, 0.0, -1.0)
        if e.get("rotation3D"):   # a 3D start rotation turns the quad first: about X by startRotationX (radians); Y/Z spin it in its plane only when X is 0
            rx = num(e["startRotationX"])
            if rx is None or abs(rx[1] - rx[0]) > 1e-3:
                return "skip", f"3D start rotation X {e['startRotationX']} not a constant"
            n0 = (0.0, math.sin(rx[0]), -math.cos(rx[0]))
        # rotate n0 by the prefab quaternion
        vx, vy, vz = n0
        tx, ty, tz = 2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)
        n = (vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx))
        if r["mode"] == "Billboard" or r.get("mesh") and str(r["mesh"].get("fileID")) == "10210":
            if abs(n[1]) > .9:
                r = dict(r, mode="Horizontal", note="alignment %s, prefab rotation %s -> lies flat (ground decal)" % (r["alignment"], e["prefabRotation"]))
            elif abs(n[2]) > .9:
                r = dict(r, mode="Billboard", note="alignment %s, prefab rotation %s -> faces the camera axis" % (r["alignment"], e["prefabRotation"]))
            else:
                return "skip", f"alignment {r['alignment']} with prefab rotation {e['prefabRotation']} is neither flat nor facing the camera"
    elif r["mode"] == "Billboard" and r.get("alignment") == 4:
        return "skip", "render alignment Velocity not ported"
    quad = r["mode"] == "Mesh" and r.get("mesh") and str(r["mesh"].get("fileID")) == "10210" and r["mesh"].get("guid") == "0000000000000000e000000000000000"
    if quad and r.get("alignment") in (0, 3):   # Unity's built-in Quad mesh (fileID 10210) aligned to the View (0) or Facing (3) is a camera-facing quad
        r = dict(r, mode="Billboard", note="mesh particle: built-in Quad, render alignment %s -> camera-facing quad" % r["alignment"])
    elif r["mode"] not in ("Billboard", "Stretch", "Horizontal", "Vertical"):
        return "skip", f"render mode {r['mode']} (mesh {r.get('mesh')}, alignment {r.get('alignment')}) not ported"
    if not e["materials"] or "UNREAD" in e["materials"][0]:
        return "skip", "no readable material"
    m = e["materials"][0]
    f = fam(m["shader"])
    if not f:
        return "skip", f"shader {m['shader']} not traced for this port"
    texkey = {"hovl": "_MainTex", "piloto": "_MainTex", "vefects": "_MainTexture"}[f]
    t = m["tex"].get(texkey) or (m["tex"].get("_MainTexture") if f == "piloto" else None)
    if not t or t["path"].startswith("UNRESOLVED"):
        return "skip", f"main texture {texkey} unresolved: {t and t['path']}"
    kw, fl, cl = set(m.get("keywords") or []), m["floats"], m["colors"]
    notp = []
    if f == "piloto":
        bad = [k for k in ("_USERAMP", "_FRESNEL", "_USEUVOFFSET", "_USEALPHAOVERRIDE", "_DISTORTIONENABLE", "_USEPIXELATION") if k in kw or fl.get(k) == 1]
        if bad or fl.get("_DistortionEnable") == 1:
            return "skip", f"UberFXSG features not ported: {bad or ['distortion']}"
        if "_DISABLEEROSION" not in kw:
            notp.append("erosion (dissolve by custom-data stream)")
        if "_USESOFTALPHA" in kw:
            notp.append("soft particles (depth fade)")
    if f == "hovl":
        if "_Noise" in m["tex"]:
            notp.append("Noise texture multiply")
        if (cl.get("_DistortionSpeedXYPowerZ") or [0, 0, 0])[2]:
            notp.append("Flow/Mask UV distortion")
        if fl.get("_Usedepth") or fl.get("_UseDepth"):
            notp.append("depth fade")
        if fl.get("_Usecenterglow"):
            return "skip", "HS_Blend_CG 'Use center glow' branch not ported"
    dst = fl.get("_Dst") if f == "vefects" else m["DstBlend"]   # the Vefects shader names its blend factors _Src/_Dst (shader lines 17-18)
    if dst not in (1, 10):
        return "skip", f"destination blend {dst} not additive (1) or alpha (10)"
    if not e["emission"]:
        return "skip", "emission module off - emits nothing"
    file, gain, bnote = bake(t["path"], f, m)
    tint = cl.get("_Color") or cl.get("_TintColor") or [1, 1, 1, 1] if f == "hovl" else [1, 1, 1, 1]
    emis = fl.get("_Emission", 1) if f == "hovl" else (fl.get("_Emissive", 1) * gain if f == "vefects" else gain)
    opac = fl.get("_Opacity", 1) if f == "hovl" else 1
    bursts = [[b["time"], num(b["count"])] for b in e["emission"]["bursts"]]
    sh = e["sheet"]
    L = {"emitter": e["emitter"], "tex": file, "texSrc": t["path"], "material": m["path"], "shader": f,
         "blend": {1: "add", 10: "alpha"}[dst], "nearest": filter_mode(t["path"]) == 0,
         "mode": r["mode"], "lengthScale": r["lengthScale"], "velocityScale": r["velocityScale"],
         "duration": e["duration"], "looping": bool(e["looping"]), "local": e["simulationSpace"] == "Local",
         "delay": num(e["startDelay"]) or [0, 0],
         "life": num(e["startLifetime"]), "speed": num(e["startSpeed"]), "size": num(e["startSize"]),
         "sizeY": num(e["startSizeY"]) if e.get("size3D") else None, "rot": num(e["startRotation"]), "gravity": num(e["gravity"]) or [0, 0],
         "color": e["startColor"], "tint": [x * (emis if i < 3 else opac) for i, x in enumerate(tint)],
         "rate": num(e["emission"]["rate"]) or [0, 0], "bursts": bursts, "max": e["maxParticles"],
         "shape": e["shape"], "colorOverLife": e["colorOverLifetime"], "sizeOverLife": curve01(e["sizeOverLifetime"]),
         "sheet": {"x": sh["tilesX"], "y": sh["tilesY"], "frame": curve01(sh["frameOverTime"]), "start": num(sh["startFrame"]), "cycles": sh["cycles"]} if sh else None,
         "notPorted": notp + ([bnote] if bnote else []) + ([r["note"]] if r.get("note") else [])}
    sh0 = e.get("shape")
    if sh0 and sh0.get("type") in (10, 17):   # circle / donut: they lie in the shape's local XY plane; READ which way that plane faces
        import math
        def qe(ax, deg):
            h = math.radians(deg) / 2; return (math.sin(h) * (ax == 0), math.sin(h) * (ax == 1), math.sin(h) * (ax == 2), math.cos(h))
        def qm(a, b):
            ax, ay, az, aw = a; bx, by, bz, bw = b
            return (aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz)
        rx, ry, rz = sh0.get("rotation") or [0, 0, 0]
        q = qm(tuple(e["prefabRotation"]), qm(qe(1, ry), qm(qe(0, rx), qe(2, rz))))   # Unity Euler order: Z, then X, then Y
        x, y, z, w = q; vx, vy, vz = 0.0, 0.0, 1.0
        tx, ty, tz = 2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)
        n = (vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx))
        if abs(n[1]) > .9:
            L["shapePlane"] = "ground"
        elif abs(n[2]) <= .9:
            L["notPorted"].append(f"circle/donut plane tilted (normal {[round(c, 2) for c in n]}): drawn in the view plane")
    v = e.get("velocityOverLifetime")
    if v:   # Velocity over Lifetime: a constant per-axis velocity is drawn (added to the start velocity); curves, orbital and radial are listed
        c = [(v[k] or {}).get("const") for k in "xyz"]
        sm = (v.get("speedModifier") or {}).get("const", 1)
        if all(x is not None for x in c) and not v.get("orbital") and not v.get("radial") and sm is not None:
            if any(c):
                vx, vy, vz = (x * sm for x in c)
                if v["space"] == "Local":   # local to the emitter: turn it by the emitter's READ rotation in the prefab (same rotation the decals use)
                    x, y, z, w = e["prefabRotation"]
                    tx, ty, tz = 2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)
                    vx, vy, vz = vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)
                L["vel"] = [round(vx, 5), round(vy, 5), round(vz, 5)]
        else:
            L["notPorted"].append("velocity over lifetime (curve, orbital or radial)")
    if "UNREAD" in json.dumps(L):
        return "skip", "a field this port reads is UNREAD: " + re.search(r'"UNREAD": "[^"]*"', json.dumps(L)).group(0)
    for k in ("life", "speed", "size"):
        if L[k] is None:
            return "skip", f"start {k} unread"
    return "ok", L


def effect(eid, rel):
    pf = X.prefab(rel)
    layers, skipped = [], []
    for e in pf["emitters"]:
        st, v = layer(e, rel)
        if st == "ok" and len(layers) < MAX_LAYERS:
            layers.append(v)
        elif st == "ok":
            skipped.append({"emitter": e["emitter"], "why": f"over the {MAX_LAYERS}-layer budget per effect (overdraw)"})
        else:
            skipped.append({"emitter": e["emitter"], "why": v})
    if not layers:
        raise ValueError(f"{eid}: no drawable layer in {rel}: {skipped}")
    return {"src": rel, "layers": layers, "skipped": skipped}


def beam(eid, name):
    rel = f"{H}/3D Lasers Pack/Prefabs/{name}.prefab"
    pf = X.prefab(rel)
    ln = [l for l in pf["lines"] if l["kind"] == "LineRenderer"]
    if len(ln) != 1:
        raise SystemExit(f"{eid}: expected one LineRenderer in {rel}, found {len(ln)}")
    l = ln[0]
    m = l["materials"][0]
    if fam(m["shader"]) != "hovl":
        raise SystemExit(f"{eid}: beam shader {m['shader']} not traced")
    file, _, _ = bake(m["tex"]["_MainTex"]["path"], "hovl", m)
    noise = bake(m["tex"]["_Noise"]["path"], "hovl", m)[0] if "_Noise" in m["tex"] else None
    sp = m["colors"].get("_SpeedMainTexUVNoiseZW") or m["colors"].get("_SpeedMainTexUVNoiseUV")
    sc = pf["scripts"][0] if pf["scripts"] else {}
    return {"src": rel, "object": l["object"], "material": m["path"], "tex": file, "texSrc": m["tex"]["_MainTex"]["path"], "noise": noise,
            "blend": {1: "add", 10: "alpha"}[m["DstBlend"]], "width": l["widthMultiplier"], "widthCurve": l["widthCurve"], "color": l["colorGradient"],
            "tint": [x * (m["floats"].get("_Emission", 1) if i < 3 else m["floats"].get("_Opacity", 1)) for i, x in enumerate(m["colors"].get("_Color", [1, 1, 1, 1]))],
            "speed": sp, "mainTextureLength": sc.get("MainTextureLength"), "noiseTextureLength": sc.get("NoiseTextureLength"),
            "notPorted": ["the laser's start/end particle emitters (separate effects here)"]}


MAP = Path(__file__).parent / "fx_map.json"

if __name__ == "__main__":
    if "--map-only" in sys.argv:   # the hand-written game map changed; the pack data did not
        doc = json.loads((OUT / "fx.json").read_text())
        doc["map"] = json.loads(MAP.read_text())
        (OUT / "fx.json").write_text(json.dumps(doc, indent=1))
        sys.exit(print("map updated"))
    OUT.mkdir(exist_ok=True)
    for p in OUT.glob("*.webp"):
        p.unlink()
    effects = {}
    bad = []
    for eid, rel in SPEC.items():
        try:
            effects[eid] = effect(eid, rel)
        except (ValueError, SystemExit, StopIteration, OSError) as ex:   # collected and refused below: nothing is written while any fails
            bad.append(f"{eid}: {ex}")
            continue
        print(eid, len(effects[eid]["layers"]), "layers", len(effects[eid]["skipped"]), "skipped", flush=True)
    if bad:
        print("FAILED - fx.json NOT written:", *bad, sep="\n")
        sys.exit(1)
    beams = {eid: beam(eid, n) for eid, n in BEAMS.items()}
    doc = {"_about": "UC-SBF11: effects ported from the owner's Unity VFX packs (Hovl Studio, Piloto Studio, Vefects), built by "
                     "polish/tools/fx_build.py. Every layer number is READ from the named prefab/material; 'notPorted' lists what is not drawn; "
                     "'skipped' lists emitters left out and why. 'map' (hand-written, kept across rebuilds) says which game case plays which effect.",
           "effects": effects, "beams": beams, "map": json.loads(MAP.read_text())}
    (OUT / "fx.json").write_text(json.dumps(doc, indent=1))
    tot = sum(p.stat().st_size for p in OUT.iterdir())
    print("textures", len(list(OUT.glob('*.webp'))), "fx folder bytes", tot)
