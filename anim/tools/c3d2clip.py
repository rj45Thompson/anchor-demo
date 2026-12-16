#!/usr/bin/env python3
"""Turn optical motion capture (.c3d, Vicon Plug-in-Gait 41 markers) into clips for anim/anim.js.

Works as-is on the CMU Graphics Lab database and on ACCAD's Open Motion Project: both use
the same 41 markers. No Blender, no MotionBuilder.

    pip install ezc3d numpy scipy
    python c3d2clip.py <folder with the .c3d files> <recipes.json> <out folder>

A clip stores, per frame, the hip position (in leg lengths) and for each of 20 bones the
WORLD rotation away from a canonical T-pose (Y up, facing +Z, character's left is +X,
palms down). anim.js applies those to any humanoid rig at load time, so there is no
per-character retargeting step.
"""
import base64, json, os, sys
import ezc3d, numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation as Rot, Slerp

BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
         'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
         'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
         'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']
BI = {b: i for i, b in enumerate(BONES)}
MARKERS = ['LFHD', 'RFHD', 'LBHD', 'RBHD', 'C7', 'T10', 'CLAV', 'STRN', 'RBAC',
           'LSHO', 'LUPA', 'LELB', 'LFRM', 'LWRA', 'LWRB', 'LFIN',
           'RSHO', 'RUPA', 'RELB', 'RFRM', 'RWRA', 'RWRB', 'RFIN',
           'LFWT', 'RFWT', 'LBWT', 'RBWT', 'LTHI', 'LKNE', 'LSHN', 'LANK', 'LHEE', 'LTOE', 'LMT5',
           'RTHI', 'RKNE', 'RSHN', 'RANK', 'RHEE', 'RTOE', 'RMT5']


def unit(v):
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.maximum(n, 1e-9)


def perp(v, axis):
    """Part of v at right angles to axis (axis is unit)."""
    return v - axis * np.sum(v * axis, axis=-1, keepdims=True)


def basis(p, s):
    p = unit(p)
    s = unit(perp(s, p))
    return np.stack([p, s, np.cross(p, s)], axis=-1)


def rot_from(p, s, p0, s0):
    """Rotation that carries the T-pose pair (p0, s0) onto the measured pair (p, s)."""
    return basis(p, s) @ basis(np.asarray(p0, float), np.asarray(s0, float)).T


def read_markers(path, rate_out):
    c = ezc3d.c3d(path)
    par = c['parameters']['POINT']
    labels = [l.split(':')[-1].strip().upper() for l in par['LABELS']['value']]
    rate = float(par['RATE']['value'][0])
    unit_scale = {'mm': 0.001, 'cm': 0.01, 'm': 1.0}[par['UNITS']['value'][0].strip().lower()]
    pts = c['data']['points'][:3].transpose(2, 1, 0) * unit_scale   # frames, markers, xyz
    n = pts.shape[0]
    M = {}
    for name in MARKERS:
        if name not in labels:
            raise SystemExit(f'{path}: marker {name} is missing')
        a = pts[:, labels.index(name), :].copy()
        bad = ~np.isfinite(a).all(1) | (np.abs(a).sum(1) < 1e-6)
        good = np.where(~bad)[0]
        if len(good) < 2:
            a[:] = np.nan
        else:
            for k in range(3):
                a[:, k] = np.interp(np.arange(n), good, a[good, k])
        M[name] = np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)           # Z-up -> Y-up
    # a marker that was never seen is rebuilt from a neighbour
    fallback = {'RBAC': 'C7', 'LTHI': 'LKNE', 'RTHI': 'RKNE', 'LSHN': 'LANK', 'RSHN': 'RANK',
                'LUPA': 'LSHO', 'RUPA': 'RSHO', 'LFRM': 'LELB', 'RFRM': 'RELB',
                'LMT5': 'LTOE', 'RMT5': 'RTOE', 'LFIN': 'LWRA', 'RFIN': 'RWRA'}
    for k, v in M.items():
        if np.isnan(v).any():
            if k not in fallback:
                raise SystemExit(f'{path}: marker {k} was never tracked')
            M[k] = M[fallback[k]] + np.array([0, 0.02, 0])
    for k in M:                                  # light smoothing: keeps the snap of a jab
        M[k] = gaussian_filter1d(M[k], 0.0075 * rate, axis=0, mode='nearest')
    t_in = np.arange(n) / rate
    t_out = np.arange(0, t_in[-1], 1 / rate_out)
    for k in M:
        M[k] = np.stack([np.interp(t_out, t_in, M[k][:, i]) for i in range(3)], 1)
    return M


