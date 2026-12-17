# Every sound in DON'T MOVE, and what it is cut from. Rebuild:  py -3 audio/tools/make_sfx.py severance/tools/sfx_recipe.py severance/sfx
S = 'D:/_sonniss/raw/*/**/'
K = 'D:/_tidewall/art_in/sound/'
SRC = {
    'flog': S + 'MELEE - CK - FLOG Leather Hit Smack 01.wav',
    'headbutt': S + 'MELEE - DESIGNED - HEADBUTT Crack.wav',
    'bat': S + 'MELEE - DESIGNED - BASEBALL BAT Aluminum Hit Head.wav',
    'rope': S + 'MELEE - CK - ROPE WHOOSH Fast Light 01.wav',
    'glove': S + 'Whoosh,Organic,Fabric,Glove,Airy,Breathy,Punchy.wav',
    'heart': S + 'Heart_Beat_02.wav',
    'chop19': S + 'PM_BB_DESIGNED_CINEMATIC_CHOPS_19.wav',
    'chop25': S + 'PM_BB_DESIGNED_CINEMATIC_CHOPS_25.wav',
    'wound': S + 'Melee_Deep_Wound_05.wav',
    'sword': S + 'Melee_Sword_Attack_04.wav',
    'rip': S + 'Attack_Gore_Flesh_Rip_01.wav',
    'juicy': S + 'Smash_Gore_Juicy_Smash_07.wav',
    'bones': S + '*bones_break_snap_crack_13.wav',
    'branch': S + 'Bluezone_BC0254_wood_crushing_branches_001_001.wav',
    'log': S + 'Bluezone_BC0254_wood_falling_log_002_006.wav',
    'beast': S + 'Alien Beast Deep - Medium 5.wav',
    'beastS': S + 'Alien Beast Small - Short 7.wav',
    'robot': S + 'Female Alien Robot - Long 3.wav',
    'groan': S + 'Zombie Groan Pitched Down (6).wav',
    'hiss': S + 'Zombie Subject B Hiss (1).wav',
    'laugh': S + 'VO_001_Female_Laugh_03.wav',
    'pain': S + 'VO_001_Female_Pain_20.wav',
    'scream': S + 'VO_001_Female_Scream_High_03.wav',
    'ashley': S + 'EMOTE Ashley, Woman, Anger Fight Grunt Big 02.wav',
    'david': S + 'EMOTE David, Man, Anger Fight Grunt Special Power 03.wav',
    'joshua': S + 'EMOTE Joshua, Man, Pain Hurt Grunt Big 03.wav',
    'horror': S + 'Whoosh Horror Screams Metallic Rattle By.wav',
    'decim': S + 'Glitch_Factory_01_Decimated_01.wav',
    'boomcr': S + 'Glitch_Factory_01_Boom_Crackle_04.wav',
    'abstract': S + 'Abstract FX 01.wav',
    'fallC': S + 'RL_bodyfall_Concrete_Generic_Feet_Mid_Mono_Med_Impact_02.wav',
    'fallD': S + 'RL_bodyfall_Dirt_M4_Close_Stereo_Hard_Impact_10.wav',
    'fallW': S + 'RL_bodyfall_Wood_Rustic_M2_Distant_Mono_Soft_Impact_07.wav',
    'gurgle': S + 'Unfathomed,hydrophone,*gurgling,gentle.wav',
    'chain': S + 'METAL CHAIN Old Barn, Manipulation, Clinking 04.wav',
    'ring': S + 'Metal_Ringout_MKH8060_14.wav',
    'bass': S + 'INSTRU STRING Double Bass, Bowed, Slide Down, High Pitch 02.wav',
    'cymbal': S + 'EFX SD Cymbal MEINL 22 China Bowl Bowed 04 B.wav',
    'low': S + 'Explosive Hit 10 Filtered, Low End.wav',
    'angry': S + 'Angry E.wav', 'dramatic': S + 'Dramatic E.wav', 'ruin': S + 'Ruin B.wav', 'smash': S + 'Smash B.wav',
    'boom5': S + 'Boom 005.wav', 'boom36': S + 'Boom 036.wav',
    'crisis': S + 'Impact,Sound Design,Whoosh to Hit,Glitch*Unnerving.wav',
    'metalhit': S + 'Impact,Sound Design,Tone to Hit,Metallic*Forceful.wav',
    'chime': S + 'Impact,Sound Design,Hit,Chime,Resonant Hit,Chime Accent,Tinkle,Fast.wav',
    'riser': S + 'Reverse Flutter Riser 01.wav',
    'darkmetal': S + 'Bluezone_BC0250_impact_metal_01.wav',
    'organic': S + 'Bluezone_BC0247_057_organic_texture.wav',
    'buzz': S + 'Accent,Sound Design,Electric,Arc,Buzz,Resonant,Fizzle,Surges,Long.wav',
    'thunder': S + 'Thunder_Very-Close_Rain_08.wav',
    'gravel': 'D:/_hrec_dl/steps/**/S23_SFX_Footsteps_Gravel_Loafers_Loops_Walk_Normal.wav',
    'cave': 'D:/_hrec_dl/arena/**/ATMO EERIE Cave, Water Drips*LOOP.wav',
    'creak1': K + 'rpg-audio/Audio/creak1.ogg', 'creak2': K + 'rpg-audio/Audio/creak2.ogg', 'creak3': K + 'rpg-audio/Audio/creak3.ogg',
    'door1': K + 'rpg-audio/Audio/doorOpen_1.ogg', 'door2': K + 'rpg-audio/Audio/doorOpen_2.ogg',
    'fence': S + 'WoodenFence_Thud_Multi_1.wav',
    'soft0': K + 'impact-sounds/Audio/impactSoft_heavy_000.ogg', 'soft1': K + 'impact-sounds/Audio/impactSoft_heavy_001.ogg',
    'soft2': K + 'impact-sounds/Audio/impactSoft_heavy_002.ogg',
}
FLOG = [0.02, 2.79, 5.49, 8.20, 10.89, 13.54]
BAT = [0.09, 2.36, 4.42, 6.55, 9.24]
ROPE = [(0.10, 0.28), (1.54, 0.28), (3.02, 0.37), (4.60, 0.28), (6.10, 0.27), (7.50, 0.28)]
STEPS = [0.59, 1.11, 1.68, 2.83, 3.37, 5.53, 8.72, 10.31]
BEATS = [0.77, 1.56, 2.34, 3.13, 3.91, 4.70]
EVENTS = {}

