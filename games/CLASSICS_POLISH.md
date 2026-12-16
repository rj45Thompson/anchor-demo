# Classics polish list (not 2048)

## DOING

## NEXT
- [ ] back-on-menu - on a sideways phone the arcade's BACK button lies on top of the game's MENU button (Tyrian, 915x412) - you leave the game when you wanted its menu - done when the two do not overlap in Doom, Tyrian, Jazz and One Must Fall at 915x412
- [ ] doom-net-fields - Doom's mode dropdown and CODE box are still rounded browser controls between two plates - UI standard - done when both wear the VGA plates
- [ ] ui-plates-quake - Quake's start screen and touch buttons are rounded CSS - UI standard - done when they wear the same plates
- [ ] ui-plates-doommods - Doom Mods has its own stylesheet, not yet checked against the UI standard - done when its launcher and touch buttons are plates, frames on PC and phone
- [ ] weapon-label-tight - Jazz's WEAPON label runs to the edges of its plate on an upright phone - done when it has clear space inside the bevel
- [ ] upright-dead-space - upright, the DOS picture takes the top third and a third of the screen below it is empty - done when the picture or the controls use it

## DONE
- [x] ui-plates-dos - Doom, Tyrian, Jazz and One Must Fall had rounded translucent buttons and a round d-pad - now bevelled VGA plates with hover and pressed states and a drawn cross d-pad (games/dos/ui/)

## WAITING ON RJ

## FOR OTHER LANES
- arcade/fit.js: its BACK chip is a rounded preset and is placed over games' own top-left controls.

## TICK LOG
- 2026-12-16 first tick: ui-plates-dos. Checked: arcade.test.mjs; Doom start screen at 1280x720, Tyrian booted at 915x412, Jazz booted at 412x915, One Must Fall at 412x915; frames read. Not checked: a real phone, a full level, Doom netplay, Quake, Doom Mods.