def hinge(upper, lower, fallback_axis):
    """Flexion axis of a two-bone limb. Falls back to a marker-based axis as the limb straightens,
    after measuring the constant angle between the two while the limb is bent."""
    u, l = unit(upper), unit(lower)
    h = np.cross(u, l)
    bend = np.linalg.norm(h, axis=-1)
    h = unit(h)
    f = unit(perp(fallback_axis, u))
    bent = bend > np.sin(np.radians(35))
    if bent.sum() > 5:
        hp = unit(perp(h, u))
        ang = np.arctan2(np.sum(np.cross(f, hp) * u, -1), np.sum(f * hp, -1))[bent]
        a = np.arctan2(np.sin(ang).mean(), np.cos(ang).mean())
        f = f * np.cos(a) + np.cross(u, f) * np.sin(a)
    w = np.clip((bend - np.sin(np.radians(12))) / (np.sin(np.radians(38)) - np.sin(np.radians(12))), 0, 1)
    w = (w * w * (3 - 2 * w))[:, None]
    hp = unit(perp(h, u))
    hp = np.where(np.sum(hp * f, -1, keepdims=True) < -0.2, f, hp)    # hyper-extension
    return unit(f * (1 - w) + hp * w)


def solve(M):
    """Markers -> (world rotations per bone [F,20,3,3], hip centre [F,3], joints dict)."""
    X, Y, Z = np.eye(3)
    asis = (M['LFWT'] + M['RFWT']) / 2
    psis = (M['LBWT'] + M['RBWT']) / 2
    left = unit(M['LFWT'] - M['RFWT'])
    fwd = unit(perp(asis - psis, left))
    up = np.cross(fwd, left)
    tilt = np.radians(-10)                                   # ASIS sits lower than PSIS
    up, fwd = up * np.cos(tilt) + fwd * np.sin(tilt), fwd * np.cos(tilt) - up * np.sin(tilt)
    W = np.median(np.linalg.norm(M['LFWT'] - M['RFWT'], axis=1))
    hj = {s: asis + left * (sg * 0.36 * W) - up * (0.30 * W) - fwd * (0.19 * W) for s, sg in (('L', 1), ('R', -1))}
    hip_c = (hj['L'] + hj['R']) / 2
    R = np.zeros((len(asis), len(BONES), 3, 3))
    R[:, BI['Hips']] = rot_from(up, left, Y, X)

    cup = unit((M['C7'] + M['CLAV']) / 2 - (M['T10'] + M['STRN']) / 2)
    cf = unit(perp((M['CLAV'] + M['STRN']) / 2 - (M['C7'] + M['T10']) / 2, cup))
    cl = np.cross(cup, cf)
    p = np.radians(-8)
    cup, cf = cup * np.cos(p) + cf * np.sin(p), cf * np.cos(p) - cup * np.sin(p)
    R[:, BI['Spine2']] = rot_from(cup, cl, Y, X)

    hf = unit((M['LFHD'] + M['RFHD']) / 2 - (M['LBHD'] + M['RBHD']) / 2)
    hl = unit(perp((M['LFHD'] + M['LBHD']) / 2 - (M['RFHD'] + M['RBHD']) / 2, hf))
    hu = np.cross(hf, hl)
    p = np.radians(HEAD_PITCH)
    hu, hf = hu * np.cos(p) + hf * np.sin(p), hf * np.cos(p) - hu * np.sin(p)
    R[:, BI['Head']] = rot_from(hu, hl, Y, X)

    def mix(a, b, t):
        ra, rb = Rot.from_matrix(a), Rot.from_matrix(b)
        d = (ra.inv() * rb).as_rotvec()
        return (ra * Rot.from_rotvec(d * t)).as_matrix()
    R[:, BI['Spine']] = mix(R[:, 0], R[:, BI['Spine2']], 1 / 3)
    R[:, BI['Spine1']] = mix(R[:, 0], R[:, BI['Spine2']], 2 / 3)
    R[:, BI['Neck']] = mix(R[:, BI['Spine2']], R[:, BI['Head']], 0.5)

    J = {'hip': hip_c, 'neck': (M['C7'] + M['CLAV']) / 2,
         'head': (M['LFHD'] + M['RFHD'] + M['LBHD'] + M['RBHD']) / 4}
    chest = R[:, BI['Spine2']]
    for s, side, sg in (('L', 'Left', 1), ('R', 'Right', -1)):
        sho = M[s + 'SHO'] - cup * 0.045
        out = unit(M[s + 'ELB'] - sho)
        lat_u = unit(perp(M[s + 'UPA'] - sho, out))
        axis_u = hinge(M[s + 'ELB'] - sho, (M[s + 'WRA'] + M[s + 'WRB']) / 2 - M[s + 'ELB'], lat_u)
        wri = (M[s + 'WRA'] + M[s + 'WRB']) / 2
        # ELB is on the outer side of the joint
        outer = unit(np.cross(axis_u, out)) if False else axis_u * (1 if s == 'R' else -1)
        elb = M[s + 'ELB'] - outer * 0.030
        axis_u = hinge(elb - sho, wri - elb, axis_u)
        t0 = np.array([sg, 0, 0.0])
        R[:, BI[side + 'Arm']] = rot_from(elb - sho, axis_u, t0, [0, -sg, 0])
        R[:, BI[side + 'ForeArm']] = rot_from(wri - elb, M[s + 'WRA'] - M[s + 'WRB'], t0, Z)
        R[:, BI[side + 'Hand']] = rot_from(M[s + 'FIN'] - wri, M[s + 'WRA'] - M[s + 'WRB'], t0, Z)
        # clavicle: swing from its average direction in the chest's own frame
        d_loc = np.einsum('fji,fj->fi', chest, unit(sho - J['neck']))
        rest = unit(np.median(d_loc, 0) * np.array([1, 0, 1]) + np.array([0, -0.22, 0]))
        sw = np.zeros_like(chest)
        for f in range(len(sw)):
            ax = np.cross(rest, d_loc[f]); n = np.linalg.norm(ax)
            ang = np.arctan2(n, rest @ d_loc[f])
            sw[f] = Rot.from_rotvec(ax / max(n, 1e-9) * ang * 0.6).as_matrix()
        R[:, BI[side + 'Shoulder']] = chest @ sw
        J[s + 'sho'], J[s + 'elb'], J[s + 'wri'], J[s + 'fin'] = sho, elb, wri, M[s + 'FIN']

        h = hj[s]
        lat = unit(perp(M[s + 'THI'] - h, unit(M[s + 'KNE'] - h)))
        kne = M[s + 'KNE'] - lat * 0.048
        lat_s = unit(perp(M[s + 'SHN'] - kne, unit(M[s + 'ANK'] - kne)))
        ank = M[s + 'ANK'] - lat_s * 0.036
        ax = hinge(kne - h, ank - kne, lat * sg)
        R[:, BI[side + 'UpLeg']] = rot_from(kne - h, ax, -Y, X)
        ax_low = unit(unit(perp(ax, unit(ank - kne))) + unit(perp(lat_s * sg, unit(ank - kne))))
        R[:, BI[side + 'Leg']] = rot_from(ank - kne, ax_low, -Y, X)
        toe = M[s + 'TOE'] - np.array([0, 0.018, 0])
        R[:, BI[side + 'Foot']] = rot_from(toe - ank, (M[s + 'MT5'] - M[s + 'TOE']) * sg,
                                           unit(np.array([0, -0.42, 0.91])), X)
        J[s + 'hipj'], J[s + 'kne'], J[s + 'ank'], J[s + 'toe'] = h, kne, ank, toe
        J[s + 'heel'] = M[s + 'HEE']
    return R, hip_c, J


