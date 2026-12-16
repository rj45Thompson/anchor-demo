# The School becomes a Mad Scientist's Lab

RJ, 2026-12-16: "the school in lobby should be mad scientist labs ... explain about it ... all layman as very easy as possible for teenagers. With links to maybe go deeper on interesting bits ... Make the demos interactable and see [so] they can get past a minor challenge like ftue type learning about the subject. Educationally explain why it's interesting and then the cool examples and demonstrations interactive games with it."

Rows are ticked off in [POLISH.md](POLISH.md).

## The look

Riveted iron walls, worn green lab tiles, acid-green and violet light. Two Tesla coils that spark in the back corners, benches of bubbling flasks down both sides, sagging cables, a chalkboard that teaches the one idea behind everything here ("the cat sat on the ___"), and a sign that says THE LAB. The room is drawn in `school/lab.js`; the hall does not load any of it on screen.

## The host

An original mad scientist (wild hair, goggles on the forehead, lab coat, gadget belt), made in Meshy and rigged. Stands left of the Blueprint machine, waves when you walk in, turns to the machine you are nearest and says its one-line "why it's cool". Not based on any character from another game.

## The shape of every lesson

1. WHY IT'S COOL: one or two short sentences and a picture. Words a 13-year-old knows.
2. TRY IT: one tiny challenge before any reading. Do one thing, see it work.
3. HOW IT WORKS: three to five short steps, each with something to poke.
4. COOL EXAMPLES: the demo itself.
5. GO DEEPER: two or three links, our own pages first.

Lessons live in `school/lessons/<id>/`; a machine opens its lesson, and the lesson opens the full demo.

## The lessons, easiest first

| # | Machine | Why it's cool, in one line | TRY IT |
|---|---|---|---|
| 1 | PriorGPT | A chatbot is a machine that guesses the next word, over and over | Beat the machine: pick the next word in 3 sentences, then see what it picked |
| 2 | Head Hunt | Inside, little parts each learn to look back at a certain kind of word | Tap the word that tells you who "she" is, then find the head that does the same |
| 3 | Knowledge Engine | You can answer questions with no AI brain at all, just facts and links | Connect two cards to answer "what is the capital of the country Paris is in?" |
| 4 | Agent Arena | An agent is a loop: look, decide, act, look again | Give the agent one rule so it reaches the flag |
| 5 | Blueprint | A game is a pile of small functions calling each other, and you can watch them | Make one box light up by jumping |
| 6 | Gate Fly | A net that plays a game is made of yes/no switches | Flip two switches so the paddle catches the ball |
| 7 | VecScope | Words become arrows, and similar words point the same way | Drag an arrow to where "kitten" belongs |
| 8 | Loop Fly | You can draw what the software should do, and check every line against it | Find the one test that has no requirement |
| 9 | Snipershot | A hard problem is a tree of choices, and some are much cheaper | Pick the cheapest path to the answer in 3 taps |
