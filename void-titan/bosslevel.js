// UC-SBF30 1: the boss's five damage levels, by the fraction of health left (pure: no three, so node tests read the same table).
// Level 0 = whole; 1 below 80 %, 2 below 60 %, 3 below 40 %, 4 below 20 %, 5 below 10 %. bossblood.js draws them; gore.js leaks by them.
export const LEVELS = [.8, .6, .4, .2, .1];
export const levelOf = (f) => LEVELS.reduce((n, t) => n + (f < t ? 1 : 0), 0);
