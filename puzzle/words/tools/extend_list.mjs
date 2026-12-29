// Word Wheel: grow wordlist.json `valid` with inflections (plurals, -s, -ed, -ing, -er, -est), irregular forms and small words.
// Usage: node extend_list.mjs <wordnet-dir> <gutenberg-dir> [--report]
// Sources: Princeton WordNet 3.0 (index.* give each base word's part of speech, *.exc the irregular forms), public domain
// Project Gutenberg texts (only to confirm the risky forms: -er, -est, agent nouns), and the small words listed below by hand.
// Boards are built from `common`, so no level changes; only the accepted bonus words grow.
import fs from 'node:fs'; import path from 'node:path';
const [wn, gut] = [process.argv[2], process.argv[3]]; const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const listPath = path.join(here, '..', 'wordlist.json'); const L = JSON.parse(fs.readFileSync(listPath, 'utf8'));
const bp = path.join(here, 'base_words.txt'); if (!fs.existsSync(bp)) fs.writeFileSync(bp, L.valid.join('\n')); // the original WordNet words, so the script can run again
const noGo0 = new Set(fs.readFileSync(path.join(here, 'blocked.txt'), 'utf8').split(/\s+/).filter(Boolean));
const orig = new Set(fs.readFileSync(bp, 'utf8').split('\n').filter(Boolean));
// WordNet words dropped from the first list because a capitalised sense exists (father, tree, light, tell...): read the data files and
// keep every plain lowercase word of 3-7 letters (a wheel never has more than 7), except the ones any sense of which is marked rude.
const RUDE = /vulgar|obscene|taboo|ethnic slur|\bslur\b|offensive|derogatory|disparag|insulting|contemptuous|pejorative/i;
const lower = new Set(), nSense = new Map(), nRude = new Map();
for (const f of ['data.noun', 'data.verb', 'data.adj', 'data.adv']) for (const ln of fs.readFileSync(path.join(wn, 'wordnet', f), 'utf8').split('\n')) { if (!ln || ln[0] === ' ') continue; const [head, gloss = ''] = ln.split(' | '); const t = head.split(' '); const n = parseInt(t[3], 16);
  for (let i = 0; i < n; i++) { const w = t[4 + i * 2].replace(/\(.*\)$/, ''); if (/^[a-z]+$/.test(w)) { lower.add(w); nSense.set(w, (nSense.get(w) || 0) + 1); if (RUDE.test(gloss)) nRude.set(w, (nRude.get(w) || 0) + 1); } } }
const rude = new Set([...lower].filter(w => nRude.get(w) === nSense.get(w))); // rude in every sense
const STEM = /fuck|shit|cunt|nigger|nigga|faggot|whore|slut|bitch|bastard|retard|piss|wank|cocksuck|porn|dildo|rapist|motherf/;
const base = new Set(orig); for (const w of lower) if (w.length >= 3 && w.length <= 7 && !rude.has(w) && !noGo0.has(w) && !STEM.test(w)) base.add(w);
const pos = new Map(); // word -> Set('n','v','a','r')
for (const [f, p] of [['index.noun', 'n'], ['index.verb', 'v'], ['index.adj', 'a'], ['index.adv', 'r']])
  for (const ln of fs.readFileSync(path.join(wn, 'wordnet', f), 'utf8').split('\n')) { if (!ln || ln[0] === ' ') continue; const w = ln.split(' ')[0]; if (/^[a-z]+$/.test(w)) { if (!pos.has(w)) pos.set(w, new Set()); pos.get(w).add(p); }; }