def ev(name, takes, **kw):
    EVENTS[name] = dict(takes=takes, **kw)

# ---- the player ----
ev('swing', [[L('rope', a, d, pitch=p)] for (a, d), p in zip(ROPE, [-2, -1, -3, -2, 0, -4])], gain=0.42, pitch=0.07)
ev('step', [[L('gravel', a, 0.30, pitch=-3, lp=4200), L('gurgle', 0.1 + i * 0.31, 0.22, pitch=-2, gain=-13, lp=1600)] for i, a in enumerate(STEPS)],
   gain=0.20, pitch=0.06, verb=0.3, lufs=-22)
ev('heart', [[L('heart', a, 0.66, lp=420, fade=(0.01, 0.12))] for a in BEATS], gain=0.50, pitch=0.02, bus='amb', lufs=-20)

# ---- the blade ----
ev('cut', [
    [L('sword', 0.04, 0.80), L('rip', 0.07, 0.6, gain=-7, delay=0.05)],
    [L('chop19', 0.0, 0.92)],
    [L('chop25', 0.0, 0.88)],
    [L('wound', 0.0, 0.9, fade=(0.002, 0.3)), L('rope', 4.60, 0.2, gain=-12)],
    [L('sword', 0.04, 0.80, pitch=-3), L('juicy', 0.0, 0.55, gain=-6, delay=0.04)],
    [L('chop19', 0.0, 0.92, pitch=2), L('wound', 0.0, 0.7, gain=-9, pitch=-2, delay=0.06)],
    [L('chop25', 0.0, 0.88, pitch=-2.5), L('rip', 0.07, 0.7, gain=-9, pitch=3, delay=0.03)],
    [L('flog', FLOG[0], 0.24, gain=-4), L('rip', 0.07, 0.85, pitch=-2, delay=0.02)],
], gain=0.9, pitch=0.06)
ev('hit', [[L('flog', a, 0.24, pitch=p), L(w, 0.0, 0.5, gain=-8, pitch=q, lp=5000, delay=0.015)]
           for a, p, w, q in zip(FLOG, [-4, -3, -5, -2, -6, -3.5], ['juicy', 'wound', 'rip', 'juicy', 'wound', 'chop25'], [0, -3, 2, -4, 1, -5])]
          + [[L('soft0', pitch=-4), L('juicy', 0.0, 0.5, gain=-7, pitch=2)], [L('soft1', pitch=-5), L('wound', 0.0, 0.5, gain=-7, pitch=3)]],
   gain=0.7, pitch=0.07)
