# Word Wheel: requirements (mechanics-only; original names/art)
Prior art: Wordscapes / WordWhizzle (swipe wheel fills crossword, bonus words, hints), Words with Friends race feel. Word list: Princeton WordNet 3.0 (permissive licence), proper nouns and a profanity/slur blocklist removed.
- [x] W-LIST-01 licence recorded in the data; blocked words absent
- [x] W-LEVEL-01 6-10 crossword words, all formable from the 6 (or 7) letter wheel
- [x] W-LEVEL-02 crossing letters agree, no stray adjacent runs; W-LEVEL-03 deterministic by seed; W-LEVEL-04 7-letter wheels
- [x] W-SUBMIT-01 crossword word scores 10/letter, claimed by the first finder; duplicates refused
- [x] W-SUBMIT-02 bonus words (valid, not on the board) score 5 once; junk and off-wheel letters refused
- [x] W-HINT-01 hint reveals one letter (costs 5), never the whole word
- [x] W-RACE-01 2-4 players race one board; game ends when every word is found; top score wins
- [x] W-AI-01 AI racers find words over time; 5 skill levels
- [x] W-UI: swipe wheel + keyboard, mix, hint, 3D tiles, racers with spells (checked at phone size)
- [ ] W-PHONES: each extra human on their own phone (needs a text/wheel phone page, not the gamepad layout)
## Design rows
- design-1 swipe-through-letters wheel with a drawn trail (Wordscapes).
- design-2 shared board, first finder claims the word (race), bonus words are private points.
- design-3 hints cost points so racing stays fair.
- [x] W-LIST-02 everyday words (plurals, -s/-ed/-ing/-er/-est, irregular forms, small words) are accepted as bonus words; blocked words absent; tests/words_everyday.mjs (434 words laid from real wheels, 50 nonsense strings refused). Rebuild: tools/extend_list.mjs
