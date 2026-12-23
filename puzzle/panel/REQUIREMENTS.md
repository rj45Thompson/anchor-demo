# Pop Stack: requirements (mechanics-only; original names/art)
Prior art read: Tetris Attack / Panel de Pon, Puzzle League, Dr. Mario-style garbage, Puyo chain rules. Each rule has a test id in core.test.mjs.
## Rules (checklist, test = REQ id)
- [x] REQ-SWAP-01..03 swap adjacent blocks (incl. into empty, then fall); no swap of two empties or the preview row
- [x] REQ-MATCH-01..03 3+ in line clears; 2 do not; the rising row never matches
- [x] REQ-COMBO-01 4+ cleared at once sends a rock bar width n-1 (3 clears send none)
- [x] REQ-CHAIN-01 a match made by blocks falling after a clear is chain 2+; sends a 6-wide bar, height chain*(chain-1)/2 (1, 3, 6, 10: a chain pays clearly more than single pops)
- [x] REQ-GARB-01..03 rocks drop from the top, settle, and break (bottom row to blocks) when a clear touches them
- [x] REQ-RISE-01..03 stack rises and adds a row; RAISE speeds it; rise pauses while clearing
- [x] REQ-LOSE-01 block pushed past the top loses; REQ-SPEED-01 speed ramps with time
- [x] REQ-MP-01..02 2-4 players free-for-all: attacks go to the next living rival; last alive wins
- [x] REQ-AI-01..02 AI finds swaps; 5 skill levels (reaction 26..5 ticks); REQ-DET-01 same seed, same game
- [ ] UI-01 phone portrait + landscape fit, no overflow; 4 boards split view
- [ ] UI-02 touch: drag a block sideways swaps; RAISE button; keyboard P1/P2; phones as pads (4 seats)
- [ ] UI-03 live page loads with 0 console errors
## Design rows (sources)
- design-1: pause the rise while a chain resolves, so chains reward skill (Panel de Pon / Puzzle League stop-time).
- design-2: chains send tall 6-wide bars, big combos send narrow bars (Puzzle League garbage sizing).
- design-3: rival skill = reaction delay, not cheating, so it feels fair (Puyo-style CPU tiers).
## Art bar (RJ 12-21: AAA, Tripo models)
Tripo fighters and block sets requested through Lobby Master; until they land, code-made voxel art. No AI-slop look: no gradients/pills/emoji, consistent flat voxel palette.