ev('sever', [
    [L('bones', 0.03, 1.05), L('rip', 0.07, 0.88, gain=-4, delay=0.08)],
    [L('headbutt', 0.10, 0.4), L('wound', 0.0, 1.0, gain=-5, delay=0.04)],
    [L('headbutt', 1.72, 0.4, pitch=-2), L('rip', 0.07, 0.88, gain=-3, pitch=-2, delay=0.05)],
    [L('branch', 0.06, 0.62, pitch=-3), L('chop19', 0.0, 0.9, gain=-3, delay=0.03)],
    [L('headbutt', 3.64, 0.4), L('juicy', 0.0, 0.55, gain=-3, pitch=-2, delay=0.05)],
    [L('bones', 0.03, 1.05, pitch=2.5), L('sword', 0.04, 0.8, gain=-6)],
], gain=0.9, pitch=0.05)
ev('head', [[L('bat', a, 0.33, pitch=-7, lp=3500), L(w, 0.0, 0.9, gain=-2, pitch=p, delay=0.03), L('headbutt', h, 0.38, gain=-8)]
            for a, w, p, h in zip(BAT, ['juicy', 'wound', 'chop25', 'rip', 'juicy'], [-3, -2, -4, -3, -6], [0.10, 1.72, 3.64, 5.35, 1.72])],
   gain=1.0, pitch=0.04)
ev('burst', [
    [L('juicy', 0.0, 0.55, pitch=-6), L('low', gain=-6), L('gurgle', 0.03, 1.35, gain=-9, pitch=-4, delay=0.12)],
    [L('wound', 0.0, 1.4, pitch=-6, fade=(0.002, 0.5)), L('boom36', 0.0, 1.5, gain=-10, lp=600), L('juicy', 0.0, 0.55, gain=-4, pitch=-2)],
    [L('rip', 0.07, 0.88, pitch=-7), L('low', gain=-5, pitch=-2), L('gurgle', 1.7, 1.15, gain=-8, pitch=-5, delay=0.15)],
], gain=1.0, pitch=0.04, verb=0.25)
ev('drop', [
    [L('fallC', 0.09, 0.58, pitch=-2), L('juicy', 0.0, 0.5, gain=-10, lp=2500)],
    [L('fallD', 0.05, 0.5, pitch=-3), L('wound', 0.0, 0.4, gain=-12, lp=2200)],
    [L('fallW', 0.0, 0.57, pitch=-2), L('juicy', 0.0, 0.5, gain=-8, pitch=-3, lp=2000)],
    [L('soft0', pitch=-6), L('gurgle', 0.05, 0.5, gain=-14, lp=1500)],
    [L('soft1', pitch=-7), L('rip', 0.07, 0.4, gain=-14, lp=1800)],
    [L('soft2', pitch=-5), L('fallC', 0.09, 0.58, gain=-7, pitch=-5)],
], gain=0.55, pitch=0.08, verb=0.3, max=3)

# ---- when it gets you ----
ev('bite', [
    [L('chop19', 0.0, 0.92, pitch=-3), L('low', gain=-4), L('joshua', 0.03, 0.3, gain=-5, delay=0.12)],
    [L('wound', 0.0, 1.2, pitch=-2, fade=(0.002, 0.4)), L('boom5', 0.0, 1.4, gain=-9, lp=700), L('david', 0.02, 0.8, gain=-7, delay=0.15)],
    [L('rip', 0.07, 0.88, pitch=-3), L('low', gain=-4, pitch=-3), L('joshua', 0.03, 0.5, gain=-4, pitch=-1, delay=0.14)],
    [L('chop25', 0.0, 0.88, pitch=-4), L('bones', 0.03, 0.9, gain=-7, delay=0.05), L('david', 0.02, 1.0, gain=-8, pitch=-2, delay=0.18)],
], gain=1.0, pitch=0.04)

# ---- the four of them ----
def kind(k, idle, jump, lunge, hurt, die):
    ev(k + '.idle', idle, gain=0.55, pitch=0.06, bus='voice', verb=0.35, max=2, lufs=-20)
    ev(k + '.jump', jump, gain=0.95, pitch=0.045, bus='voice', verb=0.45, max=2, lufs=-15)
    ev(k + '.lunge', lunge, gain=0.9, pitch=0.055, bus='voice', verb=0.3, max=2, lufs=-16)
    ev(k + '.hurt', hurt, gain=0.7, pitch=0.07, bus='voice', verb=0.3, max=2, lufs=-17)
    ev(k + '.die', die, gain=0.9, pitch=0.045, bus='voice', verb=0.5, max=2, lufs=-16)

