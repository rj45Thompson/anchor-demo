// The school: the second room of the arcade (RJ 12-15). Machines you walk up to, like the hall's, but each one is a way to see inside a
// language model, or a game shown beside its own logic. The room is the hall's code with this list (places.js picks it when the page says
// window.ARCADE_ROOM = 'school'). Every url is a page of this site that is not edited here; about is the one line said on the prompt.
// The Blueprint machine stands up front, in the middle, bigger than the others, where Boss Ripper stands in the hall.
export const SCHOOL = [
  {id: 'blueprint', released: '2026-12-15', title: 'BLUEPRINT', url: '../shatterbelt/blueprint.html', keepEsc: true, color: 0x59a7ff, body: 0x0d2a4a,
   about: "Watch a game's own code light up as it runs."},
  // Minebot moved here from the hall (RJ 12-16 "put that time I asteroid game to the lab"): old cabinet links come here too
  {id: 'minebot', released: '2026-12-15', title: 'PROGRAM AN AI TO MINE AN ASTEROID', sign: 'MINEBOT', url: '../minebot/', keepEsc: true, color: 0xffd166, body: 0x2a2010,
   about: 'Teach a robot to mine, then keep its base standing.'},
  {id: 'headhunt', released: '2026-12-01', title: 'HEAD HUNT', url: '../school/lessons/headhunt/', keepEsc: true, color: 0xf59e0b, body: 0x3a2a10,
   about: 'Catch an AI peeking back at an earlier word.'},
  {id: 'gatefly', released: '2026-11-28', title: 'GATE FLY', url: '../school/lessons/gatefly/', keepEsc: true, color: 0x34d399, body: 0x0b3a2c,
   about: 'A brain made of switches. Flip two and it plays.'},
  {id: 'vecscope', released: '2026-11-24', title: 'VECSCOPE', url: '../school/lessons/vecscope/', keepEsc: true, color: 0xa78bfa, body: 0x24184a,
   about: 'How does an AI know a kitten is like a puppy?'},
  {id: 'priorgpt', released: '2026-11-20', title: 'PRIORGPT', url: '../school/lessons/priorgpt/', keepEsc: true, color: 0xf472b6, body: 0x3a1230,
   about: 'Can you guess the next word better than it can?'},
  {id: 'engine', released: '2026-11-12', title: 'KNOWLEDGE ENGINE', url: '../school/lessons/engine/', keepEsc: true, color: 0x22d3ee, body: 0x0b3340,
   about: 'Snap two facts together to answer the question.'},
  {id: 'arena', released: '2026-11-08', title: 'AGENT ARENA', url: '../school/lessons/arena/', keepEsc: true, color: 0xfb7185, body: 0x3a1420,
   about: 'Give a robot one rule. Does it reach the flag?'},
  {id: 'fly', released: '2026-11-04', title: 'LOOP FLY', url: '../school/lessons/fly/', keepEsc: true, color: 0xfacc15, body: 0x3a3208,
   about: 'Find the untested promise before a player does.'},
  {id: 'snipershot', released: '2026-10-30', title: 'SNIPERSHOT', url: '../school/lessons/snipershot/', keepEsc: true, color: 0x94a3b8, body: 0x1f2937,
   about: 'Pick the cheapest move that still works.'},
];
// the sign on the wall and the card at the door: plain words, what is known, what is not, what is here
export const INTRO = {
  title: 'WELCOME TO THE MAD SCIENTIST LAB FOR WORLD DOMINATION',
  known: 'A chatbot writes by guessing the next token (a word, or a chunk of one), over and over. We know how to teach a computer that.',
  unknown: 'We do not know what it is thinking while it does it. It is a young science: even the people who build these cannot explain them yet.',
  here: 'Machines you can play with. Each one gives you a tiny challenge first, then lets you peek inside real AI.',
};
export const BOARD = ['READ ME', 'AI guesses the next word', 'Nobody knows what it thinks', 'Pick a machine and play'];
