# Gem Brawl: requirements (mechanics-only; original names/art)
Prior art: Super Puzzle Fighter II Turbo (gem pairs, crash gems, power gems, counter gems), Puyo Puyo (chains, offset), Puzzle League (garbage sizing). Test ids in core.test.mjs.
- [x] F-PIECE-01 pairs of gems fall; left/right/rotate; blocked moves refused; hard drop locks at once
- [x] F-GRAV-01 after locking, unsupported gems settle
- [x] F-CRASH-01 a crash gem touching a same-colour gem clears that colour group, flood-filled; crash gems of other colours stay
- [x] F-POWER-01 same-colour 2x2+ blocks merge into a power gem; clearing one gives bonus damage by area
- [x] F-CHAIN-01 clears made by falling gems after a clear multiply damage by chain count
- [x] F-SEND-01 6 damage = one row of counter gems; remainder carries over
- [x] F-OFFSET-01 outgoing damage first cancels the sender's pending incoming
- [x] F-COUNTER-01 counter gems tick down once per piece, become normal gems at 0, and break when a clear touches them
- [x] F-LOSE-01 spawn blocked = lose; last alive wins (FFA 2-4, attacks hit next living rival)
- [x] F-SPEED-01 fall speed ramps with pieces dropped
- [x] F-AI-01/02 AI places pieces to set up crash clears; 5 skill levels; deterministic by seed
- [ ] F-UI: 4-up + portrait verified; phones-as-pads untested with a real phone
- [ ] F-VFX: v1 named spells (orb/beam/rain) shipped; next baked sprite-sheet VFX + Tripo fighters
## Design rows
- design-1 crash gems are the skill tool: place them to detonate whole colour groups (SPF2T).
- design-2 power gems reward building rectangles over quick matches (SPF2T).
- design-3 counter gems with a visible countdown give the receiver a fair clock (SPF2T).
