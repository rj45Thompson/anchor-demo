"""Build the game's sound files from the Sonniss #GameAudioGDC 2019 bundle (UC-SBF11 steps 3-4).

    py void-titan/polish/tools/sfx_build.py [--src D:/_sonniss/raw] [--out void-titan/sfx]

RECIPE is the whole sound map: each game file (key_N) is one cut of one source wav, named by
its file name inside the bundle. For each cut: start at `at` seconds, keep `len` seconds, fold to
mono, resample to 44.1 kHz, 3 ms fade in, cosine fade over the last 30 %, then normalise to
-16 LUFS integrated and pull the gain down further if the 4x-oversampled peak would pass -1 dBTP.
Writes key_N.ogg (Vorbis, Chrome/Firefox) and key_N.mp3 (Safari, whose decodeAudioData does not
reliably take Ogg), and SOURCES.md with the provenance of every file.

A source that is missing or ambiguous is an error: the build stops, it does not skip.
"""
import argparse, glob, os, sys
import numpy as np, soundfile as sf, pyloudnorm, lameenc
from scipy.signal import resample_poly

SR = 44100
TARGET_LUFS = -16.0
CEIL_DBTP = -1.0

# key_N: (source wav file name in the bundle, start s, length s)
RECIPE = {
    "heart_1": ("Heart_Beat_02.wav", 0.78, 0.50),   # heartbeat-no-synth: one lub-dub
    # hero melee, fists / blunt (sim: 'punch')
    "punch_1": ("PM_FN_Fight_Hits_1.wav", 0.0, 0.6),
    "punch_2": ("toon_hit_022.wav", 0.02, 0.55),
    "punch_3": ("MELEE - DESIGNED - HEADBUTT Crack.wav", 0.08, 0.45),
    "punch_4": ("MELEE - DESIGNED - HEADBUTT Crack.wav", 1.70, 0.45),
    # hero melee, blades (sim: 'slash')
    "slash_1": ("Melee_Sword_Attack_04.wav", 0.0, 0.9),
    "slash_2": ("PM_BB_DESIGNED_CINEMATIC_CHOPS_19.wav", 0.0, 0.9),
    "slash_3": ("PM_BB_DESIGNED_CINEMATIC_CHOPS_25.wav", 0.0, 0.85),
    # hero ranged basic attack (sim: 'shot')
    "shot_1": ("Nocked,archery,firing,loose,crossbow1,carbonbolt,atbow,snap,buzz,airy,bright,alt.wav", 0.06, 0.45),
    "shot_2": ("Nocked,archery,firing,loose,Vaeyanbow,midflight,wide,mythic,sleek,swirl,rattle,alt14.wav", 0.13, 0.45),
    "shot_3": ("Nocked,archery,firing,loose,Pinakabow,mythic,midflight,wide,hum,sizzle,energy,alt8.wav", 0.26, 0.4),
    "shot_4": ("The Web Slinger Shoots 4.wav", 0.06, 0.8),
    # movement
    "jump_1": ("Whoosh,Organic,Fabric,Glove,Airy,Breathy,Punchy.wav", 0.02, 0.25),
    "jump_2": ("Whoosh,Organic,Fabric,Strap,Zip,High,Stagger,Pushy.wav", 0.13, 0.36),
    "jump_3": ("Whoosh,Sound Design,Airy,Full,Forceful,Soft.wav", 0.22, 0.42),
    "land_1": ("RL_bodyfall_Concrete_Generic_Feet_Mid_Mono_Med_Impact_02.wav", 0.08, 0.5),
    "land_2": ("RL_bodyfall_Wood_Rustic_M2_Distant_Mono_Soft_Impact_07.wav", 0.0, 0.5),
    # footsteps (RJ 12-14): six single steps out of one recorded gravel walk
    "step_1": ("S23_SFX_Footsteps_Gravel_Loafers_Loops_Walk_Normal.wav", 1.125, 0.38),
    "step_2": ("S23_SFX_Footsteps_Gravel_Loafers_Loops_Walk_Normal.wav", 2.215, 0.38),
    "step_3": ("S23_SFX_Footsteps_Gravel_Loafers_Loops_Walk_Normal.wav", 3.375, 0.38),
    "step_4": ("S23_SFX_Footsteps_Gravel_Loafers_Loops_Walk_Normal.wav", 4.435, 0.38),
    "step_5": ("S23_SFX_Footsteps_Gravel_Loafers_Loops_Walk_Normal.wav", 6.095, 0.38),
    "step_6": ("S23_SFX_Footsteps_Gravel_Loafers_Loops_Walk_Normal.wav", 7.675, 0.38),
    # hero takes damage / goes down
    "hurt_1": ("EMOTE Joshua, Man, Pain Hurt Grunt Big 03.wav", 0.02, 0.35),
    "hurt_2": ("EMOTE Ashley, Woman, Anger Fight Grunt Big 02.wav", 0.02, 0.6),
    "hurt_3": ("VO_001_Female_Pain_20.wav", 0.0, 0.55),
    "down_1": ("RL_bodyfall_Dirt_M4_Close_Stereo_Hard_Impact_10.wav", 0.04, 0.55),
    # lightning casts
    "zap_1": ("Electro_Magnetic_One_Shots_61.wav", 0.0, 0.5),
    "zap_2": ("Accent,Sound Design,Electric,Buzz,Resonant,Frayed Buzz,Insistent,Medium Fast.wav", 0.0, 0.8),
    "zap_3": ("Electro_Magnetic_One_Shots_113.wav", 0.0, 1.0),
    "thunder_1": ("Thunder_Very-Close_Rain_08.wav", 0.85, 2.5),
    # big hits, reactions, finishers
    "big_1": ("Bluezone_BC0244_explosion_009_01.wav", 0.0, 1.35),
    "big_2": ("Smash B.wav", 0.0, 2.2),
    "big_3": ("PM_SA_CINEMATIC_IMPACT_101.wav", 0.0, 2.0),
    # telegraphs and boss shots
    "charge_1": ("Misc_TechRise.wav", 0.0, 1.5),
    "charge_2": ("Whoosh,Sound Design,Blast,Energy,Crispy,Very Slow,Crackling Approach.wav", 1.55, 1.8),
    "beam_charge_1": ("EnergyGun_Charge1.wav", 0.0, 1.6),
    "beam_1": ("Accent,Sound Design,Electric,Arc,Buzz,Resonant,Fizzle,Surges,Long.wav", 0.0, 2.2),
    "laser_1": ("Whoosh Electronic Short Beep.wav", 0.15, 0.65),
    "bolt_1": ("PM_FSSF_GUN_SHOTGUN_2.wav", 0.0, 0.65),
    "bolt_2": ("Whoosh Electronic Short Beep.wav", 0.15, 0.5),
    # ground slams, shock rings
    "slam_1": ("GROUND IMPACT Large, Falling Rocks, Various 04.wav", 0.03, 1.6),
    "slam_2": ("Ruin B.wav", 0.0, 1.8),
    "slam_3": ("Boom 036.wav", 0.0, 1.6),
    "shockwave_1": ("Power Whoosh Large 05.wav", 0.05, 1.5),
    "shockwave_2": ("Bluezone_BC0245_103_whoosh_hit_metal.wav", 0.04, 1.6),
    # boss signatures
    "shard_1": ("Misc_Glass_Crystal_Shatter.wav", 0.0, 1.0),
    "shard_2": ("Glass,Pint Glass,Break,Debris,Rock,Medium Distant.wav", 0.05, 1.4),
    "shard_rain_1": ("Bluezone_BC0248_098_whoosh_hit.wav", 0.0, 2.0),
    "nova_charge_1": ("PM_CNE_99.wav", 0.0, 3.0),
    "nova_1": ("Planet_Explosion_High-12.wav", 0.0, 3.2),
    "blackhole_1": ("PM_SA_DESIGNED_58_Vacum.wav", 0.06, 3.0),
    "blackhole_2": ("Warp02.wav", 0.04, 2.2),
    "meteor_1": ("Rocks Falling from the Sky.wav", 0.08, 2.6),
    "meteor_hit_1": ("Boom 005.wav", 0.0, 1.6),
    "meteor_hit_2": ("digi_hit_008.wav", 0.0, 1.2),
    # support casts
    "shield_1": ("The Captain's Shield Metal Hit 5.wav", 0.38, 1.1),
    "shield_2": ("Sword Ring Scrape Gleam 02.wav", 0.0, 1.3),
    "revive_1": ("Marimba Gliss Up Down Flourish Slow 04.wav", 0.22, 1.6),
    "roar_1": ("Alien Beast Deep - Medium 5.wav", 0.28, 3.0),
    "roar_2": ("Zombie Groan Pitched Down (6).wav", 0.0, 1.25),
    "roar_3": ("Alien Beast Small - Short 7.wav", 0.24, 2.6),
    "join_1": ("PowerUp01.wav", 0.0, 0.62),
    # boss takes a hit, by the hitting hero's element
    "hit_phys_1": ("MELEE - CK - FLOG Leather Hit Smack 01.wav", 0.0, 0.3),
    "hit_phys_2": ("MELEE - CK - FLOG Leather Hit Smack 01.wav", 2.78, 0.25),
    "hit_phys_3": ("layered_material_hit_035.wav", 0.0, 0.5),
    "hit_phys_4": ("metal_hit_004.wav", 0.0, 0.45),
    "hit_fire_1": ("Fire_Spell_Dragon_Trap_03.wav", 0.08, 1.2),
    "hit_ice_1": ("Ice_Impact_Debris_Heavy_Single_Fienup_015_SIS2.wav", 0.16, 0.85),
    "hit_ice_2": ("MAGIC ICE Whoosh, Ice Bloc, Debris 01.wav", 0.1, 1.2),
    "hit_shock_1": ("Accent,Sound Design,Electric,Buzz,Resonant,Frayed Buzz,Insistent,Medium Fast.wav", 0.0, 0.5),
    "hit_shock_2": ("Electro_Magnetic_One_Shots_61.wav", 0.0, 0.35),
    "hit_light_1": ("Impact,Sound Design,Hit,Chime,Resonant Hit,Chime Accent,Tinkle,Fast.wav", 0.0, 1.2),
    "hit_light_2": ("Metal_Ringout_MKH8060_14.wav", 0.0, 0.3),
    "hit_dark_1": ("Dark_Spell_Life_Tap_03.wav", 0.0, 1.1),
    "hit_nature_1": ("Bluezone_BC0254_wood_crushing_branches_001_001.wav", 0.05, 0.62),
    "hit_nature_2": ("impact_wood_debris_fall_hit_02.wav", 0.02, 0.9),
    "hit_earth_1": ("mixed_impact_013.wav", 0.02, 0.8),
    "hit_earth_2": ("Bluezone_BC0254_wood_falling_log_002_006.wav", 0.0, 0.3),
    "hit_earth_3": ("Metal_Sheets_Sledgehammer_Hit_02.wav", 0.0, 0.6),
    "hit_sound_1": ("guitar_ac_hit_009.wav", 0.0, 0.9),
    "hit_sound_2": ("Xylophone Gliss Up Down Flourish Slow 01.wav", 1.45, 0.8),
    "hit_time_1": ("Clock 023.wav", 0.0, 0.9),
    "hit_time_2": ("Arcane_Spell_Doppler_Shift_03.wav", 0.03, 1.2),
    "hit_cosmic_1": ("Magic_Teleport.wav", 0.0, 1.0),
    "hit_cosmic_2": ("PM_FN_Spawns_Portals_Teleports_1.wav", 0.0, 0.85),
    "hit_acid_1": ("Smash_Gore_Juicy_Smash_07.wav", 0.0, 0.8),
    "hit_acid_2": ("Aerosol Spray Short.wav", 0.0, 0.6),
    "hit_acid_3": ("Unfathomed,hydrophone,submerged,largeplastic,water,foam,gurgling,gentle.wav", 0.02, 1.0),
    # menus and results
    "ui_click_1": ("Analog Synthesized UI - Button Click Tone 1.wav", 0.0, 0.095),
    # coins, cards and chips (RJ 12-14): real ones (the coins from Sonniss, the cards and chips from Kenney's Casino Audio, CC0)
    "coin_1": ("Coins_In_Sack_Held_By_Drawstring_06.wav", 0.19, 0.27),
    "coin_2": ("Coins_Drop_Carpet_06.wav", 0.09, 0.42),
    "coin_3": ("Coin_Slide_Carpet.wav", 0.02, 0.39),
    "coin_4": ("Coins_Bottlecaps_Drop.wav", 0.15, 0.45),
    "card_deal_1": ("card-slide-1.ogg", 0.0, None), "card_deal_2": ("card-slide-2.ogg", 0.0, None), "card_deal_3": ("card-slide-4.ogg", 0.0, None),
    "card_deal_4": ("card-place-1.ogg", 0.0, None), "card_deal_5": ("card-place-2.ogg", 0.0, None), "card_deal_6": ("card-place-3.ogg", 0.0, None),
    "chip_1": ("chips-collide-1.ogg", 0.0, None), "chip_2": ("chips-collide-2.ogg", 0.0, None), "chip_3": ("chips-collide-3.ogg", 0.0, None),
    "chip_4": ("chip-lay-1.ogg", 0.0, None), "chip_5": ("chip-lay-2.ogg", 0.0, None), "chip_6": ("chip-lay-3.ogg", 0.0, None),
    # ambience beds (RJ 12-14), seamless loops: a village for the town and its hall, a dripping cave for the arena
    "amb_town_1": ("Amb_BRT_Batad_A02_Village_LOOP.wav", 30.5, 28.0),
    "amb_arena_1": ("ATMO EERIE Cave, Water Drips, Emptyness, Howling Interior Wind, Oppressive, LOOP.wav", 2.0, 28.0),
    "ui_confirm_1": ("Menu Confirm.wav", 0.02, 0.5),
    "ui_unlock_1": ("UI_Level_Up.wav", 0.02, 2.4),
    "victory_1": ("Success 2a.wav", 0.0, 1.65),
    "defeat_1": ("GameOver01.wav", 0.0, 1.22),
    # chainsaw upgrade (RJ 12-10: "very loud cool wind up like a gatling"): a wind-up one-shot, then three LOOPS (see LOOPS) that
    # view.js runs while the saw revs: the engine and the whine rise in pitch with the rev (gatling spin-up), the cut bites on contact.
    # The circular saw recording's own motor spin-up (0.3-1.6 s, measured -32 -> -25 dB) under a 2-stroke snowmobile engine rev.
    "saw_start_1": [("Saw,Circular,Porter-Cable,315,7 1 4 inch blade,16 tooth,On,Cut,Plywood,Off.wav", 0.3, 1.3, 0.0, 0.0),
                    ("arctic_cat_m_8000_t15_ext_start_fast_reverse_up_rev_off_wide_AB_MKH8060.wav", 2.4, 1.1, 0.2, -3.0)],
    # 2-stroke engine, its loudest steady stretch (3.25-4.25 s, -15 dB, measured)
    "saw_run_1": ("arctic_cat_m_8000_t15_ext_start_fast_reverse_up_rev_off_wide_AB_MKH8060.wav", 3.25, 1.0),
    # electric motor whine, steady from 1.5 s (148 Hz line, measured)
    "saw_whine_1": ("motor_long_006.wav", 2.0, 0.8),
    # the circular saw biting plywood (5-11.3 s is the loud cut, measured -19..-21 dB)
    "saw_cut_1": ("Saw,Circular,Porter-Cable,315,7 1 4 inch blade,16 tooth,On,Cut,Plywood,Off.wav", 6.0, 0.9),
    # voices-mf (RJ 12-10 "unique male vs female is important to match"): hero voices by the hero's gender as story.json writes it
    # (voices.js VOICE). Cut points are the voiced segments measured from each file (RMS envelope above 5 % of its peak).
    "vo_m_attack_1": ("EMOTE David, Man, Anger Fight Grunt Special Power 03.wav", 0.0, 0.6),
    "vo_m_super_1": ("EMOTE David, Man, Anger Fight Grunt Special Power 03.wav", 0.0, 1.5),
    "vo_m_hurt_1": ("EMOTE Joshua, Man, Pain Hurt Grunt Big 03.wav", 0.0, 0.5),
    "vo_f_attack_1": ("EMOTE Ashley, Woman, Anger Fight Grunt Big 02.wav", 0.0, 0.65),
    "vo_f_hurt_1": ("VO_001_Female_Pain_20.wav", 0.0, 0.6),
    "vo_f_down_1": ("VO_001_Female_Scream_High_03.wav", 0.05, 1.4),
    "vo_f_win_1": ("VO_001_Female_Laugh_03.wav", 0.05, 1.05),
    # voice-jump (h-sound): short efforts so jumping and landing are not silent. Each is a ~0.2 s slice of a recording above, cut where the
    # 50 ms RMS envelope of its source is steady (measured), at a place the attack / hurt cuts do not use: the man's jump = the middle of his
    # power grunt, the woman's jump = one "ha" of her laugh, and both land efforts = the first breath of that gender's pain grunt.
    "vo_m_jump_1": ("EMOTE David, Man, Anger Fight Grunt Special Power 03.wav", 0.30, 0.22),
    "vo_f_jump_1": ("VO_001_Female_Laugh_03.wav", 0.42, 0.20),
    "vo_m_land_1": ("EMOTE Joshua, Man, Pain Hurt Grunt Big 03.wav", 0.04, 0.18),
    "vo_f_land_1": ("VO_001_Female_Pain_20.wav", 0.04, 0.18),
}