# the Cantor: organ pipes of bone for a throat. Long held notes with air through them.
kind('cantor',
  idle=[[L('scream', 2.3, 1.6, pitch=-14, lp=2600, fade=(0.35, 0.5)), L('hiss', 0, 1.5, gain=-10, pitch=-6)], [L('scream', 1.0, 1.7, pitch=-17, lp=2200, rev=True, fade=(0.3, 0.45))], [L('groan', 0, 1.24, pitch=4, lp=3000, fade=(0.25, 0.4)), L('scream', 2.6, 1.2, gain=-5, pitch=-12, fade=(0.3, 0.4))], [L('pain', 0.03, 0.5, pitch=-13, rev=True, fade=(0.2, 0.2)), L('hiss', 0.2, 1.3, gain=-9, pitch=-8)]],
  jump=[[L('scream', 0.1, 0.9, pitch=-7, fade=(0.02, 0.25))], [L('scream', 2.2, 1.1, pitch=-9, fade=(0.02, 0.3))], [L('ashley', 0.03, 0.55, pitch=-9), L('hiss', 0, 0.9, gain=-8)], [L('scream', 1.2, 1.0, pitch=-6, fade=(0.02, 0.25))]],
  lunge=[[L('scream', 0.1, 0.9, pitch=-4, fade=(0.01, 0.2)), L('scream', 2.2, 0.9, gain=-6, pitch=-11)], [L('ashley', 0.03, 0.55, pitch=-7), L('scream', 1.2, 1.1, gain=-4, pitch=-10)], [L('scream', 2.5, 0.85, pitch=-5, fade=(0.02, 0.25))], [L('scream', 1.0, 1.2, pitch=-8, fade=(0.02, 0.3)), L('beastS', 0.26, 1.0, gain=-9, pitch=-6)]],
  hurt=[[L('pain', 0.03, 0.5, pitch=-9)], [L('ashley', 0.03, 0.55, pitch=-11)], [L('scream', 2.2, 0.6, pitch=-9, fade=(0.01, 0.2))], [L('pain', 0.03, 0.5, pitch=-12), L('hiss', 0, 0.6, gain=-9)]],
  die=[[L('scream', 1.0, 2.0, pitch=-13, fade=(0.02, 0.9)), L('hiss', 0, 1.5, gain=-8, pitch=-7)], [L('scream', 2.2, 1.4, pitch=-15, fade=(0.02, 0.8))], [L('pain', 0.03, 0.5, pitch=-15), L('groan', 0.1, 1.1, pitch=-6, delay=0.3)], [L('scream', 0.1, 1.0, pitch=-16, fade=(0.02, 0.6)), L('gurgle', 0.03, 1.3, gain=-10, delay=0.4)]])

# the Warden: grown out of the wall. Huge, low, bone under it.
kind('warden',
  idle=[[L('beast', 0.76, 1.3, pitch=-11, lp=2200), L('bones', 0.03, 1.05, gain=-12, pitch=-9)], [L('beastS', 1.2, 1.8, pitch=-13, lp=2000)], [L('groan', 0, 1.24, pitch=-13, lp=2400), L('gurgle', 1.7, 1.15, gain=-12, pitch=-11)], [L('beast', 4.10, 0.85, pitch=-10), L('branch', 0.06, 0.62, gain=-12, pitch=-11, delay=0.3)]],
  jump=[[L('beast', 2.2, 1.2, pitch=-8), L('headbutt', 5.35, 0.38, gain=-6, pitch=-6)], [L('beast', 3.0, 0.98, pitch=-9)], [L('beastS', 0.26, 1.3, pitch=-10), L('bones', 0.03, 1.0, gain=-10, pitch=-7)], [L('david', 0.02, 1.2, pitch=-15)]],
  lunge=[[L('beast', 0.29, 0.35, pitch=-7), L('beast', 4.10, 0.85, delay=0.3, pitch=-8)], [L('beast', 2.2, 1.2, pitch=-7), L('branch', 0.06, 0.6, gain=-9, pitch=-9)], [L('david', 0.02, 1.2, pitch=-13), L('beastS', 0.26, 1.2, gain=-4, pitch=-9)], [L('beast', 3.0, 0.98, pitch=-6), L('gurgle', 0.03, 1.0, gain=-11, pitch=-9)]],
  hurt=[[L('beast', 0.29, 0.34, pitch=-12)], [L('groan', 0.2, 1.0, pitch=-11)], [L('david', 0.02, 0.7, pitch=-14)], [L('beastS', 0.26, 0.8, pitch=-11), L('bones', 0.03, 0.6, gain=-9, pitch=-8)]],
  die=[[L('beast', 2.2, 1.2, pitch=-14), L('bones', 0.03, 1.05, gain=-7, pitch=-10, delay=0.6)], [L('beastS', 1.2, 1.8, pitch=-16), L('branch', 0.06, 0.62, gain=-8, pitch=-12, delay=0.8)], [L('groan', 0, 1.24, pitch=-16), L('gurgle', 1.7, 1.15, gain=-9, pitch=-12, delay=0.5)], [L('david', 0.3, 1.1, pitch=-16), L('beast', 4.10, 0.85, gain=-3, pitch=-13, delay=0.5)]])