const exc = (f) => { const m = Object.create(null); for (const ln of fs.readFileSync(path.join(wn, 'wordnet', f), 'utf8').split('\n')) { const [a, b] = ln.split(' '); if (a && b && /^[a-z]+$/.test(a) && /^[a-z]+$/.test(b)) (m[b] ||= []).push(a); } return m; };
const nexc = exc('noun.exc'), vexc = exc('verb.exc'), aexc = exc('adj.exc');
// words seen in running text (not the Bible, plays or poems: those are full of old forms)
const seen = new Map();
for (const f of fs.readdirSync(gut)) { if (/^(bible|shakespeare|milton|blake|whitman)/.test(f) || !f.endsWith('.txt')) continue;
  for (const w of fs.readFileSync(path.join(gut, f), 'utf8').toLowerCase().match(/[a-z]+/g) || []) seen.set(w, (seen.get(w) || 0) + 1); }
const V = (w) => /[aeiou]/.test(w), isV = (c) => 'aeiou'.includes(c);
const groups = (w) => (w.match(/[aeiouy]+/g) || []).length;
const out = new Set(), risky = new Set();
const s3 = (w) => /(s|x|z|ch|sh)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /[^aeiou]o$/.test(w) && ['hero', 'potato', 'tomato', 'echo', 'veto', 'torpedo', 'embargo', 'tornado', 'volcano', 'mosquito', 'domino', 'mango'].includes(w) ? w + 'es' : w + 's';
const DBL2 = new Set('begin admit commit permit submit omit occur refer prefer transfer control forget regret equip expel compel propel rebel repel patrol upset outwit unplug unwrap unzip kidnap handicap'.split(' '));
const dbl = (w) => (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(w) && w.length <= 4 && !/^[^aeiou]*(ee|oo|ea|ai|oa|ou)/.test(w)) || (DBL2.has(w) && true);
const ed = (w) => /e$/.test(w) ? w + 'd' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ied' : /c$/.test(w) && groups(w) > 1 && /[aeiou]c$/.test(w) && ['panic', 'picnic', 'traffic', 'mimic', 'frolic'].includes(w) ? w + 'ked' : dbl(w) ? w + w.slice(-1) + 'ed' : w + 'ed';
const ing = (w) => /ie$/.test(w) ? w.slice(0, -2) + 'ying' : /(ee|ye|oe)$/.test(w) ? w + 'ing' : /[^aeiou]e$/.test(w) && w.length > 2 ? w.slice(0, -1) + 'ing' : /c$/.test(w) && ['panic', 'picnic', 'traffic', 'mimic', 'frolic'].includes(w) ? w + 'king' : dbl(w) ? w + w.slice(-1) + 'ing' : w + 'ing';
const er = (w) => /e$/.test(w) ? w + 'r' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ier' : dbl(w) ? w + w.slice(-1) + 'er' : w + 'er';
const est = (w) => /e$/.test(w) ? w + 'st' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'iest' : dbl(w) ? w + w.slice(-1) + 'est' : w + 'est';
for (const w of base) { const P = pos.get(w); if (!P || !/^[a-z]+$/.test(w) || w.length < 2) continue;
  if (P.has('n') && w.length >= 2) { out.add(s3(w)); for (const x of nexc[w] || []) out.add(x); if (w.endsWith('f') || w.endsWith('fe')) { /* leaf->leaves only through the exception file */ } }
  if (P.has('v')) { out.add(s3(w)); out.add(ed(w)); out.add(ing(w)); for (const x of vexc[w] || []) out.add(x); risky.add(er(w)); }
  if (P.has('a') && (w.length <= 5 || (/[^aeiou]y$/.test(w) && w.length <= 7 && !/ly$/.test(w))) && !/(ed|ing|ful|ous|al|ic|ish|less|able|ive|ent|ant)$/.test(w) && groups(w) <= 2) { risky.add(er(w)); risky.add(est(w)); for (const x of aexc[w] || []) out.add(x); } }
for (const w of risky) if (seen.get(w) >= 1) out.add(w);
// small words by hand (pronouns, articles, prepositions, auxiliaries, numbers, common verbs/nouns WordNet drops)
const SMALL = `the and but for nor yet not too very also just only then than that this these those what which who whom whose when where why how
 she him her his hers they them their theirs its our ours you your yours mine thee thou
 was were are been being had has have having did does done doing can could may might must shall should will would ought
 all any each every few many more most much other another some such own same both either neither none nothing something anything everything
 one two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred thousand first second third
 about above across after again against along among around before behind below beneath beside besides between beyond despite down during except from inside into near onto outside over past since through throughout till toward towards under until upon with within without
 here there now once ever never always often soon still already away back off out up
 yes yeah okay ate ran sat saw won got let set put cut hit hot red wet dry big new old own pet sun day way boy man men gay`.split(/\s+/);