# UC-SBF12: every hero special has its own sound, played on the special's cast (sim fx 'ab' ->
# fx 's' 'ab_<Hero>_<slot>'). Each is a layered composite: [(alias, start s, length s, offset s, gain dB), ...].
# A super (slot 2) is a stinger: wind-up first, its payoff layer placed where the sim lands the payoff
# (later(S,t) / the sup's fin time). Every special owns at least one layer no other special uses, and no
# two specials share a layer set: polish/sfx_check.py refuses either.
A = {
    "chatter": "Whoosh,Sound Design,Chatter,Buzz,Tight,High,Fast,Decelerate.wav",
    "emo113": "Electro_Magnetic_One_Shots_113.wav", "emo61": "Electro_Magnetic_One_Shots_61.wav",
    "whine": "Accent,Noise,Transmission,Soft,Whine,Crackle,Complex,1.wav",
    "arc": "Accent,Sound Design,Electric,Arc,Buzz,Resonant,Fizzle,Surges,Long.wav",
    "flutter": "Reverse Flutter Riser 01.wav", "rolloff": "Whoosh Experimental Thunder Roll Off.wav",
    "thunder": "Thunder_Very-Close_Rain_08.wav", "expl": "Bluezone_BC0244_explosion_009_01.wav",
    "swoosh": "swoosh_meta_L_R_006.wav", "gleam": "Sword Ring Scrape Gleam 02.wav",
    "pianoasc": "Piano_MetalMallet_Gliss_Mid_Asc_Leg_Damp_14.wav", "captain": "The Captain's Shield Metal Hit 5.wav",
    "rope": "MELEE - CK - ROPE WHOOSH Fast Light 01.wav", "smashb": "Smash B.wav",
    "chime": "Impact,Sound Design,Hit,Chime,Resonant Hit,Chime Accent,Tinkle,Fast.wav",
    "icicle": "Icicle_Sliding on Ice_Fienup_001_SIS2.wav", "snowball": "Snowball_Impact_Snow_Single_Fienup_004_SIS2.wav",
    "magicair": "MAGIC AIR Large Whoosh, Swirl, Wind Gust, Foliage 01.wav",
    "magicice": "MAGIC ICE Whoosh, Ice Bloc, Debris 01.wav", "icedebris": "Ice_Impact_Debris_Heavy_Single_Fienup_015_SIS2.wav", "tremolo": "Transition_Tremolo-04.wav",
    "plateglass": "Glass,Plate Glass,Thick,Break,Topple,Schoeps.wav",
    "steam": "166000 - Steam Blasts.wav", "firespell": "Fire_Spell_Dragon_Trap_03.wav",
    "blasttonal": "Whoosh,Sound Design,Blast,Tonal,Dissonant,Medium.wav",
    "howitzer": "Howitzer,M101,C3,105 mm,Distant,Right Side,Shot,Explode,Crack,Sweetener.wav",
    "bat": "MELEE - DESIGNED - BASEBALL BAT Aluminum Hit Head.wav",
    "barrel": "Bluezone_BC0251_heavy_metal_impact_steel_barrel_01.wav",
    "david": "EMOTE David, Man, Anger Fight Grunt Special Power 03.wav", "sledge": "Metal_Sheets_Sledgehammer_Hit_02.wav",
    "pan04": "Bluezone_BC0253_transition_pan_04.wav", "imetal": "Bluezone_BC0250_impact_metal_01.wav",
    "pianodesc": "Piano_MetalMallet_Gliss_VeryHigh_Desc_Leg_6.wav", "hovers": "Hovers 03.wav",
    "mechconfirm": "UI_Mechanical_Confirm_04_FX.wav", "marimbadown": "Marimba Gliss Down Fast 01.wav",
    "bowl": "EFX SD Cymbal MEINL 22 China Bowl Bowed 04 B.wav", "bellgliss": "Bell Guitar Gliss Up 01.wav",
    "sting": "Accent,Glitch,Airy,Coarse,Swell to Sting.wav", "thinhigh": "Whoosh,Sound Design,Cartoon,Thin,Very High,Tight,2.wav",
    "sfglitch": "Texture_Sci-fi_Glitch-02.wav", "brglitch": "BR_Glitch 047.wav",
    "warble": "Glitch,Warble,Choppy,Swells,Bouncy,Deep.wav", "hitech": "Select_heavy_complex_hi-tech_tone_01.wav",
    "pianosmash": "Piano_Destroyed_demolished_broken_Wurlitzer_Upright_hammers_debris_impact_crash_smash_sledge_hammer_03.wav",
    "debris11": "Bluezone_BC0244_debris_011.wav", "fence": "WoodenFence_Thud_Multi_1.wav", "rocks": "Rocks Falling from the Sky.wav",
    "buffet": "Whoosh,Sound Design,Airy,Full,Soft,Buffet,Medium.wav", "impact11": "Bluezone_BC0253_impact_11.wav",
    "vacuum": "Whoosh Vacuum Movement Medium.wav", "hiss": "Zombie Subject B Hiss (1).wav",
    "robotf": "Female Alien Robot - Long 3.wav", "synthdelay": "Transition Synth Delay 03.wav",
    "horror": "Whoosh Horror Screams Metallic Rattle By.wav", "darkspell": "Dark_Spell_Life_Tap_03.wav",
    "explosive": "Explosive Hit 10 Filtered, Low End.wav",
    "hawkarrow": "Hawk's Arrow Flies Bow and Arrow shoot 2.wav",
    "nock": "Nocked,archery,crossbow1,composite,string,functions,bolt,slideintorest,set,drag,nock,remove,clatter,alt.wav",
    "marimbatone": "marimba_tone_007.wav", "lockon": "Analog Synthesized UI - Lock On Engage.wav",
    "gproc": "guitar_ac_hit_processed_007.wav", "wobble": "Bass Gritty Wobble.wav", "gswell": "guitar_ac_swell_processed_012.wav",
    "ghit": "guitar_ac_hit_009.wav", "calc": "Calculation_digital_processing_06.wav",
    "drawer": "Robotic Lifeforms 2 - Impacts Source - Metal Tool Drawer Punch 03.wav",
    "boomcrackle": "Glitch_Factory_01_Boom_Crackle_04.wav", "powerwhoosh": "Power Whoosh Large 05.wav",
    "sonar": "Transition Alien Sonar 03.wav", "metalcrash": "Metal,Crash,Concrete,Sheet Metal,20 Gauge,Slow,Complex.wav",
    "whir": "Whoosh,Sound Design,Cartoon,Whir,2.wav", "abstract": "Abstract FX 01.wav", "heart": "Heart_Beat_02.wav",
    "angry": "Angry E.wav", "snap": "wood_breaking_cracking_snapping_breaking_peeling_bones_break_snap_crack_13.wav",
    "organic": "Bluezone_BC0247_057_organic_texture.wav", "icebuff": "Ice_Spell_Ice_Spell_Buff_Positive_02.wav",
    "bass": "INSTRU STRING Double Bass, Bowed, Slide Down, High Pitch 02.wav", "woodsplit": "Destruction_Wooden_2.wav",
    "ground": "GROUND IMPACT Large, Falling Rocks, Various 04.wav", "clock": "Clock 023.wav",
    "reverse": "Fx_Reverse_Transition-03.wav", "flanger": "Transition_Flanger-05.wav",
    "mallet": "Piano_MalletStrike_Metal_Damped_G_Full.wav", "iftrans": "Bluezone_BC0241_interface_transition_006_02.wav",
    "sfmove": "Sci-FI_Movement_02.wav", "cne76": "PM_CNE_76.wav", "cne87": "PM_CNE_87.wav",
    "fswipe": "future_swipe_002.wav", "trans05": "Bluezone_BC0250_transition_05.wav",
    "whooshhit": "Impact,Sound Design,Whoosh to Hit,Glitch,Whoosh Up,Rumble,Long,Resonant Hit,Glitch Accent,Two Tone,Unnerving.wav",
    "tiny281": "Tiny-Transitions-2_281.wav", "bulbul": "key_hit_single_bulbul_011.wav",
    "chain": "METAL CHAIN Old Barn, Manipulation, Clinking 04.wav",
    "tonehit": "Impact,Sound Design,Tone to Hit,Metallic,Tonal Accent Up,Metallic,Very Fast,Deep Hit,Metallic Accent,Forceful.wav",
    "bottle": "glass_bottle_smash_005.wav", "gurgle": "Unfathomed,hydrophone,submerged,largeplastic,water,foam,gurgling,gentle.wav",
    "plops": "Scatter Plops 04.wav", "fn118": "PM_FN_Objects_Items_Interactions_Menus_118.wav",
    "exc18": "PM_INT_EXC_18.wav", "decimated": "Glitch_Factory_01_Decimated_01.wav",
    "fleshrip": "Attack_Gore_Flesh_Rip_01.wav", "watery": "Whoosh,Sound Design,Watery,Strong,Fast,Abrupt.wav",
    "wound": "Melee_Deep_Wound_05.wav", "beastsmall": "Alien Beast Small - Short 7.wav",
    "retro8": "Retro Video Game FX (8).wav", "coin": "Coin02.wav", "retro2": "Retro Video Game FX (2).wav",
    "dramatic": "Dramatic E.wav", "bend": "Analog Synthesized UI - Bend Cancel Disengage.wav",
    "scifiglit": "scifi_glit_fx_007.wav", "marimbaupdown": "Marimba Gliss Up Down Flourish Slow 04.wav",
}
ABILITIES = {
    # Storm (shock): Thunder Dash, Sky Bolt (its 3 strikes keep the 'thunder' sound), Godstorm (fin at 2.5 s)
    "ab_Storm_0": [("chatter", .48, .7, 0, 0), ("emo113", 0, .8, .05, -5)],
    "ab_Storm_1": [("whine", 0, .8, 0, -3), ("arc", 1.0, .9, .1, -4)],
    "ab_Storm_2": [("flutter", 1.04, 2.4, 0, 0), ("rolloff", .08, 1.2, .4, -7), ("expl", 0, 1.0, 2.45, 0)],
    # Blade (light): Moon Wave, Sun Shield, Thousand Cuts (fin at 2.4 s)
    "ab_Blade_0": [("swoosh", 0, .9, 0, 0), ("gleam", 0, .9, .05, -6)],
    "ab_Blade_1": [("pianoasc", 0, .7, 0, 0), ("captain", .38, .8, .1, -7)],
    "ab_Blade_2": [("rope", .13, .22, 0, -2), ("rope", 1.57, .24, .3, -2), ("rope", 3.06, .33, .62, -2), ("rope", 4.63, .25, 1.0, -2), ("rope", .13, .22, 1.35, -2), ("rope", 1.57, .24, 1.7, -2), ("smashb", 0, 1.2, 2.4, 0), ("chime", 0, 1.0, 2.4, -5)],
    # Frost (ice): Ice Lance, Frost Nova (freeze lands at .25 s), Absolute Zero (shatter at 4 s is the ice hit)
    "ab_Frost_0": [("icicle", .01, .9, 0, 0), ("snowball", 0, .08, .12, -3), ("magicice", .1, .8, 0, -4)],
    "ab_Frost_1": [("magicair", .3, .5, 0, -5), ("icicle", 2.57, .8, .2, 0), ("icedebris", .16, .7, .25, -3)],
    "ab_Frost_2": [("icicle", 5.06, 1.17, 0, 0), ("tremolo", .47, 2.0, .1, -7), ("plateglass", .07, 1.0, 1.0, -2)],
    # Ember (fire): Fireball, Flame Wall, Inferno (payoff at 1 s)
    "ab_Ember_0": [("steam", 0, .58, 0, 0), ("firespell", .08, .7, .1, -5)],
    "ab_Ember_1": [("steam", 1.3, 1.6, 0, 0), ("firespell", .5, 1.0, .1, -5)],
    "ab_Ember_2": [("blasttonal", .05, 1.1, 0, -2), ("howitzer", 0, 1.5, 1.0, 0), ("steam", 4.12, 1.4, 1.05, -5)],
    # Aegis (tank): Shield Bash, Taunt, Bastion
    "ab_Aegis_0": [("bat", .09, .39, .08, -2), ("barrel", 0, .8, .1, 0)],
    "ab_Aegis_1": [("david", .02, 1.2, 0, 0), ("sledge", 0, .6, .05, -7)],
    "ab_Aegis_2": [("pan04", .03, .8, 0, -3), ("imetal", 0, 2.0, .75, 0)],
    # Lumen (light heals): Heal Bolt, Revive Pulse, Sanctuary
    "ab_Lumen_0": [("pianodesc", 0, 1.0, 0, 0), ("hovers", 0, .5, 0, -7)],
    "ab_Lumen_1": [("mechconfirm", .11, 1.3, 0, 0), ("marimbadown", 0, .9, .1, -6)],
    "ab_Lumen_2": [("bowl", .18, 2.6, 0, 0), ("bellgliss", 0, 1.2, .3, -5)],
    # Volt (shock): Chain Lightning, Blink, Overcharge
    "ab_Volt_0": [("sting", .5, .87, 0, 0), ("emo61", 0, .4, .1, -4)],
    "ab_Volt_1": [("thinhigh", .03, .15, 0, 0), ("sfglitch", 0, .5, .02, -4), ("brglitch", 0, .4, .1, -7)],
    "ab_Volt_2": [("warble", 0, .86, 0, -3), ("hitech", .12, 1.1, .5, 0)],
    # Titan (earth): Ground Pound, Earth Wall, Meteor Hammer (its landing keeps 'slam')
    "ab_Titan_0": [("pianosmash", .06, .89, .18, -2), ("debris11", .02, 1.2, .2, 0)],
    "ab_Titan_1": [("fence", .04, 1.4, 0, 0), ("rocks", .5, 1.0, .1, -9)],
    "ab_Titan_2": [("buffet", .4, 1.4, 0, 0), ("impact11", 0, 1.6, 1.15, -3)],
    # Shade (dark): Shadow Step, Curse, Reaper (payoff at .6 s)
    "ab_Shade_0": [("vacuum", .15, .8, 0, 0), ("hiss", 0, .6, .1, -9)],
    "ab_Shade_1": [("robotf", .44, 1.4, 0, 0), ("synthdelay", .28, 1.0, .1, -7)],
    "ab_Shade_2": [("horror", .09, .8, 0, 0), ("darkspell", 0, 1.0, .5, -2), ("explosive", 0, 1.0, .6, -3)],
    # Hawk (bow): Volley, Mark, Rain of Arrows (3 s)
    "ab_Hawk_0": [("hawkarrow", .14, .9, 0, 0), ("hawkarrow", .14, .9, .07, -4), ("hawkarrow", .14, .9, .15, -7)],
    "ab_Hawk_1": [("marimbatone", 0, .32, 0, 0), ("lockon", 0, .4, .05, -2)],
    "ab_Hawk_2": [("nock", 2.13, .6, 0, 0), ("magicair", .3, 1.3, .3, -4), ("hawkarrow", .3, .7, .6, -6), ("hawkarrow", .3, .7, .95, -8)],
    # Echo (sound): Power Chord, Anthem, Encore
    "ab_Echo_0": [("gproc", 0, 1.4, 0, 0), ("wobble", 0, .8, 0, -7)],
    "ab_Echo_1": [("gswell", .02, 2.2, 0, 0)],
    "ab_Echo_2": [("bellgliss", 0, 1.3, 0, 0), ("ghit", 0, 1.5, .9, -3)],
    # Rivet (gadgets): Turret, Rocket, Orbital Strike (beam lands at 1 s)
    "ab_Rivet_0": [("calc", 0, 1.0, 0, -2), ("drawer", 0, .45, .5, 0)],
    "ab_Rivet_1": [("boomcrackle", 0, .75, 0, 0), ("powerwhoosh", .05, .9, .05, -5)],
    "ab_Rivet_2": [("sonar", .03, 1.0, 0, 0), ("metalcrash", 0, 1.5, 1.0, 0), ("explosive", 0, 1.2, 1.0, -3)],
    # Zen (monk): Flurry, Chi Transfer, Hundred Palms (fin at 2 s)
    "ab_Zen_0": [("whir", 0, .25, 0, 0), ("whir", 0, .25, .15, -2), ("whir", 0, .25, .3, -4)],
    "ab_Zen_1": [("abstract", .35, 1.2, 0, 0)],
    "ab_Zen_2": [("heart", 0, 1.8, 0, -2), ("angry", 0, 1.2, 1.95, 0)],
    # Thorn (nature): Vine Root, Regrowth, Ancient Treant
    "ab_Thorn_0": [("snap", .03, 1.0, 0, 0), ("organic", .01, 1.0, 0, -7)],
    "ab_Thorn_1": [("organic", .01, 1.6, 0, 0), ("icebuff", 0, .9, .2, -7)],
    "ab_Thorn_2": [("bass", .02, 1.35, 0, 0), ("woodsplit", 0, 1.2, .4, -1), ("ground", .03, 1.2, .5, -6)],
    # Tempo (time): Slow Field, Rewind, Time Stop
    "ab_Tempo_0": [("clock", 1.0, 1.6, 0, 0)],
    "ab_Tempo_1": [("reverse", .02, 1.8, 0, 0)],
    "ab_Tempo_2": [("flanger", .09, 1.8, 0, 0), ("mallet", 0, .43, 1.6, 0)],
    # Star (cosmic): Comet, Gravity Lift, Supernova (payoff at 1 s)
    "ab_Star_0": [("iftrans", .03, 1.0, 0, 0)],
    "ab_Star_1": [("sfmove", .04, .69, 0, 0), ("synthdelay", .28, 1.2, .1, -7)],
    "ab_Star_2": [("cne76", 1.0, 1.2, 0, 0), ("cne87", .96, 2.2, .9, 0)],
    # Kage (ninja): Shuriken Fan, Smoke Bomb, Shadow Clones
    "ab_Kage_0": [("fswipe", .03, .32, 0, 0), ("fswipe", .03, .32, .08, -3), ("fswipe", .03, .32, .16, -6)],
    "ab_Kage_1": [("trans05", .05, 1.0, 0, 0)],
    "ab_Kage_2": [("whooshhit", .91, 2.0, 0, 0)],
    # Valor (paladin): Holy Strike, Guardian Link, Judgment (ray lands at .6 s)
    "ab_Valor_0": [("bat", 2.36, .37, .1, -2), ("bulbul", .01, 1.2, .1, 0)],
    "ab_Valor_1": [("chain", .42, .96, 0, 0), ("gleam", 0, .9, .1, -8)],
    "ab_Valor_2": [("tonehit", .04, 2.6, 0, 0), ("chime", 0, 1.2, .6, -5)],
    # Brew (acid): Acid Flask, Elixir, Catalyst (detonates at .5 s)
    "ab_Brew_0": [("bottle", 0, 1.2, .15, 0), ("gurgle", .02, .8, .3, -5)],
    "ab_Brew_1": [("plops", 0, .4, 0, 0), ("fn118", 0, .47, .05, -7)],
    "ab_Brew_2": [("exc18", .01, .7, 0, 0), ("decimated", 0, 1.5, .5, -1)],
    # Rage (berserker): Cleave, Blood Rush, Rampage
    "ab_Rage_0": [("fleshrip", .07, .85, 0, 0)],
    "ab_Rage_1": [("watery", .04, .86, 0, 0), ("wound", 0, .29, .05, -3)],
    "ab_Rage_2": [("warble", 1.21, 1.2, 0, -4), ("beastsmall", .24, 1.8, .1, 0)],
    # Doodle (stickman): Flip Kick, Tag Team, Scribble Storm (fin at 2.2 s)
    "ab_Doodle_0": [("retro8", 0, .36, 0, 0), ("bat", 6.54, .33, .12, -4)],
    "ab_Doodle_1": [("coin", .04, .42, 0, 0)],
    "ab_Doodle_2": [("retro2", 0, 2.4, 0, -2), ("dramatic", 0, 1.0, 2.15, 0)],
    # Sketch (stickman): Draw Wall, Erase, Redraw
    "ab_Sketch_0": [("bend", .06, .9, 0, 0)],
    "ab_Sketch_1": [("tiny281", .03, 1.1, 0, 0), ("brglitch", 0, .6, .2, -6)],
    "ab_Sketch_2": [("scifiglit", .03, 1.6, 0, 0), ("marimbaupdown", .22, 1.4, .6, -4)],
}
for _k, _layers in ABILITIES.items():
    RECIPE[_k + "_1"] = [(A[a], at, ln, off, g) for a, at, ln, off, g in _layers]