# flayed: a man with the skin gone. Raw, chest voice.
kind('flayed',
  idle=[[L('groan', 0, 1.24, pitch=-2)], [L('hiss', 0, 1.5, pitch=-3)], [L('beastS', 0.26, 1.3, pitch=-3)], [L('groan', 0.2, 1.0, pitch=-5), L('hiss', 0.3, 1.0, gain=-10)]],
  jump=[[L('david', 0.02, 1.45, pitch=-3), L('groan', 0, 1.2, gain=-4, pitch=2)], [L('decim', 0.0, 1.4, pitch=-2, lp=6500), L('david', 0.02, 1.4, gain=-5, pitch=-5)],
        [L('david', 0.02, 1.45, pitch=-6), L('horror', 0.11, 1.07, gain=-7, pitch=-4)], [L('beastS', 0.26, 2.0, pitch=1), L('joshua', 0.03, 0.5, gain=-3, pitch=-4)]],
  lunge=[[L('david', 0.02, 1.0, pitch=-2)], [L('groan', 0, 1.24, pitch=3)], [L('joshua', 0.03, 0.5, pitch=-5), L('hiss', 0, 0.9, gain=-7)], [L('david', 0.3, 1.1, pitch=-4.5), L('groan', 0, 0.9, gain=-8)]],
  hurt=[[L('joshua', 0.03, 0.55, pitch=-3)], [L('joshua', 0.03, 0.55, pitch=-5.5)], [L('david', 0.02, 0.55, pitch=-3.5, fade=(0.003, 0.2))], [L('groan', 0, 0.55, pitch=4, fade=(0.003, 0.2))]],
  die=[[L('groan', 0, 1.24, pitch=-6)], [L('david', 0.02, 1.45, pitch=-8), L('gurgle', 0.03, 1.4, gain=-12, pitch=-3, delay=0.5)], [L('beastS', 0.26, 2.7, pitch=-4)], [L('hiss', 0, 1.54, pitch=-6), L('joshua', 0.03, 0.55, gain=-4, pitch=-7)]])

# bloated: deep and full of water.
kind('bloated',
  idle=[[L('beast', 0.76, 1.3, pitch=-4, lp=3500)], [L('beast', 4.10, 0.85, pitch=-3), L('gurgle', 0.03, 1.3, gain=-9, pitch=-6)], [L('gurgle', 1.7, 1.15, pitch=-8), L('groan', 0, 1.2, gain=-5, pitch=-8)], [L('beast', 0.29, 0.34, pitch=-7), L('gurgle', 0.1, 1.2, gain=-8, pitch=-5, delay=0.3)]],
  jump=[[L('beast', 0.76, 2.0, pitch=-1)], [L('beast', 1.9, 2.05, pitch=-3), L('david', 0.02, 1.4, gain=-8, pitch=-9)], [L('beast', 0.76, 1.8, pitch=-5), L('gurgle', 0.03, 1.4, gain=-10, pitch=-3)], [L('decim', 0.3, 1.5, pitch=-8, lp=3800), L('beast', 2.6, 1.3, gain=-4)]],
  lunge=[[L('beast', 0.29, 0.35, pitch=-2), L('beast', 4.10, 0.85, delay=0.3, pitch=-2)], [L('beast', 2.2, 1.2, pitch=-2)], [L('david', 0.02, 1.2, pitch=-9), L('gurgle', 0.03, 1.0, gain=-10)], [L('beast', 3.0, 0.98, pitch=-4)]],
  hurt=[[L('david', 0.02, 0.6, pitch=-8, fade=(0.003, 0.2))], [L('beast', 0.29, 0.35, pitch=-5)], [L('beast', 4.12, 0.6, pitch=-6, fade=(0.003, 0.2))], [L('joshua', 0.03, 0.55, pitch=-10)]],
  die=[[L('beast', 0.76, 3.2, pitch=-7), L('gurgle', 0.03, 1.4, gain=-9, pitch=-6, delay=1.0)], [L('beast', 2.6, 1.37, pitch=-9), L('gurgle', 1.7, 1.15, gain=-6, pitch=-7, delay=0.8)], [L('groan', 0, 1.24, pitch=-11), L('gurgle', 0.03, 1.4, gain=-7, pitch=-4, delay=0.4)], [L('david', 0.02, 1.45, pitch=-12), L('beast', 4.1, 0.85, gain=-5, pitch=-5, delay=0.9)]])

