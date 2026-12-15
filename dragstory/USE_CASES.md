# Night Quarter: a drag race story

## Use case UC-DS: climb the night ladder
Actor: a player (desktop or phone). Goal: race up five rivals and finish the story.

1. Open the game -> the title slide offers New story, or Continue when a save exists.
2. Read a dialogue slide -> speaker's name, their car and the line, typed out; a click, tap or Space finishes the line, then moves on.
3. Choose a reply where one is offered -> two or three replies; the rival answers the one picked.
4. Race -> the drag strip opens with the chapter's car and rival; the result returns to the story.
5. Win -> the rival concedes, a new car may unlock, progress is saved.
6. Lose or foul -> the rival gloats, Rematch starts the same race.
7. Finish chapter five -> an ending slide with the best time of each chapter.

Alternates:
- A1 (step 2) Skip -> jump to the next choice or race. Log -> every line so far.
- A2 (step 4) Back to the story without finishing -> the race slide again.
- A3 (step 4) AUTO drove the run -> it does not count as a win.
- A4 (step 1) No saved story or an unreadable save -> New story only, and the reason shown.

Requirements (each links only to a step):
- DS-R1 (2) Text slides, no synthetic system voice.
- DS-R2 (4) Only cars whose model is clean and whose wheels turn: Ghost, Wraith, i8.
- DS-R3 (4,5) The run is the page's own physics; the story only reads its result.
- DS-R4 (5) The ladder gets harder: each rival leaves sooner or drives a quicker car.
- DS-R5 (7) Model authors are credited (CC BY 4.0).

## Prior art
- CSR Racing: tiers, each ended by a boss, quicker cars as you go (https://en.wikipedia.org/wiki/CSR_Racing).
- BioWare's dialogue wheel: a few replies, each with a tone.
- Visual novel convention: nameplate, typed text, advance, skip, log.
