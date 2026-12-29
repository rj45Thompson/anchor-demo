// Word Wheel: 300 everyday words (plurals, past tenses, -ing, small words, irregular forms) that some level's letters can lay must never be refused,
// and nonsense strings must always be refused. Optional argument: another wordlist.json (to run the test on the old list).
import fs from 'node:fs'; import { createRequire } from 'node:module'; const C = createRequire(import.meta.url)('../core.js');
const L = JSON.parse(fs.readFileSync(process.argv[2] || new URL('../wordlist.json', import.meta.url), 'utf8'));
const WORDS = `ate more cats the and his her you this with sun day red let set pet dogs cars plates led moles ran went told sat saw won got put cut hit hot wet dry big new old own
 boy man men way eat eats eaten eating walk walked walks walking play played plays playing jump jumped jumps jumping run runs running swim swam swims swimming
 stone stones store stores stored storing tree trees leaf leaves wolf wolves knife knives life lives wife wives child children foot feet tooth teeth mouse mice
 house houses horse horses river rivers water waters light lights night nights father mother sister brother friend friends friendly happy happier happiest
 big bigger biggest small smaller smallest tall taller tallest fast faster fastest slow slower slowest cold colder coldest warm warmer warmest
 teach teacher teachers baker bakers maker makers player players runner runners write wrote written writing read reads reading reader
 make made makes making take took taken takes taking give gave given gives giving see seen sees seeing find found finds finding
 think thought thinks bring brought buy bought catch caught fight fought keep kept sleep slept feel felt leave left lose lost send sent spend spent
 build built hold held sell sold pay paid lay laid hear heard stand stood meet met lead feed fed
 are was were been had has have did does done can could may might must shall should will would for but not nor yet too very also just only then than that these those what which who
 she him they them their its our your mine all any each few most other some such same both
 one two three four five six seven eight nine ten first second third
 about above after again along among before behind below between down from into near over past since through under until upon within
 here there now once ever never always often soon still away back off out
 sea seas star stars moon moons rain rains rainy snow snows snowy wind winds windy fire fires fish fishes bird birds
 apple apples bread cake cakes milk meal meals ship ships boat boats road roads door doors room rooms table tables chair chairs
 song songs sing sang sung sings singing game games  win wins winning lose loses losing laugh laughed laughs
 hat hats bag bags box boxes toy toys ball balls book books pen pens cup cups bed beds bell bells
 open opened opens close closed closes start started starts stop stopped stops
 love loved loves like liked likes want wanted wants need needed needs help helped helps call called calls ask asked asks
 try tried tries cry cried cries carry carried carries study studied studies hurry hurried
 tie tied ties lie lied lies die died dies dye dyed dyeing
 wake woke woken fall fell fallen rise rose risen ride rode ridden drive drove driven fly flew flown grow grew grown draw drew drawn
 eye eyes ear ears nose noses hand hands arm arms leg legs head heads face faces hair
 sand sands salt salts rock rocks hill hills lake lakes pond ponds`.split(/\s+/).filter((w, i, a) => w.length >= 3 && a.indexOf(w) === i);
// for each word, a real 5-7 letter wheel from the game's own source words that can lay it (the shortest one)
const srcs = L.common.filter(w => w.length >= 5 && w.length <= 7).sort((a, b) => a.length - b.length), base = C.newGame(1, 7919 + 13, L, 5, 6);
const cnt = (s) => { const c = new Int8Array(26); for (const ch of s) c[ch.charCodeAt(0) - 97]++; return c; }, srcCnt = srcs.map(cnt), can = (w, i) => { const t = srcCnt[i].slice(); for (const ch of w) if (--t[ch.charCodeAt(0) - 97] < 0) return false; return true; };
const gameWith = (letters) => { const g = JSON.parse(JSON.stringify(base)); g.lv = { letters: letters.split(''), words: [], bonus: C.bonusWords(L, letters.split(''), []), w: 1, h: 1, seed: 1 }; g.found = {}; g.bonusFound = {}; return g; };
let tested = 0, refused = [], untested = [];
for (const w of WORDS) { const src = srcs[srcs.findIndex((s, i) => can(w, i))]; if (!src) { untested.push(w); continue; } tested++; if (C.submit(gameWith(src), 0, w).kind === 'bad') refused.push(w); }
console.log((refused.length === 0 && tested >= 300 ? 'PASS' : 'FAIL') + ' everyday words: ' + tested + ' of ' + WORDS.length + ' tried, refused ' + refused.length + ' ' + refused.join(',') + (untested.length ? ' (no wheel has the letters for ' + untested.length + ': ' + untested.join(',') + ')' : ''));
// nonsense: shuffled-letter strings that are not words, plus hand-made ones, all refused
const valid = new Set(L.valid), junk = ['blorp', 'zibbet', 'quonk', 'frelt', 'gronk', 'snarp', 'vlimp', 'trosk', 'dwib', 'klem', 'xqz', 'wugzy', 'bleft', 'srong', 'tarnle', 'glimbo', 'norpt', 'flib', 'ploma', 'strunt'];
let k = 0; for (const src of srcs.filter((_, i) => i % 40 === 0)) { if (junk.length >= 50) break; const a = src.split(''); for (let i = a.length - 1; i > 0; i--) { const j = (i * 7 + ++k) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } const s = a.slice(0, 4 + (k % 2)).join(''); if (!valid.has(s)) junk.push(s); }
let leaked = []; for (const s of junk.slice(0, 50)) { const src = srcs[Math.max(0, srcs.findIndex((x, i) => can(s, i)))]; const r = C.submit(gameWith(src), 0, s); if (r.kind !== 'bad' && r.kind !== 'short') leaked.push(s + ':' + r.kind); }
console.log((leaked.length === 0 && junk.length >= 50 ? 'PASS' : 'FAIL') + ' nonsense: ' + Math.min(50, junk.length) + ' strings, accepted ' + leaked.length + ' ' + leaked.join(','));
if (refused.length || leaked.length || tested < 300 || junk.length < 50) process.exit(1);