# hollow: fast and shrill.
kind('hollow',
  idle=[[L('robot', 0.44, 1.3, pitch=-6, lp=5000)], [L('robot', 1.9, 1.4, pitch=-4, lp=5500)], [L('pain', 0.03, 0.5, pitch=-7, rev=True), L('hiss', 0, 0.9, gain=-9, pitch=3)], [L('scream', 2.5, 0.85, pitch=-10, lp=3000, fade=(0.15, 0.3))]],
  jump=[[L('scream', 0.10, 1.5, pitch=-1)], [L('scream', 1.2, 1.5, pitch=2, fade=(0.02, 0.2)), L('horror', 0.11, 1.07, gain=-6)], [L('scream', 0.10, 2.2, pitch=-3), L('decim', 0, 1.2, gain=-10)], [L('horror', 0.11, 1.07, pitch=1), L('ashley', 0.03, 0.55, gain=-3, pitch=2)]],
  lunge=[[L('ashley', 0.03, 0.55, pitch=1)], [L('scream', 2.2, 1.15, pitch=1, fade=(0.02, 0.2))], [L('robot', 0.6, 1.0, pitch=1), L('ashley', 0.03, 0.55, gain=-4, pitch=-2)], [L('scream', 0.10, 0.9, pitch=3.5, fade=(0.005, 0.25))]],
  hurt=[[L('pain', 0.03, 0.5, pitch=1)], [L('ashley', 0.03, 0.55, pitch=3)], [L('pain', 0.03, 0.5, pitch=-3)], [L('ashley', 0.03, 0.4, pitch=-1, fade=(0.003, 0.15))]],
  die=[[L('scream', 0.10, 3.25, pitch=-5)], [L('scream', 1.6, 1.75, pitch=-8, fade=(0.03, 0.5))], [L('robot', 0.44, 3.5, pitch=-7)], [L('pain', 0.03, 0.5, pitch=-4), L('scream', 2.3, 1.05, gain=-4, pitch=-9, delay=0.35)]])

# gaunt: tall, dry, all joints.
kind('gaunt',
  idle=[[L('hiss', 0, 1.54, pitch=-7)], [L('bones', 0.03, 1.05, gain=-5, pitch=-4, lp=4000), L('hiss', 0.2, 1.2, pitch=-5)], [L('beastS', 1.2, 1.8, pitch=-7)], [L('branch', 0.06, 0.62, gain=-6, pitch=-6), L('groan', 0, 1.2, pitch=-7, delay=0.25)]],
  jump=[[L('bass', 0, 1.67, pitch=-3, gain=-3), L('beastS', 0.26, 2.0, pitch=-4)], [L('scream', 0.10, 1.9, pitch=-10), L('bones', 0.03, 1.0, gain=-6)], [L('robot', 0.44, 2.0, pitch=-10), L('horror', 0.11, 1.07, gain=-5, pitch=-6)], [L('horror', 0.11, 1.07, pitch=-9), L('hiss', 0, 1.5, gain=-4, pitch=-4), L('headbutt', 0.10, 0.38, gain=-7)]],
  lunge=[[L('beastS', 0.26, 1.2, pitch=-5), L('headbutt', 5.35, 0.38, gain=-7)], [L('scream', 1.2, 1.1, pitch=-9, fade=(0.02, 0.25))], [L('hiss', 0, 1.3, pitch=-2), L('branch', 0.06, 0.6, gain=-5, pitch=-3)], [L('robot', 1.6, 1.2, pitch=-8)]],
  hurt=[[L('branch', 0.06, 0.55, gain=-6), L('pain', 0.03, 0.5, pitch=-9)], [L('ashley', 0.03, 0.55, pitch=-9)], [L('hiss', 0, 0.7, pitch=-1, fade=(0.003, 0.25)), L('log', 0.0, 0.3, gain=-6, pitch=-4)], [L('pain', 0.03, 0.5, pitch=-12)]],
  die=[[L('scream', 0.10, 3.25, pitch=-12), L('bones', 0.03, 1.1, gain=-5, delay=1.3)], [L('beastS', 0.26, 2.75, pitch=-8), L('branch', 0.06, 0.6, gain=-4, pitch=-5, delay=1.0)], [L('robot', 0.44, 3.5, pitch=-12)], [L('bass', 0, 1.67, pitch=-8, gain=-4), L('hiss', 0, 1.54, pitch=-9)]])

