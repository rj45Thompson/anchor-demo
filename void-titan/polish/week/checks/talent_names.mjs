// talents are named for this world, not for an office
import {talentList} from '../../../moba.js';
const jokes = ['Regional Manager', 'Cardio', 'Hustle', 'Email', 'Synergy', 'Buyout', 'Main Character', 'Crunch Time', 'Parachute', 'Malpractice', 'Second Opinion', 'Free Samples', 'Bedside', 'Passive-Aggressive', 'Trauma', 'Hold My Beer', 'Hot Take', 'Thinking was never', 'No raise', 'camera loves', 'Leverage', 'Mostly wrong'];
const bad = talentList().filter((t) => jokes.some((j) => (t.n + ' ' + t.d).includes(j))).map((t) => t.n);
console.log((bad.length ? 'FAIL ' : 'ok   ') + `${bad.length} office-joke talents ${bad.slice(0, 5).join(', ')}`); process.exit(bad.length ? 1 : 0);
