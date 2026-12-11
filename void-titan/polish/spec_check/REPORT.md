# Spec check: BossRipperPro sim (UC-SBF22, RJ 12-10 asks)

Spec: `../SPEC.txt`. Code: `../..`. Target: `game`.

8 rules, 8 suspects: 0 PROVEN, 0 ERROR, 0 TIMEOUT, 0 REFUSED, 8 DROPPED.

Only PROVEN is a fault: its repro's own assertion failed on the shipped code. Everything else is listed so an unproven suspect is never read as a finding.

## DROPPED (8)

### S1_voice_gender: A hero's voice gender may not match the hero's pronouns in the story

- Rule R1 (1), spec line 4: "unique male vs female is important to match"
- Code: `D:/code/anchor-demo-polish/void-titan/voices.js:5`
- Observed: every assertion held
- Reproduce: `py "D:\code\Tami\.opus-tools\closed_loop_lite\spec_check.py" prove "D:\code\anchor-demo-polish\void-titan\polish\spec_check" --only S1_voice_gender`
- Repro: `repros/S1_voice_gender.py` (0.45 s)

### S2_three_weights: The light, medium and heavy buttons may not start three different attacks

- Rule R2 (1), spec line 4: "a toggle for light medium and heavy attacks"
- Code: `D:/code/anchor-demo-polish/void-titan/sim.js:638`
- Observed: every assertion held
- Reproduce: `py "D:\code\Tami\.opus-tools\closed_loop_lite\spec_check.py" prove "D:\code\anchor-demo-polish\void-titan\polish\spec_check" --only S2_three_weights`
- Repro: `repros/S2_three_weights.py` (0.5 s)

### S3_light_quickest: A light attack may start no faster than a medium or a heavy for some hero

- Rule R3 (1), spec line 4: "Light attacks are quick"
- Code: `D:/code/anchor-demo-polish/void-titan/sim.js:638`
- Observed: every assertion held
- Reproduce: `py "D:\code\Tami\.opus-tools\closed_loop_lite\spec_check.py" prove "D:\code\anchor-demo-polish\void-titan\polish\spec_check" --only S3_light_quickest`
- Repro: `repros/S3_light_quickest.py` (0.51 s)

### S4_press_kept: A heavy pressed late in a swing may be lost instead of coming out when the swing ends

- Rule R4 (1), spec line 4: "really fast control"
- Code: `D:/code/anchor-demo-polish/void-titan/sim.js:671`
- Observed: every assertion held
- Reproduce: `py "D:\code\Tami\.opus-tools\closed_loop_lite\spec_check.py" prove "D:\code\anchor-demo-polish\void-titan\polish\spec_check" --only S4_press_kept`
- Repro: `repros/S4_press_kept.py` (0.48 s)

### S5_minions_come: The boss's Brood may spawn no minions

- Rule R5 (2), spec line 7: "there can be minions that fire out"
- Code: `D:/code/anchor-demo-polish/void-titan/sim.js:370`
- Observed: every assertion held
- Reproduce: `py "D:\code\Tami\.opus-tools\closed_loop_lite\spec_check.py" prove "D:\code\anchor-demo-polish\void-titan\polish\spec_check" --only S5_minions_come`
- Repro: `repros/S5_minions_come.py` (0.43 s)

### S6_guard_blocks_heavy: A heavy may still land on the boss while a guarding minion stands next to the hero

- Rule R6 (2), spec line 7: "which he'll block heavy attacks"
- Code: `D:/code/anchor-demo-polish/void-titan/sim.js:678`
- Observed: every assertion held
- Reproduce: `py "D:\code\Tami\.opus-tools\closed_loop_lite\spec_check.py" prove "D:\code\anchor-demo-polish\void-titan\polish\spec_check" --only S6_guard_blocks_heavy`
- Repro: `repros/S6_guard_blocks_heavy.py` (0.45 s)

### S7_duo_needs_two: Two heroes' heavies together may pay no more than one hero's

- Rule R7 (2), spec line 7: "Let's focus on team work a bit more"
- Code: `D:/code/anchor-demo-polish/void-titan/sim.js:208`
- Observed: every assertion held
- Reproduce: `py "D:\code\Tami\.opus-tools\closed_loop_lite\spec_check.py" prove "D:\code\anchor-demo-polish\void-titan\polish\spec_check" --only S7_duo_needs_two`
- Repro: `repros/S7_duo_needs_two.py` (0.53 s)

### S8_platform_drop: A hero may not land on a platform from a jump, or Down may not drop through it

- Rule R8 (3), spec line 10: "update the playfields"
- Code: `D:/code/anchor-demo-polish/void-titan/sim.js:700`
- Observed: every assertion held
- Reproduce: `py "D:\code\Tami\.opus-tools\closed_loop_lite\spec_check.py" prove "D:\code\anchor-demo-polish\void-titan\polish\spec_check" --only S8_platform_drop`
- Repro: `repros/S8_platform_drop.py` (0.54 s)