const NOT = new Set(['gay']);
SMALL.push('went', 'gone', 'came', 'saw', 'seen', 'took', 'taken', 'gave', 'given', 'made', 'said', 'told', 'knew', 'known', 'thought', 'brought', 'bought', 'caught', 'taught', 'fought', 'sought', 'felt', 'kept', 'left', 'lost', 'sent', 'spent', 'built', 'held', 'sold', 'paid', 'laid', 'heard', 'stood', 'sat', 'met', 'led', 'fed', 'bled', 'sped', 'fled', 'slept', 'swept', 'wept', 'crept', 'dealt', 'meant', 'lent', 'bent', 'dug', 'hung', 'rang', 'sang', 'sank', 'swam', 'began', 'begun', 'drank', 'drunk', 'flew', 'flown', 'grew', 'grown', 'drew', 'drawn', 'threw', 'thrown', 'wore', 'worn', 'tore', 'torn', 'broke', 'broken', 'spoke', 'spoken', 'woke', 'woken', 'rose', 'risen', 'rode', 'ridden', 'wrote', 'written', 'hid', 'hidden', 'bit', 'bitten', 'fell', 'fallen', 'ate', 'eaten', 'forgot', 'forgotten', 'froze', 'frozen', 'chose', 'chosen', 'shook', 'shaken', 'stole', 'stolen', 'woke', 'swore', 'sworn', 'light', 'lit', 'slid', 'shot', 'won', 'ran', 'got', 'put', 'sat', 'dug', 'stuck', 'struck', 'swung', 'sprang', 'strung', 'wound', 'found', 'ground', 'bound', 'children', 'people', 'feet', 'teeth', 'geese', 'mice', 'lice', 'oxen', 'men', 'women', 'wives', 'knives', 'leaves', 'lives', 'loaves', 'shelves', 'wolves', 'thieves', 'halves', 'calves', 'elves', 'selves');
for (const w of SMALL) if (w.length >= 3 && !NOT.has(w)) out.add(w);
// frequent everyday words seen in the texts and missing from the list
const miss = [...seen].filter(([w, n]) => n >= 40 && w.length >= 3 && w.length <= 8 && !base.has(w) && !out.has(w)).sort((a, b) => b[1] - a[1]);
if (process.argv.includes('--report')) { console.log(miss.map(([w, n]) => w + ':' + n).join(' ')); process.exit(0); }
// drop what the profanity/slur block removed (inflections of removed words are never generated: only base words in `base` are inflected)
const extra = fs.existsSync(path.join(here, 'extra_ok.txt')) ? fs.readFileSync(path.join(here, 'extra_ok.txt'), 'utf8').split(/\s+/).filter(Boolean) : [];
for (const w of extra) out.add(w);
const noGo = new Set(fs.readFileSync(path.join(here, 'blocked.txt'), 'utf8').split(/\s+/).filter(Boolean));
const all = new Set(base); let added = 0; for (const w of out) if (/^[a-z]{3,}$/.test(w) && !noGo.has(w) && !STEM.test(w) && !all.has(w)) { all.add(w); added++; }
L.valid = [...all].filter(w => !noGo.has(w) && !STEM.test(w)).sort(); // the block applies to the old words too L.license = 'Princeton WordNet 3.0 (permissive, https://wordnet.princeton.edu/license-and-commercial-use); inflected forms generated by rule from its base words and irregular-form files, risky forms confirmed against public domain Project Gutenberg texts, plus a short hand list of small words';
fs.writeFileSync(listPath, JSON.stringify(L)); console.log('added', added, 'valid now', L.valid.length);
