// the words must not promise what the model does not show: the Knight has no shield or spear to see, Aegis carries no shield
import {readFileSync} from 'node:fs';
const s = JSON.parse(readFileSync(new URL('../../../story.json', import.meta.url), 'utf8'));
const bad = [];
if (/shield|spear|lance/i.test(s.bosses.knight.backstory)) bad.push('Knight: ' + s.bosses.knight.backstory);
if (/shield/i.test(s.heroes.Aegis.backstory)) bad.push('Aegis: ' + s.heroes.Aegis.backstory);
console.log((bad.length ? 'FAIL ' : 'ok   ') + (bad.join(' | ') || 'bios match the models')); process.exit(bad.length ? 1 : 0);
