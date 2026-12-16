# Saltwater Slam: polish list

Procedure: `C:/Users/r_jay/.claude/games-polish/volley-build-loop.md`. Design: `DESIGN.md`.

## NEXT
1. More players from the same pipeline: the cup opponents all wear the same two faces; add 2-4 more voxel kids in Meshy (about 44 credits each) so teams have their own. Credits are shared by all games: tell the games producer before spending.
2. The hint line (K TO JUMP, BLUE BUOY TO JUMP) draws on top of the big scoreboard digits on PC and phone landscape; move it where it can be read.
3. The ball is hard to pick out in front of the crowd and the scoreboard; give it an ink outline or a light rim.
4. Phone landscape: the two buoys cover the player standing deep on the right; make them smaller or more see-through while nobody touches them.
5. The arcade cabinet's attract picture still shows the old round-headed players; redraw it with the voxel kids.
6. A court per tournament round (beach, city rooftop, pier at sunset, night boardwalk), all voxel.
7. A serve aim cue: show where the serve will land while the toss is up.
8. Spike replay: half a second of slow motion with a low camera on a SUPER SLAM that scores.
9. Touch team picker: the first tap on a team should show its stats, a second tap picks it; today one tap picks blind.
10. A "MINE!" press to take the ball when the computer teammate owns it.
11. Play a full cup and tune the five opponent skills (round 1 should be winnable by a first-time player).
12. The kids' baked normal map shows dark seams on hair and shirts up close; try the material without it and compare frames.

## DONE
- Slices 1-4 (6bb7e72): bump/set/spike with shadow and landing ring, 2-on-2 with scoring and serves, super slam, blocks, dives.
- Slices 5-7 (6aa4072): team pick and the Saltwater Cup, couch 2 players, music, teammates keep personal space.
- RJ's voxel redo: Meshy voxel kids rigged and posed, voxel beach and crowd, scrolling camera, scoreboard behind the net, POINT card, floatier passes.
- Upright phone camera (623854bc): higher and closer, the court fills the middle of the screen.

## WAITING ON RJ

## FOR OTHER LANES
- Lobby lane: front-page card and `thumbs/` picture for Saltwater Slam (`/volley/`).

## MESHY
12-16, 194 of about 300 credits: 6 images at 9 (two muscle drafts, one flat draft, voxel boy, voxel girl with a ball, voxel girl clean) = 54;
4 image-to-3D at 35 (muscle boy, unused; voxel boy; voxel girl with a ball, unused; voxel girl clean) = 140; remesh and rigging 0.

## TICK LOG
- 2026-12-16 tick 1: upright phone camera raised and zoomed. Checked: unit tests, play.py on PC, phone and upright, before and after frames. Not checked: a real phone. Skipped row 1 (new kids) because it spends shared Meshy credits and waits for the producer.
