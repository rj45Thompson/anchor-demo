# What the best fighting and brawling games need, and where Suds & Thunder stands (RJ 12-22)

Prior art read: Street Fighter II / 6, Streets of Rage 4 (Sega Retro systems page, Prima guide), Final Fight, Tekken 8 input buffer notes, Guilty Gear style gatling chains, and the
design write-ups on input buffering and cancels (Game Developer, "What Makes Fighting Games Feel Smooth", frame-data pattern articles). Copied: nothing. Ideas only.

Status: DONE = in the game and tested | PART = partly | TODO = still to build.

| # | Requirement (source) | Status | Where / test |
|---|---|---|---|
| 1 | One clear facing rule: the blow goes where the body faces, and the body faces the foe (all) | DONE | `aim()` in core.js; tests/faceall.mjs, brisket.mjs, brisket_touch.py |
| 2 | Models are 3D, so they turn smoothly and aim into the street's depth, not snap side-on (RJ) | DONE | `yawFor()` in view.js; frames in suds-feel/pad_and_3d_turn.png |
| 3 | Six-button arcade layout: light / medium / heavy punch over light / medium / heavy kick (Street Fighter) | DONE | pad in index.html/style.css; `data-move` buttons |
| 4 | A short input buffer, the same for every move (fighting-game design notes) | DONE | 0.18 s buffer in act() |
| 5 | Hit-stop that scales with the blow: 30 / 45 / 60 / 90 ms (all) | DONE | core.js damage(); tests/feelseq.py |
| 6 | Chain cancels: a landed light blow may be cancelled into a stronger one (gatling / SF Alpha chains) | DONE | core.js act(); tests/cancel.mjs |
| 7 | Combo damage scaling, so a long juggle cannot be the only plan (SF6, juggle points) | DONE | core.js damage(); tests/cancel.mjs |
| 8 | Juggle limit (SF flip-out, SoR4) | DONE | 3 juggles then they are safe |
| 9 | Wake-up invincibility after a knockdown (all) | DONE | getup inv |
| 10 | Light, medium and heavy are readable by speed, reach and result (frame-data patterns) | PART | jab 0.27 s / hook 0.50 s / upper launches; heavy kick knocks down. Reach table TODO |
| 11 | A defensive option that is not just blocking: invincible defensive special (SoR4) | TODO | special with no stick = defensive |
| 12 | Special costs health that can be won back by hitting (SoR4) | DONE | grey health |
| 13 | Throws beat blocks, grab breaks (SF) | PART | grab and throw exist; no tech |
| 14 | Block: hold back / hold block, small chip damage, a parry window (SF third strike idea) | DONE | block 12% chip, parry in the first 0.3 s |
| 15 | Enemies telegraph: a wind-up sound and pose before a big move (SoR4 boss tells) | PART | boss wind-up growl; poses TODO |
| 16 | Walls: enemies bounce off the edge and can be juggled (SoR4) | DONE | edge bounce |
| 17 | Jump: low, committed, with a recovery (Final Fight) | DONE | JUMP table, 0.77 m peak |
| 18 | Sidestep into depth (Tekken 3D) | PART | the street has depth; no dodge button |
| 19 | Crowd control: a spin or screen-wide move (SoR4 star) | DONE | whirlwind, ground breaker |
| 20 | Feedback: sparks, shake, sound variation, slow-mo finisher (all) | DONE | juice pass |

Burn-down order: 6, 7, 11, 10, 13, 15, 18.
