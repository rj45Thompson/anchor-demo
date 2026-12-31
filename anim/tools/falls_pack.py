# Makes anim/clips/falls.json from the Kimodo clips (D:/_kimodo).   python anim/tools/falls_pack.py D:/_kimodo
# A game moves the body itself: the sideways way and the height of the flight are taken out of each fall. What stays is a hips line that sinks evenly from standing
# to lying; the game's own arc on top of it gives a true throw. `land` = the second in the clip at which the body meets the ground.
import sys, os, json, numpy as np
K = sys.argv[1]; sys.path.insert(0, K); from clipio import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'clips', 'falls.json'); C = json.load(open(K+'/out/kimodo.json'))['clips']; FPS = 30
RAD = np.array([.1,.1,.1,.12,.06,.09,.09,.07,.05,.03,.09,.07,.05,.03,.1,.05,.055,.1,.05,.055,.02,.02,.09,.02,.02])   # body thickness round each point, leg lengths (Kimodo make.py)
low = lambda h, W: (points(h, web(W))[:, :, 1]-RAD).min(1)+.055
ease = lambda x: (lambda k: k*k*(3-2*k))(np.clip(x, 0, 1))
smooth = lambda y, a: np.concatenate([y[:a], np.convolve(np.pad(y[a:], 2, mode='edge'), np.array([1, 2, 3, 2, 1])/9, 'valid')])
def yaw(h, W, a):   # turn the whole body about the upright line through the hips
    r = R.from_rotvec(np.stack([0*a, a, 0*a], 1)).as_matrix(); return h, np.einsum('tab,tjbc->tjac', r, W)
out = {}
def put(name, h, W, src, **m):
    c = C[src]; e = encode(h, W, FPS, source='NVIDIA Kimodo-SOMA-RP-v1.2 (NVIDIA Open Model License), made here from words and key poses', prompt=c['prompt'], **m); out[name] = e
def topple(h, W, land):   # the spinning fall stays upright too long: tip the turning body away from the blow as it leaves the ground, so it flies like a corkscrew
    W = W.copy(); P = joints(h, W); u = np.arange(len(h))/FPS/land
    for i in range(len(h)):
        a = np.radians(78)*ease(u[i]/.7); w = 1-ease((u[i]-.75)/.25)
        if w <= 0: break
        d = P[i, 4]-P[i, 0]; d /= np.linalg.norm(d); t = np.array([0, np.cos(a), -np.sin(a)]); v = np.cross(d, t); n = np.linalg.norm(v)
        if n > 1e-5: W[i] = R.from_rotvec(v/n*np.arctan2(n, d @ t)*w*ease(u[i]/.12)).as_matrix() @ W[i]
    return W
def fall(src, land, back):   # back: how far behind the start the hips lie, so that the get-up ends where the game has the feet
    h, W = decode(C[src]); h = h.copy(); W = topple(h, W, land) if src == 'fall_spin' else W; t = np.arange(len(h))/FPS; n = int(np.ceil(land*FPS)); lo = low(h, W); u = np.clip(t/land, 0, 1); T, V, G = .4, 5.2/.84, 26/.84
    y1 = h[n, 1]-max(0, lo[n]); arc = V*u*T-G/2*(u*T)**2; y = h[:, 1].copy(); y[:n] = np.maximum(h[0, 1]+(y1-h[0, 1])*u[:n], (h[:, 1]-lo-np.maximum(0, arc))[:n]); y[n:] -= np.maximum(0, lo[n:]); h[:, 1] = smooth(y, n)
    h[:, 2] = h[0, 2]*(1-ease(u))+back*ease(u); h[:, 0] *= 1-ease(u); put(src, h, W, src, land=land)
fall('fall_hook', .67, -.585); fall('fall_upper', .65, -.585); fall('fall_kick', .6, -.585); fall('fall_front', .57, 0); fall('fall_spin', .7, 0)
h, W = decode(C['getup_back_fast']); h = h-[0, 0, .585]; put('rise_back', h, W, 'getup_back_fast')
h, W = decode(C['getup_front_fast']); put('rise_front', h, W, 'getup_front_fast')
t = np.arange(len(h))/FPS; h2, W2 = yaw(h, W, np.pi*(1-ease((t-.6)/.65))); a = np.pi*(1-ease((t-.6)/.65)); h2 = h2.copy(); h2[:, 0], h2[:, 2] = np.cos(a)*h[:, 0]+np.sin(a)*h[:, 2], -np.sin(a)*h[:, 0]+np.cos(a)*h[:, 2]
put('rise_spin', h2, W2, 'getup_front_fast')   # gets up from the spinning fall: lies the other way round, turns back to the fight while kneeling up
for n, m in (('throw_overhead', {'contact': .93}), ('smash_overhead', {'contact': .65}), ('victory_arms', {}), ('victory_flex', {}), ('taunt_come', {})):
    h, W = decode(C[n]); put(n, h, W, n, **m)
json.dump({'format': 'anim-clips/1', 'about': 'Knock-downs, get-ups and a few big gestures. Made by us with Kimodo-SOMA-RP-v1.2 (NVIDIA Open Model License), start and end poses from ACCAD (CC BY 3.0) and CMU captures. The words were read by a text encoder with Meta Llama 3 material; neither model is in this repository. See anim/CREDITS.md. Made by anim/tools/falls_pack.py', 'bones': B, 'clips': out}, open(OUT, 'w', newline='\n'), separators=(',', ':')); print(len(out), os.path.getsize(OUT)//1024, 'KB')
