# Classics polish list (not 2048)

## DOING

## NEXT
- [ ] ui-plates-quake - Quake's start screen and touch buttons are rounded CSS - UI standard - done when they wear the same plates
- [ ] ui-plates-doommods - Doom Mods has its own stylesheet, not yet checked against the UI standard - done when its launcher and touch buttons are plates, frames on PC and phone
- [ ] upright-dead-space - upright, the DOS picture takes the top third and a third of the screen below it is empty - done when the picture or the controls use it
- [ ] tyrian-credit-strip - sideways, the shareware notice at the foot of Tyrian's title runs into the very bottom edge - done when the picture has a safe margin on a phone with a home bar
- [ ] sound-label-state - SOUND ON reads as a command and as a state - done when it is a speaker icon with a struck-through off state
- [ ] mode-no-arrow - Doom's Co-op / Deathmatch box no longer shows that it opens - done when it has a drawn chevron

## DONE
- [x] dr-how-to-start - on a phone each DOS game says how to get playing ("This is a demo. To play: MENU, then OK three times"), gone at the first MENU or OK; checks/labels.py plays it in all four
- [x] exit-full-orphan - sideways, EXIT FULL takes the whole row under MENU and OK; checks/labels.py fails if a menu key sits alone at half width
- [x] weapon-label-tight - touch button words keep clear of their plates in all four DOS games; games/dos/checks/labels.py measures it
- [x] doom-net-fields - Doom's mode dropdown and CODE box are recessed VGA fields between the plates, and the four controls stay on one line on an upright phone
- [x] back-on-menu - sideways, MENU and OK now start under the arcade's BACK button in Doom, Tyrian, Jazz and One Must Fall
- [x] ui-plates-dos - Doom, Tyrian, Jazz and One Must Fall had rounded translucent buttons and a round d-pad - now bevelled VGA plates with hover and pressed states and a drawn cross d-pad (games/dos/ui/)

## WAITING ON RJ

## FOR OTHER LANES
- arcade/fit.js: its BACK chip is a rounded preset and is placed over games' own top-left controls.

## TICK LOG
- 2026-12-16 first tick: ui-plates-dos. Checked: arcade.test.mjs; Doom start screen at 1280x720, Tyrian booted at 915x412, Jazz booted at 412x915, One Must Fall at 412x915; frames read. Not checked: a real phone, a full level, Doom netplay, Quake, Doom Mods.
- 2026-12-16 back-on-menu. Checked: arcade.test.mjs; all four DOS games booted at 915x412 with no touch control under BACK (measured), a Tyrian frame read. Not checked: a real phone.
- 2026-12-16 doom-net-fields. Checked: arcade.test.mjs; Doom's start screen at 1280x720 and 412x915 (computed styles and an upright frame). Not checked: hosting or joining a game, a real phone.
- 2026-12-16 weapon-label-tight. Checked: arcade.test.mjs, checks/labels.py (failed before in Doom, Jazz and One Must Fall; passes in all four, upright and sideways); an upright Jazz frame read. Not checked: a real phone.
- 2026-12-16 UPGRADE TICK (5th). Read the four ticks: all were things seen in a phone frame, and until the labels check nothing would have caught them coming back. Loop file now runs games/dos/checks/labels.py in its verify step; the check also measures the menu rows, which caught exit-full-orphan, fixed here. Checked: arcade.test.mjs, labels.py in four games at two sizes. Not checked: a real phone, Quake, Doom Mods.
- 2026-12-16 design review and its one row, dr-how-to-start. Checked: arcade.test.mjs, checks/labels.py in four games at two sizes. Not checked: following each line all the way into a level on a real phone.
