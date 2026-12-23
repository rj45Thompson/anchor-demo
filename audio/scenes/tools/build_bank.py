"""Scene sounds from the professional bank (Sonniss #GameAudioGDC 2019, unpacked at D:/_sonniss/raw, NOT in the repo): cut, pitched, layered, loudness-matched.
py -3 audio/scenes/tools/build_bank.py <audio folder>   -> overwrites <audio>/dontmove, sudsslow, smashed (same names as the synthesised first set; sfx.json stays).
Only the finished cuts are committed. Synthesis: none (list in CREDITS.md)."""
import os, sys, json, subprocess, numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
from fractions import Fraction
SR = 32000; ROOT = sys.argv[1]; RAW = 'D:/_sonniss/raw'; FF = __import__('imageio_ffmpeg').get_ffmpeg_exe(); USED = {}
FILES = [os.path.join(r, f) for r, _, fs in os.walk(RAW) for f in fs if f.lower().endswith(('.wav', '.flac'))]
def find(sub):
    m = [f for f in FILES if sub.lower() in f.lower()]
    if not m: raise SystemExit('missing source: ' + sub)
    return m[0]
def lp(x, f): return signal.sosfilt(signal.butter(2, f, 'low', fs=SR, output='sos'), x)
def hp(x, f): return signal.sosfilt(signal.butter(2, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b): return signal.sosfilt(signal.butter(2, [a, b], 'band', fs=SR, output='sos'), x)
def ld(sub, dur=None, start=0.0, auto=False, tag=None):
    p = find(sub); info = sf.info(p); x, sr = sf.read(p, always_2d=True); x = x.mean(1)
    if sr != SR: g = Fraction(SR, sr).limit_denominator(1000); x = signal.resample_poly(x, g.numerator, g.denominator)
    USED[os.path.basename(os.path.dirname(p)) + ' / ' + os.path.basename(p)] = 1
    if dur:
        n = int(dur * SR)
        if auto and len(x) > n:                         # the loudest window of that length
            step = n // 8 or 1; best = max(range(0, len(x) - n, step), key=lambda i: np.sqrt((x[i:i + n] ** 2).mean())); x = x[best:best + n]
        else: x = x[int(start * SR):int(start * SR) + n]
    return x
def spd(x, f):                                           # speed up (>1) or slow down (<1): pitch follows
    g = Fraction(f).limit_denominator(100); return signal.resample_poly(x, g.denominator, g.numerator)
def fade(x, a=.004, r=.03):
    x = x.copy(); na, nr = min(len(x) // 2, int(a * SR)), min(len(x) // 2, int(r * SR))
    if na: x[:na] *= np.linspace(0, 1, na)
    if nr: x[-nr:] *= np.linspace(1, 0, nr)
    return x
def pk(x): return x / max(1e-9, abs(x).max())
def mix(*parts):                                         # (signal, offset s, gain) or signal
    ps = [(p if isinstance(p, tuple) else (p, 0, 1)) for p in parts]; n = max(int(o * SR) + len(x) for x, o, g in ps); y = np.zeros(n)
    for x, o, g in ps: y[int(o * SR):int(o * SR) + len(x)] += x * g
    return y
def echo(x, d=.12, g=.3, n=3):
    y = np.pad(x, (0, int(d * SR) * n))
    for i in range(1, n + 1): y[int(i * d * SR):int(i * d * SR) + len(x)] += g ** i * x
    return y
def lufs(x): return pyloudnorm.Meter(SR).integrated_loudness(np.pad(x, (0, max(0, int(.5 * SR) - len(x)))).astype(np.float32))
def sv(folder, name, x, t=-22, loop=False):
    d = os.path.join(ROOT, folder); x = x - x.mean(); l = lufs(x); x = x * 10 ** ((t - l) / 20); p = abs(x).max(); x = x * (.89 / p) if p > .89 else x
    if not loop: x = fade(x)
    w = os.path.join(d, name + '.wav'); sf.write(w, x, SR); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-ac', '1', '-b:a', '64k', os.path.join(d, name + '.mp3')], check=True); os.remove(w)
def levels(folder):                                      # keep the loudness each event had in the synthesised set (from sfx.json takes' names): -22 default
    return {}
T = lambda f, d: np.arange(int(d * SR)) / SR
def take(folder, name, k, x, t=-22, loop=False): sv(folder, '%s-%d' % (name, k + 1), x, t, loop)
D = 'dontmove'
# door slam: wood thud + trailer boom + a little steel
for k in range(3):
    boom = ld('Boom 005' if k != 1 else 'Boom 036', .9, auto=True)
    take(D, 'door_slam', k, echo(mix((ld('WoodenFence_Thud_Multi_1', .6, auto=True), 0, 1), (spd(boom, .8 + .1 * k), 0, .9), (ld('metal_hit_004', .3, auto=True), 0, .25)), .13, .3, 3), -22)
# hand gripping stone: a soft hand-on-stone slap and rock grit
for k in range(2):
    slap = ld('bodyfall_Concrete_Generic' if k == 0 else 'bodyfall_Dirt_M4', .25, auto=True); slap = lp(slap, 2200)
    take(D, 'grip_stone', k, mix((slap, 0, .8), (hp(ld('Rocks Falling from the Sky', .6, start=1.2 + 1.5 * k), 1200), .04, .55)), -23)
# dust and creak above: old chain/wood creak slowed, wood crack, a dry spray as dust
for k in range(2):
    creak = lp(spd(ld('METAL CHAIN Old Barn', 1.2, start=.6 * k, auto=True), .72), 2600); wood = lp(spd(ld('wood_breaking_cracking', 1.2, start=.8 * k), .6), 1800)
    take(D, 'dust_creak', k, mix((creak, 0, .9), (wood, .1, .6), (hp(ld('Aerosol Spray Short', .9, auto=True), 4500), .2, .35)), -26)
# landing thud: three real body falls (concrete, dirt, wood)
for k, s in enumerate(['bodyfall_Concrete_Generic', 'bodyfall_Dirt_M4', 'bodyfall_Wood_Rustic']):
    take(D, 'land_thud', k, lp(ld(s, .7, auto=True), 1200), -22)
# breath behind you: breathy fabric whoosh slowed + zombie hiss shaped like a breath
for k in range(2):
    br = lp(spd(ld('Fabric,Glove,Airy,Breathy' if k == 0 else 'Fabric,Strap,Zip', 1.0, auto=True), .55 + .1 * k), 2400); hiss = bp(ld('Zombie Subject B Hiss', 1.8, auto=True), 350, 2600)
    hiss = hiss * np.sin(np.pi * T(0, len(hiss) / SR) / (len(hiss) / SR)) ** 2
    take(D, 'breath_behind', k, mix((br, 0, .8), (hiss, 0, .55)), -30)
# lights cut: electric arc buzz cut off hard, then a dull breaker clunk
take(D, 'lights_cut', 0, mix((fade(ld('Electric,Arc,Buzz,Resonant,Fizzle', .42, start=.3), .003, .012), 0, .8), (ld('Electro_Magnetic_One_Shots_61', .2, auto=True), .02, .3), (lp(ld('Explosive Hit 10 Filtered', .45, auto=True), 320), .43, 1.0)), -23)
# clang: three real metal hits
for k, (s, d) in enumerate([('Metal_Ringout_MKH8060_14', 1.7), ("The Captain's Shield Metal Hit 5", 1.4), ('impact_metal_01', 1.5)]): take(D, 'clang', k, ld(s, d, auto=True), -24)
# spark: slices of an electric arc fizzle and a crackle, bright
for k in range(3):
    take(D, 'spark', k, mix((hp(ld('Electric,Arc,Buzz,Resonant,Fizzle', .35, start=.9 + 1.1 * k), 3000), 0, 1.0), (hp(ld('Glitch_Factory_01_Boom_Crackle_04', .3, start=.3 * k), 4000), .03, .5)), -27)
# neck cut: sword slice + deep wound / flesh rip
take(D, 'neck_cut', 0, mix((ld('Melee_Sword_Attack_04', .45, auto=True), 0, 1), (ld('Melee_Deep_Wound_05', .5, auto=True), .1, .8)), -22)
take(D, 'neck_cut', 1, mix((ld('Attack_Gore_Flesh_Rip_01', .5, auto=True), 0, .9), (ld('Melee_Deep_Wound_05', .5, auto=True), .12, .8)), -22)
# the blind one listening: the room falls away (hush closes down to a low rumble), a faint heart at the end
tx = ld('Abstract FX 01', 3.6, start=0) ; tx = np.pad(tx, (0, max(0, int(3.6 * SR) - len(tx)))); tx2 = ld('Bluezone_BC0250_transition_05', 3.6); tx2 = np.pad(tx2, (0, max(0, int(3.6 * SR) - len(tx2))))
n = int(3.6 * SR); r = np.linspace(0, 1, n); src = pk(tx) + .5 * pk(tx2)
bl = lp(src, 3200) * np.clip(1 - r * 2.2, 0, 1) + lp(src, 700) * np.clip(1 - abs(r - .45) * 3, 0, 1) * .8 + lp(src, 160) * np.clip(r * 1.6 - .2, 0, 1) * 1.2
take(D, 'blind_listen', 0, mix((bl * (1 - .6 * r), 0, 1), (lp(ld('Heart_Beat_02', 1.4, auto=True), 400), 2.2, .5)), -28)
# swing: three big bank whooshes, a low thump under
for k, s in enumerate(['Power Whoosh Large 05', 'Whoosh Vacuum Movement Medium', 'Whoosh,Sound Design,Airy,Full,Forceful,Soft']):
    w = ld(s, .8, auto=True); w = spd(w, .8) if k == 2 else w
    take(D, 'blind_swing', k, mix((w, 0, 1), (lp(ld('Explosive Hit 10 Filtered', .4, auto=True), 220), .3, .45)), -23)
S = 'sudsslow'
# slow-motion in: reversed transition pitched down with the high end closing, and a sub hit
for k, s in enumerate(['Fx_Reverse_Transition-03', 'Transition Alien Sonar 03']):
    x = spd(ld(s, 1.2, auto=True), .7); r = np.linspace(0, 1, len(x)); x = lp(x, 6000) * (1 - r) ** .7 + lp(x, 500) * r ** .7
    take(S, 'slowmo_in', k, mix((x, 0, 1), (lp(ld('Explosive Hit 10 Filtered', .5, auto=True), 200), .05, .9)), -22)
# heartbeat: the bank heartbeat, cut to a loop
hb = ld('Heart_Beat_02', None); hb = hb[:int(1.9 * SR)] if len(hb) > 1.9 * SR else hb
xf = int(.06 * SR); hb = np.concatenate([hb[:-xf], hb[-xf:] * np.linspace(1, 0, xf) + hb[:xf] * np.linspace(0, 1, xf)])[xf // 2:]
take(S, 'heartbeat', 0, hb, -24, loop=True)
# stretched hits: real melee hits slowed to a third of the speed, low-passed, with a low body
for k, s in enumerate(['BASEBALL BAT Aluminum Hit Head', 'HEADBUTT Crack', 'FLOG Leather Hit Smack']):
    x = lp(spd(ld(s, .4, auto=True), .42), 1600); take(S, 'stretch_hit', k, mix((x, 0, 1), (lp(ld('Explosive Hit 10 Filtered', .6, auto=True), 160), 0, .5)), -23)
# water sheet
for k in range(2):
    w = ld('hydrophone,submerged', 2.4, start=.5 * k); w2 = spd(ld('Whoosh,Sound Design,Watery,Strong,Fast,Abrupt', 1.4, auto=True), .7)
    e = np.sin(np.pi * T(0, 2.4) / 2.4) ** 1.2; take(S, 'water_sheet', k, mix((hp(w, 250) * e[:len(w)] if len(w) == len(e) else hp(w, 250), 0, .8), (w2, .2 + .3 * k, .9)), -22)
# snap back: whoosh into hit, with a crack
for k, s in enumerate(['Bluezone_BC0248_098_whoosh_hit', 'Whoosh to Hit,Glitch']):
    take(S, 'snap_back', k, mix((ld(s, .8, auto=True), 0, 1), (hp(ld('Smash B', .25, auto=True), 1500), .45, .35)), -22)
M = 'smashed'
# door lamp warning: lock-on tone four times with a relay clack
for k, s in enumerate(['Analog Synthesized UI - Lock On Engage', 'Select_heavy_complex_hi-tech_tone_01']):
    tone = ld(s, .25, auto=True); cl = ld('Metal Tool Drawer Punch 03', .12, auto=True)
    take(M, 'door_lamp', k, mix(*[(spd(tone, 1.0 if i % 2 == 0 else 1.2), i * .22, .9) for i in range(4)], *[(cl, i * .22, .25) for i in range(4)]), -23)
# charge warning: a beast growl with a crackling approach
for k, s in enumerate(['Alien Beast Deep - Medium 5', 'Alien Beast Small - Short 7']):
    g = ld(s, 1.5, auto=True); g = spd(g, .8) if k else g
    take(M, 'charge_warn', k, mix((g, 0, 1), (ld('Crackling Approach', 1.6, auto=True), 0, .6)), -22)
# wall crash: debris + wood + smash + a boom
for k, (a, b) in enumerate([('Piano_Destroyed_demolished', 'Destruction_Wooden_2'), ('Bluezone_BC0244_debris_011', 'Smash B'), ('Rocks Falling from the Sky', 'Ruin B')]):
    take(M, 'wall_crash', k, echo(mix((ld(a, 1.3, auto=True), 0, 1), (ld(b, 1.0, auto=True), .05, .8), (lp(ld('Boom 005', .9, auto=True), 220), 0, .7)), .15, .2, 2), -23)
# dizzy: marimba / xylophone / bell glisses with a wobble
for k, (a, b) in enumerate([('Marimba Gliss Down Fast 01', 'Xylophone Gliss Up Down Flourish Slow 01'), ('Bell Guitar Gliss Up 01', 'Piano_MetalMallet_Gliss_VeryHigh_Desc_Leg_6')]):
    x = mix((ld(a, 1.4, auto=True), 0, 1), (ld(b, 1.4, auto=True), .15, .6)); x = x * (1 + .35 * np.sin(2 * np.pi * 7 * T(0, len(x) / SR)))
    take(M, 'dizzy', k, x, -22)
for f in (D, S, M):
    open(os.path.join(ROOT, f, 'CREDITS.md'), 'w').write('# %s sounds\nCut, pitched, layered and loudness-matched from recordings in the Sonniss #GameAudioGDC 2019 bundle (royalty-free licence text ships with that bundle; edited form only, not offered for reuse).\nSynthesis: none.\nSources used in this scene set (pack / file):\n' % f + '\n'.join('- ' + u for u in sorted(USED)) + '\n')
print('ok', len(USED), 'sources')