HEAD_PITCH = 12.0


def yaw_matrix(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def build(rec, src, rate_default):
    global HEAD_PITCH
    HEAD_PITCH = rec.get('headPitch', 12.0)
    rate = rec.get('fps', rate_default)
    M = read_markers(os.path.join(src, rec['file']), 120)
    R, hip, J = solve(M)
    n = len(hip)
    a = int(rec.get('from', 0) * 120)
    b = int(rec.get('to', (n - 1) / 120) * 120) + 1
    a, b = max(a, 0), min(b, n)
    if rec.get('loop') and 'cycle' in rec:            # find where the movement comes back round
        lo, hi = [int(x * 120) for x in rec['cycle']]
        nb_ = int(rec.get('blend', 0.25) * 120)
        best, bb = 1e9, b
        for e in range(a + lo, min(a + hi, n - nb_ - 2)):
            c = 0.0
            for d in (0, nb_ // 2, nb_):
                x, y = R[a + d], R[e + d]
                rel = np.einsum('bji,bjk->bik', R[a + d, 0][None], x[1:]) - np.einsum('bji,bjk->bik', R[e + d, 0][None], y[1:])
                c += np.abs(rel).sum() + 40 * abs(hip[a + d, 1] - hip[e + d, 1])
            if c < best:
                best, bb = c, e
        b = min(bb + nb_, n)

    feet = np.concatenate([J[k][:, 1] for k in ('Ltoe', 'Rtoe')])
    floor = np.percentile(feet, 3)
    leg = np.median(np.linalg.norm(J['Lkne'] - J['Lhipj'], axis=1) + np.linalg.norm(J['Lank'] - J['Lkne'], axis=1))
    ankle_h = 0.075

    # which way is "forward" for this clip
    face = rec.get('face', 'hips')
    if face == 'hips':
        v = (R[a:b, 0] @ np.array([0, 0, 1.0])).mean(0)
    elif face == 'travel':
        v = hip[b - 1] - hip[a]
    elif face == 'spine':          # crawling: head end of the body leads
        v = (R[a:b, 0] @ np.array([0, 1.0, 0])).mean(0)
    elif face.startswith('gaze:'):          # where the fighter is looking at this second
        k = int(np.clip(float(face.split(':')[1]) * 120, 0, n - 1))
        v = R[k, BI['Head']] @ np.array([0, 0, 1.0])
    elif face.startswith('reach:'):
        k = face.split(':')[1]
        d = J[k][a:b] - J['hip'][a:b]
        d[:, 1] = 0
        v = d[np.argmax(np.linalg.norm(d, axis=1))]
    else:
        v = np.array([np.sin(np.radians(float(face))), 0, np.cos(np.radians(float(face)))])
    yaw = -np.arctan2(v[0], v[2]) + np.radians(rec.get('yaw', 0))
    Ry = yaw_matrix(yaw)
    R = Ry[None, None] @ R[a:b]
    origin = np.array([hip[a, 0], floor, hip[a, 2]])
    P = (hip[a:b] - origin) @ Ry.T
    JJ = {k: (v_[a:b] - origin) @ Ry.T for k, v_ in J.items()}
    frames = b - a
    if rec.get('mirror'):                      # the same take, other-handed
        Mx = np.diag([-1.0, 1, 1])
        swap = [BI[('Right' + x[4:]) if x.startswith('Left') else ('Left' + x[5:]) if x.startswith('Right') else x] for x in BONES]
        R = (Mx[None, None] @ R @ Mx[None, None])[:, swap]
        P = P * [-1, 1, 1]
        other = lambda k: ('R' + k[1:]) if k[0] == 'L' else ('L' + k[1:]) if k[0] == 'R' else k
        JJ = {other(k): v_ * [-1, 1, 1] for k, v_ in JJ.items()}

    meta = {}
    if rec.get('inplace'):
        # take out the steady travel, keep the sway; remember the speed
        t = np.arange(frames) / 120
        for k in (0, 2):
            slope, off = np.polyfit(t, P[:, k], 1)
            P[:, k] -= slope * t + off
            meta['speedX' if k == 0 else 'speed'] = round(float(slope / leg), 3)
    loop = rec.get('loop', False)
    if loop:
        nb = min(int(rec.get('blend', 0.25) * 120), frames // 3)
        keep = frames - nb
        w = np.linspace(0, 1, nb + 2)[1:-1]
        w = w * w * (3 - 2 * w)
        # the last nb frames are folded into the first nb
        for bi in range(len(BONES)):
            qa = Rot.from_matrix(R[keep:, bi]); qb = Rot.from_matrix(R[:nb, bi])
            d = (qa.inv() * qb).as_rotvec() * w[:, None]
            R[:nb, bi] = (qa * Rot.from_rotvec(d)).as_matrix()
        P[:nb] = P[keep:] * (1 - w[:, None]) + P[:nb] * w[:, None]
        R, P = R[:keep], P[:keep]
        frames = keep

    # strike metadata: when it lands, with what, how far it reached
    ev = rec.get('effector')
    if ev:
        key = {'LeftHand': 'Lfin', 'RightHand': 'Rfin', 'LeftFoot': 'Ltoe', 'RightFoot': 'Rtoe'}[ev]
        e = JJ[key]
        fwd_reach = e[:, 2] - JJ['hip'][:, 2]
        speed = np.linalg.norm(np.gradient(e, axis=0), axis=1) * 120
        if 'contact' in rec:
            ci = int(rec['contact'] * 120) - a
        else:
            ci = int(np.argmax(fwd_reach))
        ci = int(np.clip(ci, 0, frames - 1))
        meta.update(effector=ev, contact=round(ci / 120, 3),
                    reach=round(float(fwd_reach[ci] / leg), 3),
                    height=round(float(e[ci, 1] / leg), 3),
                    peakSpeed=round(float(speed.max()), 2))

    step = 120 // rate
    idx = np.arange(0, frames, step)
    Rq = R[idx]
    q = Rot.from_matrix(Rq.reshape(-1, 3, 3)).as_quat().reshape(len(idx), len(BONES), 4)
    for f in range(1, len(idx)):                     # keep neighbours in the same hemisphere
        flip = np.sum(q[f] * q[f - 1], -1) < 0
        q[f][flip] *= -1
    pos = P[idx] / leg
    pos[:, 1] = (P[idx][:, 1] - ankle_h) / leg
    buf = np.concatenate([np.clip(np.round(pos * 4096), -32767, 32767).reshape(len(idx), 3),
                          np.round(q * 32767).reshape(len(idx), -1)], 1).astype('<i2')
    out = dict(fps=rate, frames=int(len(idx)), loop=bool(loop),
               duration=round(len(idx) / rate if loop else (len(idx) - 1) / rate, 4),
               source=rec['credit'], **meta)
    out['data'] = base64.b64encode(buf.tobytes()).decode()
    return out


def main():
    src, recipe_path, outdir = sys.argv[1:4]
    recipes = json.load(open(recipe_path, encoding='utf-8'))
    os.makedirs(outdir, exist_ok=True)
    for pack, clips in recipes['packs'].items():
        res = {'format': 'anim-clips/1', 'bones': BONES, 'clips': {}}
        for name, rec in clips.items():
            c = build(rec, src, recipes.get('fps', 60))
            res['clips'][name] = c
            extra = f"  lands {c['contact']}s {c['effector']} reach {c['reach']}" if 'contact' in c else ''
            print(f"{pack:8s} {name:18s} {c['duration']:6.2f}s{extra}" + (f"  speed {c.get('speed')}" if 'speed' in c else ''))
        path = os.path.join(outdir, pack + '.json')
        with open(path, 'w', newline='\n') as fh:
            json.dump(res, fh, separators=(',', ':'))
        print(f'  -> {path}  {os.path.getsize(path) // 1024} KB')


if __name__ == '__main__':
    main()