# ---- scares and the building ----
ev('breath', [
    [L('hiss', 0, 1.54, pitch=-9, lp=3200, fade=(0.45, 0.6)), L('hiss', 0, 1.54, pitch=-12, lp=2200, gain=-3, delay=2.0, fade=(0.3, 1.0))],
    [L('glove', 0.0, 0.46, pitch=-24, lp=3500, fade=(0.5, 0.8)), L('groan', 0, 1.2, pitch=-10, gain=-13, lp=900, delay=0.6, fade=(0.4, 0.6))],
    [L('hiss', 0, 1.54, pitch=-6, lp=2800, rev=True, fade=(0.5, 0.3)), L('hiss', 0, 1.54, pitch=-11, lp=2000, gain=-4, delay=1.5, fade=(0.2, 0.9))],
    [L('glove', 0.0, 0.46, pitch=-22, lp=2800, rev=True, fade=(0.6, 0.4)), L('beastS', 1.2, 1.6, pitch=-9, gain=-12, lp=1200, delay=1.0, fade=(0.4, 0.8))],
    [L('beastS', 0.26, 2.0, pitch=-8, lp=1500, fade=(0.5, 0.9)), L('hiss', 0, 1.54, pitch=-10, lp=2500, gain=-6, delay=0.5, fade=(0.4, 0.6))],
], gain=0.6, pitch=0.04, bus='voice', verb=0.45, max=1, lufs=-20)
ev('sniff', [
    [L('hiss', 0.0, 0.34, pitch=2, lp=6000, rev=True, fade=(0.12, 0.03)), L('hiss', 0.3, 0.36, pitch=3, rev=True, delay=0.46, fade=(0.12, 0.03)), L('hiss', 0.6, 0.4, pitch=1, rev=True, delay=0.95, fade=(0.15, 0.03)), L('groan', 0, 1.2, pitch=-8, gain=-10, lp=1400, delay=1.55)],
    [L('glove', 0.0, 0.3, pitch=-7, rev=True, fade=(0.1, 0.03)), L('glove', 0.0, 0.3, pitch=-5, rev=True, delay=0.5, fade=(0.1, 0.03)), L('beastS', 1.3, 1.4, pitch=-7, gain=-8, delay=1.2)],
    [L('hiss', 0.5, 0.45, pitch=0, rev=True, fade=(0.18, 0.03)), L('hiss', 0.2, 0.3, pitch=4, rev=True, delay=0.6, fade=(0.1, 0.03)), L('hiss', 0, 1.3, pitch=-8, gain=-6, lp=2500, delay=1.1, fade=(0.3, 0.5))],
    [L('glove', 0.0, 0.34, pitch=-9, rev=True, fade=(0.12, 0.03)), L('glove', 0.0, 0.26, pitch=-3, rev=True, delay=0.55, fade=(0.08, 0.03)), L('glove', 0.0, 0.34, pitch=-6, rev=True, delay=0.95, fade=(0.12, 0.03))],
], gain=0.55, pitch=0.05, bus='voice', verb=0.4, max=1, lufs=-21)
ev('whisper', [
    [L('laugh', 0.08, 0.95, pitch=-4, rev=True, hp=500, verb=(2.2, 0.75))],
    [L('robot', 0.44, 3.0, pitch=2, hp=900, lp=6000, fade=(0.6, 1.0), verb=(1.8, 0.7))],
    [L('pain', 0.03, 0.5, pitch=-6, rev=True, hp=600, verb=(2.4, 0.8)), L('hiss', 0, 1.5, pitch=-3, gain=-7, hp=900, delay=0.9, verb=(1.5, 0.6))],
    [L('laugh', 0.08, 1.45, pitch=-9, hp=400, lp=3500, verb=(2.6, 0.8))],
], gain=0.5, pitch=0.05, bus='voice', max=1, lufs=-22)
ev('laugh', [
    [L('laugh', 0.08, 1.75, pitch=-8, verb=(1.8, 0.5))],
    [L('laugh', 0.08, 1.75, pitch=-12, verb=(2.2, 0.55)), L('groan', 0, 1.2, gain=-14, pitch=-5, lp=1500)],
    [L('laugh', 0.08, 0.95, pitch=-6), L('laugh', 0.08, 1.75, pitch=-10, gain=-3, delay=0.95, verb=(2.0, 0.6))],
    [L('laugh', 0.08, 1.75, pitch=-5, verb=(2.5, 0.65)), L('laugh', 0.08, 1.75, pitch=-14, gain=-5, delay=0.2)],
], gain=0.8, pitch=0.03, bus='voice', max=1)
ev('door', [
    [L('creak1', pitch=-7), L('creak3', pitch=-9, gain=-3, delay=0.55), L('fence', 0.0, 0.8, pitch=-8, lp=2500, gain=-4, delay=1.35, verb=(2.0, 0.55))],
    [L('creak2', pitch=-9), L('door1', pitch=-6, gain=-4, delay=0.6, verb=(2.0, 0.5)), L('boom36', 0.0, 1.2, gain=-15, lp=400, delay=1.3)],
    [L('door2', pitch=-8), L('creak1', pitch=-11, gain=-2, delay=0.4), L('log', 0.0, 0.3, pitch=-8, gain=-4, delay=1.45, verb=(2.4, 0.6))],
    [L('creak3', pitch=-12), L('chain', 0.4, 1.0, gain=-12, lp=4000, delay=0.5), L('fence', 0.0, 0.8, pitch=-10, lp=2000, gain=-5, delay=1.4, verb=(2.2, 0.6))],
], gain=0.75, pitch=0.05, verb=0.3, max=2)
ev('creak', [
    [L('creak1', pitch=-11, lp=3000, verb=(2.0, 0.6))], [L('creak2', pitch=-13, lp=2500, verb=(2.2, 0.6))], [L('creak3', pitch=-9, lp=3500, verb=(1.8, 0.55))],
    [L('chain', 0.40, 1.05, pitch=-7, lp=3200, verb=(2.4, 0.65))], [L('ring', 0.0, 0.5, pitch=-14, lp=2500, verb=(2.8, 0.7))],
    [L('fallW', 0.0, 0.57, pitch=-7, lp=700, verb=(2.4, 0.65))], [L('darkmetal', 0.0, 2.6, pitch=-12, lp=1200)], [L('thunder', 0.85, 3.0, pitch=-10, lp=240, fade=(0.3, 1.2))],
], gain=0.22, pitch=0.09, bus='amb', max=2, lufs=-24)
ev('jump', [
    [L('angry', gain=0), L('bass', 0, 1.67, pitch=3, gain=-7)],
    [L('dramatic', gain=0), L('horror', 0.11, 1.07, gain=-6)],
    [L('smash', 0.0, 2.2), L('bass', 0, 1.67, pitch=6, gain=-8)],
    [L('ruin', 0.0, 1.9), L('decim', 0.0, 1.0, gain=-12)],
    [L('metalhit', 0.0, 2.6, pitch=-2), L('low', gain=-5)],
], gain=0.8, pitch=0.03, max=1, lufs=-16)
ev('blackout', [
    [L('boomcr', 0.0, 2.6), L('buzz', 0.0, 1.2, gain=-12, pitch=-5)],
    [L('low', pitch=-3), L('buzz', 0.3, 1.6, gain=-9, pitch=-9, delay=0.05)],
    [L('boom5', 0.0, 2.2, pitch=-4, lp=1800), L('buzz', 0.0, 0.9, gain=-10, pitch=-3)],
], gain=0.75, pitch=0.03, max=1)
ev('figure', [
    [L('cymbal', 0.0, 3.6, pitch=-5, fade=(1.2, 1.4))],
    [L('abstract', 0.3, 2.6, pitch=-9, fade=(0.3, 1.0), verb=(2.4, 0.6))],
    [L('riser', 0.0, 4.2, pitch=-7, fade=(1.0, 1.4))],
], gain=0.5, pitch=0.03, max=1, lufs=-20)
ev('lift', [
    [L('darkmetal', 0.0, 3.3, pitch=-7, verb=(2.6, 0.55))],
    [L('chime', 0.0, 4.0, pitch=-12, fade=(0.01, 1.5))],
], gain=0.6, pitch=0.02, max=1, lufs=-19)
ev('dead', [
    [L('low', pitch=-6), L('boom36', 0.0, 1.6, gain=-5, pitch=-7), L('cymbal', 1.0, 4.5, gain=-8, pitch=-10, delay=0.4, fade=(1.0, 2.0))],
    [L('crisis', 4.5, 6.5, pitch=-7, fade=(0.02, 2.0)), L('low', gain=-5, pitch=-8)],
], gain=0.85, pitch=0.02, max=1)
ev('won', [
    [L('chime', 0.0, 5.5, pitch=-5, fade=(0.01, 2.0), verb=(2.6, 0.5))],
    [L('cymbal', 0.0, 6.0, pitch=-2, fade=(2.0, 2.5))],
], gain=0.55, pitch=0.02, max=1, lufs=-20)

# ---- room tone. The runtime crossfades each loop into itself, so the file only has to be long. ----
ev('room.calm', [[L('cave', 6.0, 34.0, lp=7000, fade=(0.02, 0.02))]], loop=True, gain=0.55, bus='amb', lufs=-26)
ev('room.fight', [[L('cave', 44.0, 34.0, pitch=-3, lp=3500, fade=(0.02, 0.02)), L('cymbal', 0.5, 8.5, pitch=-19, gain=-9, lp=900, fade=(4, 4)),
                   L('cymbal', 0.5, 8.5, pitch=-22, gain=-10, lp=700, rev=True, delay=17.0, fade=(4, 4)), L('organic', 0.0, 3.6, pitch=-17, gain=-15, lp=800, delay=9.0, fade=(2, 3))]],
   loop=True, gain=0.62, bus='amb', lufs=-23)
ev('room.hush', [[L('cave', 24.0, 26.0, pitch=-7, lp=1100, fade=(0.02, 0.02))]], loop=True, gain=0.22, bus='amb', lufs=-31)