# keys cut as seamless LOOPS: no fades; the cut reads LOOP_XF seconds more and crossfades that tail into the head (equal power),
# so sample N-1 runs into sample 0 without a click. view.js plays them with AudioBufferSourceNode.loop.
# The ambience beds also get LOOP_PAD seconds of their own start appended: the game loops between LOOP_PAD and LOOP_PAD + length (sfx.js BANK
# loopSec), so the few ms of padding an mp3 decoder adds cannot put a gap in the loop.
AMBIENCE = {"amb_town_1", "amb_arena_1"}
LOOPS = {"saw_run_1", "saw_whine_1", "saw_cut_1"} | AMBIENCE
LOOP_XF = 0.12
LOOP_PAD = 0.1   # played before the loop region; twice this is appended


def find_sources(src):
    by_name = {}
    for d in src:
        for ext in ("wav", "ogg"):
            for p in glob.glob(os.path.join(d, "**", "*." + ext), recursive=True):
                by_name.setdefault(os.path.basename(p), []).append(p)
    return by_name


def true_peak_db(y):
    up = resample_poly(y, 4, 1)
    return 20 * np.log10(np.abs(up).max() + 1e-12)


def cut(path, at, length, loop=False):
    x, sr = sf.read(path, always_2d=True, dtype="float64")
    m = x.mean(axis=1)
    if length is None:   # the whole file (the short Kenney one-shots)
        length = len(m) / sr - at
    a, b = int(at * sr), int((at + length + (LOOP_XF if loop else 0)) * sr)
    if b > len(m):
        raise SystemExit(f"cut {at}+{length}s runs past the end of {path} ({len(m) / sr:.2f}s)")
    y = m[a:b]
    if sr != SR:
        from math import gcd
        g = gcd(SR, sr)
        y = resample_poly(y, SR // g, sr // g)
    if loop:
        n, xf = int(round(length * SR)), int(round(LOOP_XF * SR))
        th = np.linspace(0, np.pi / 2, xf)
        head = y[:n].copy()
        head[:xf] = y[:xf] * np.sin(th) + y[n:n + xf] * np.cos(th)   # i=0 is the sample after N-1; at i=xf the head is itself
        return head
    n = len(y)
    fi = int(SR * 0.003)
    y[:fi] *= np.linspace(0, 1, fi)
    fo = int(n * 0.3)
    y[n - fo:] *= 0.5 * (1 + np.cos(np.linspace(0, np.pi, fo)))
    return y


MAX_LIMIT_DB = 9.0  # the most gain reduction the limiter may apply to a transient


def limiter(y, ceil_db, max_red_db=MAX_LIMIT_DB):
    """Peak limiter: 2 ms look-ahead (instant attack), 60 ms release, at most max_red_db of reduction."""
    from scipy.ndimage import minimum_filter1d
    ceil = 10 ** (ceil_db / 20)
    need = np.minimum(1.0, ceil / (np.abs(y) + 1e-12))
    need = np.maximum(need, 10 ** (-max_red_db / 20))
    la = int(0.002 * SR)
    env = minimum_filter1d(need, 2 * la + 1)
    a = 1 - np.exp(-1 / (0.06 * SR))
    g = np.empty_like(env); cur = 1.0
    for i, e in enumerate(env):
        cur = e if e < cur else cur + (e - cur) * a
        g[i] = cur
    return y * g


def loudness(meter, y):
    pad = np.concatenate([y, np.zeros(max(0, int(0.45 * SR) - len(y)))])  # the meter needs one 400 ms block
    v = meter.integrated_loudness(pad)
    if not np.isfinite(v):
        raise SystemExit("silent cut: loudness is not finite")
    return v


def normalise(y):
    """Gain to -16 LUFS, limit transients (up to MAX_LIMIT_DB) to hold -1 dBTP, repeat; any peak still over is trimmed."""
    meter = pyloudnorm.Meter(SR)
    src = y
    limited = False
    gain_db = 0.0
    for _ in range(4):
        gain_db += TARGET_LUFS - loudness(meter, y)
        y = src * 10 ** (gain_db / 20)
        if true_peak_db(y) > CEIL_DBTP - 0.3:
            y = limiter(y, CEIL_DBTP - 0.3)
            limited = True
        if abs(loudness(meter, y) - TARGET_LUFS) < 0.3:
            break
    tp = true_peak_db(y)
    if tp > CEIL_DBTP:
        y = y * 10 ** ((CEIL_DBTP - tp) / 20)
    return y, loudness(meter, y), true_peak_db(y), limited


def mp3(y):
    enc = lameenc.Encoder()
    enc.set_bit_rate(48)
    enc.set_in_sample_rate(SR)
    enc.set_channels(1)
    enc.set_quality(2)
    pcm = (np.clip(y, -1, 1) * 32767).astype("<i2").tobytes()
    return enc.encode(pcm) + enc.flush()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", nargs="+", default=["D:/_sonniss/raw", "D:/_hrec_dl"], help="folders searched for the source files")
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "..", "sfx"))
    ap.add_argument("--only", nargs="*", default=None, help="write the audio of these keys only (SOURCES.md is still written whole); "
                    "re-encoding every file changes their bytes for nothing")
    a = ap.parse_args()
    out = os.path.abspath(a.out)
    os.makedirs(out, exist_ok=True)
    srcs = find_sources(a.src)
    rows = []
    for name, spec in RECIPE.items():
        layers = spec if isinstance(spec, list) else [(spec[0], spec[1], spec[2], 0.0, 0.0)]
        parts, prov = [], []
        for src, at, length, off, gain_db in layers:
            hits = srcs.get(src, [])
            if len(hits) != 1:
                raise SystemExit(f"{name}: source {src!r} found {len(hits)} times under {a.src}")
            y = cut(hits[0], at, length, name in LOOPS)
            parts.append((int(off * SR), y * 10 ** (gain_db / 20)))
            root = next(d for d in a.src if os.path.abspath(hits[0]).startswith(os.path.abspath(d) + os.sep))
            rel = os.path.relpath(hits[0], root).replace(os.sep, "/").replace("|", "/")
            if hits[0].endswith(".ogg"):
                rel = "Kenney - Casino Audio (CC0)/" + os.path.basename(rel)
            prov.append(f"{rel} [{at:.2f} + {len(y) / SR if length is None else length:.2f}]" + (f" at +{off:.2f} s, {gain_db:+.0f} dB" if len(layers) > 1 else ""))
        mix = np.zeros(max(o + len(y) for o, y in parts))
        for o, y in parts:
            mix[o:o + len(y)] += y
        y, lufs, tp, limited = normalise(mix)
        if name in AMBIENCE:
            y = np.concatenate([y, y[:int(round(2 * LOOP_PAD * SR))]])
        if a.only is None or name in a.only:
            # in blocks: libsndfile's Vorbis encoder crashes the process on a long single write (seen with the 28 s ambiences)
            with sf.SoundFile(os.path.join(out, name + ".ogg"), "w", SR, 1, format="OGG", subtype="VORBIS", compression_level=0.55) as o:
                for k in range(0, len(y), 16384):
                    o.write(y[k:k + 16384].astype("float32"))
            open(os.path.join(out, name + ".mp3"), "wb").write(mp3(y))
        rows.append((name, "<br>".join(prov) + (" (seamless loop)" if name in LOOPS else ""), len(y) / SR, lufs, tp, limited))
        print(f"{name:16s} {lufs:6.1f} LUFS {tp:5.1f} dBTP{' (peak-limited)' if limited else ''}")
    with open(os.path.join(out, "SOURCES.md"), "w", encoding="utf-8") as f:
        f.write("# Sound sources (internal provenance)\n\n")
        f.write("Every file here but card_deal_* and chip_* is cut from sounds in the Sonniss #GameAudioGDC 2019 bundle "
                "(official mirror listed on sonniss.com/gameaudiogdc, ftpmirror.your.org/pub/misc/sonniss2019/). "
                "Licence: the bundle's License.pdf, royalty-free for commercial games, no attribution required; "
                "the sounds may not be sold or redistributed as is (for example as a sound library). "
                "card_deal_* and chip_* are from Kenney's Casino Audio 1.1 (https://kenney.nl/assets/casino-audio), CC0.\n\n")
        f.write("Built by `void-titan/polish/tools/sfx_build.py`: mono, 44.1 kHz, -16 LUFS integrated, peak under -1 dBTP "
                "(transients pass a look-ahead limiter with at most 9 dB of reduction; a cut that still peaks over is turned down, so it reads quieter than -16). "
                "The ab_<Hero>_<slot> files are layered composites, one per hero special (UC-SBF12). "
                "Each name has a .ogg (Vorbis) and a .mp3 (Safari).\n\n")
        f.write("What is heard is more than these files: `takes.js` plays them with other pitches and EQ filters and layers one under another "
                "at play time (both licences allow editing and layering in a game). The coin toss, shop, town-step and station sounds "
                "are these recordings too, at another pitch (sfx.js BANK `from`). The boss music (`music.js`) is synthesized "
                "in the browser.\n\n")
        f.write("| game file | bundle part / publisher pack / source file [cut start + length s] | length (s) | LUFS | dBTP |\n|---|---|---|---|---|\n")
        for name, prov, dur, lufs, tp, limited in rows:
            f.write(f"| {name} | {prov} | {dur:.2f} | {lufs:.1f} | {tp:.1f}{' limited' if limited else ''} |\n")
    print(len(rows), "files written to", out)


if __name__ == "__main__":
    main()
