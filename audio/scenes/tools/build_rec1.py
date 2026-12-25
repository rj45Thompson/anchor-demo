"""Group 1 re-cut from RECORDED sounds only (no synthesised packs): Suds coin/game_over/slurp/cash_no, Tidewall placementRejected/commandRejected/victory/leakSting,
Party menu_sting, Town purchase. Same names, same loudness targets as before.
Money = real metal clinks (chain, glass, metal ring-out) + a tool drawer slam as the till; wins = piano/marimba/xylophone/bell guitar, cymbal; refusals = wood/dirt thud, latch-like metal ticks.
py -3 audio/scenes/tools/build_rec1.py <audio folder>"""
import sys, os, json, subprocess
_src = open(os.path.join(os.path.dirname(__file__), 'build_bank.py'), encoding='utf8').read()
exec(compile(_src[:_src.index("D = 'dontmove'")], 'bank_helpers', 'exec'))
def cut(x, d, r=.04): return fade(x[:int(d * SR)], .0015, r)
def hit(x, w, k=0):
    n = int(w * SR); e = np.convolve(np.abs(x), np.ones(max(1, n // 4)), 'same'); order = np.argsort(-e)[::max(1, n // 2)]; s = max(0, int(order[min(k, len(order) - 1)]) - n // 8); return x[s:s + n]
ST = lambda n: 2 ** (n / 12)
CH = ld('METAL CHAIN Old Barn'); RO = ld('Metal_Ringout_MKH8060_14'); DR = ld('Metal Tool Drawer Punch'); GL = ld('Pint Glass,Break,Debris'); CY = ld('China Bowl Bowed')
PG = ld('Piano_MetalMallet_Gliss_Mid_Asc'); PD = ld('Piano_MetalMallet_Gliss_VeryHigh_Desc'); PM = ld('Piano_MalletStrike_Metal_Damped_G_Full')
MA = ld('Marimba Gliss Up Down Flourish Slow 04'); XY = ld('Xylophone Gliss Up Down Flourish Slow 01'); BG = ld('Bell Guitar Gliss Up 01'); DB = ld('Double Bass, Bowed, Slide Down')
BF = lambda s: ld(s, .4, auto=True)
def clink(k, f): return fade(hp(spd(hit(CH, .25, k), f), 1200), .0008, .12)
def ring(f, d=.5, k=0): return fade(hp(spd(hit(RO, d, k), f), 900), .001, .25)
def coin(k, f): return mix((clink(k, f * 1.5), 0, 1), (ring(f * 2.2, 1.0, k), .02, .6), (fade(hp(spd(hit(GL, .12, k), 1.4), 3000), .0005, .05), .03, .25))
T = 'sudsprops'
for k, f in enumerate((1.0, 1.12, 1.26)): take(T, "coin", k, fade(coin(k, f)[:int(.45 * SR)], .006, .15), -26)
for k in range(3):
    base = [spd(DB[:int(1.6 * SR)], 1.0 - .06 * k), spd(CY[:int(1.6 * SR)], .6 + .1 * k), spd(PD[:int(1.6 * SR)], .5 + .1 * k)][k]
    take(T, 'game_over', k, cut(mix((base, 0, 1), (lp(ld('Boom 005', 1.2, auto=True), 500), .1, .6)), 1.8, .2), -23)
for k in range(2):
    g = spd(ld('hydrophone,submerged', 1.0, start=.8 * k), 1.3 + .2 * k)
    take(T, 'slurp', k, cut(mix((g, 0, 1), (lp(BF('bodyfall_Wood_Rustic'), 500), .5, .5), (fade(hp(spd(hit(GL, .15, k), .8), 800), .001, .08), .55, .3)), 1.0, .08), -27)
take(T, 'cash_no', 0, cut(mix((lp(BF('bodyfall_Wood_Rustic'), 600), 0, 1), (lp(spd(hit(DR, .3, 0), .8), 900), 0, .6)), .4), -27)
take(T, 'cash_no', 1, cut(mix((lp(BF('bodyfall_Dirt_M4'), 700), 0, 1), (spd(hp(hit(CH, .15, 2), 600), .6), .02, .6)), .3), -27)
OUT = os.path.join(ROOT, 'tidewall')
def put(name, x, t):
    sv('tidewall', name, x, t); w = os.path.join(OUT, name + '.mp3'); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-c:a', 'libvorbis', '-q:a', '3', os.path.join(OUT, name + '.ogg')], check=True)
put('placementRejected', cut(mix((lp(BF('bodyfall_Wood_Rustic'), 500), 0, 1), (lp(spd(hit(DR, .3, 1), .7), 1100), 0, .5)), .3), -28)
put('commandRejected', cut(mix((spd(hp(hit(CH, .15, 3), 500), .6), 0, 1), (lp(BF('bodyfall_Dirt_M4'), 600), 0, .5)), .18, .03), -29)
put('victory', cut(mix((PG[:int(1.6 * SR)], 0, 1), (MA[:int(1.5 * SR)], .1, .5), (fade(spd(CY[:int(1.4 * SR)], 1.0), .3, .6), .15, .35)), 1.8, .15), -24)
put('leakSting', cut(mix((ld('Impact,Sound Design,Hit,Chime,Resonant Hit', 1.0, auto=True), 0, 1), (spd(PM[:int(.8 * SR)], 1.5), .1, .6)), 1.1, .15), -26)
P = 'party'
combos = [(PG, MA, 1.0), (PM, XY, 1.12), (spd(PG, 1.2), BG, 1.0)]
for k, (a, b, f) in enumerate(combos): take(P, 'menu_sting', k, fade(mix((a[:int(1.6 * SR)], 0, 1), (b[:int(1.5 * SR)], .1, .55), (ring(1.6 * f, .6, k), .25, .4)), .003, .12)[:int(1.8 * SR)], -22)
TW = 'town'
for k, a in enumerate(('Metal Tool Drawer Punch', 'UI_Mechanical_Confirm_04_FX', 'Metal_Ringout_MKH8060_14')):
    till = lp(spd(hit(DR, .3, k), 1.0 + .1 * k), 3500)
    take(TW, 'purchase', k, cut(mix((till, 0, 1), (clink(k, 1.3), .12, .7), (ring(2.4, .5, k), .16, .5)), .7), -26)
for fn in ('sudsprops', 'tidewall', 'party', 'town'):
    open(os.path.join(ROOT, fn, 'CREDITS.rec1.md'), 'w').write('re-cut from recordings only: ' + '; '.join(sorted(USED)) + '\n')
print('ok', sorted(USED))
