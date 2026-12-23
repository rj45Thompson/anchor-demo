// The kit's public surface. Browser: createGame. Node: import { play, playMany } from './sim.js' (never touches the DOM).
export { createGame } from './game.js';
export { newMatch, stepMatch, scoresOf, winnersOf, FIXED_DT } from './match.js';
export { mulberry32 } from './rng.js';
export { readQuery } from './short.js';
export { makeCountIn } from './countin.js';
export { helpLine } from './help.js';
