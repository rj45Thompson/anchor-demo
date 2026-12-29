// main.js - the slides, the replies and the hand-off to the drag strip (USE_CASES.md UC-DS).
import { CARS, CHAPTERS } from './story.js';
import { cue, music } from './audio.js';   // the story's own sounds: typing ticks, page and choice sounds, chapter, race hand-off, result; its music stops while the strip runs

const $ = (id) => document.getElementById(id);
const KEY = 'nightquarter.v1';
const NAMES = { marge: 'Marge', dez: 'Dez', lou: 'Big Lou', nigel: 'Nigel', vee: 'Vee' };
let save = { chapter: 0, best: [] };
let saveError = '';
let queue = [], after = null, typing = 0, full = '', strip = null, result = null, chosen = false;
const history = [];

function load() {                                        // UC-DS step 1, A4
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s === null) return false;
    if (!Number.isInteger(s.chapter) || s.chapter < 0 || s.chapter > CHAPTERS.length || !Array.isArray(s.best)) throw new Error('not a story save');
    save = s; return true;
  } catch (e) { saveError = 'Your saved story could not be read (' + e.message + '). Start a new one.'; return false; }
}
function store(s = save) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); }
  catch (e) { saveError = 'This browser will not keep your progress: ' + e.message; $('chap').textContent = saveError; }
}

const button = (label, fn, cls) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; };
function car(key, mine) {
  const img = $('car');
  if (!key) { img.hidden = true; return; }
  const src = CARS[key].img;
  if (img.getAttribute('src') !== src || img.classList.contains('mine') !== mine) {
    img.hidden = true; img.src = src; img.alt = CARS[key].short; img.className = mine ? 'mine' : ''; void img.offsetWidth;
  }
  img.hidden = false;
}
function slide({ who = '', text = '', html = null, acts = [], choices = [] }) {
  clearInterval(typing); typing = 0;
  $('who').textContent = who;
  const line = $('line'); line.className = who || html !== null ? '' : 'narr';
  full = text;
  if (html !== null) line.innerHTML = html;
  else {                                                 // UC-DS step 2: typed out
    let n = 0; line.textContent = '';
    typing = setInterval(() => { line.textContent = full.slice(0, n += 2); if (n % 6 === 0) cue('tick', 0.5); if (n >= full.length) { clearInterval(typing); typing = 0; } }, 24);
  }
  $('choices').replaceChildren(...choices);
  $('acts').replaceChildren(...acts);
}

function chapter() { return CHAPTERS[save.chapter]; }
function playLines(lines, then) { queue = lines.slice(); after = then; next(); }
function next() {
  if (typing) { clearInterval(typing); typing = 0; $('line').textContent = full; return; }
  const item = queue.shift();
  if (!item) { const f = after; after = null; if (f) f(); return; }
  const c = chapter();
  if (item.choice) {                                     // UC-DS step 3
    slide({ who: 'You', text: '', html: '', choices: item.choice.map(([say, answer]) => button(say, () => {
      cue('choice'); history.push(['You', say]); queue.unshift([NAMES[c.rival], answer]); chosen = true; next();
    })) });
    return;
  }
  const [who, text] = item;
  cue('page');
  history.push([who, text]);
  const theirs = who !== '' && who !== 'You';
  car(theirs ? c.rivalCar : c.car, !theirs);
  slide({ who, text, acts: [button('Next', next, 'go')] });
}

function start() {
  const c = chapter();
  if (!c) return ending();
  $('chap').textContent = 'Chapter ' + (save.chapter + 1) + ' of ' + CHAPTERS.length + ' · ' + c.title;
  $('skip').hidden = $('logb').hidden = false;
  chosen = false; music(true); cue('chapter');
  playLines(c.intro, raceSlide);
}
function raceSlide() {
  const c = chapter();
  car(c.car, true);
  slide({ who: '', text: 'You are in the ' + CARS[c.car].short + '. ' + NAMES[c.rival] + ' is in the other lane. Press START on the strip, then hold the gas and leave on the green.',
    acts: [button('To the line', race, 'go')] });
}
function race() {                                        // UC-DS step 4
  const c = chapter();
  result = null;
  music(false); cue('launch');
  strip = document.createElement('iframe');
  strip.id = 'strip'; strip.title = 'Drag strip';
  strip.allow = 'autoplay; gamepad; fullscreen';
  strip.src = '../dragcars/index.html?drag=only&story=1&car=' + c.car + '&vs=' + c.rival;
  document.body.appendChild(strip);
  $('stage').hidden = true;
  $('back').textContent = 'Back to the story';
  $('back').className = '';
  $('after').hidden = false;
  strip.focus();
}
function leaveStrip() {
  if (strip) strip.remove(); strip = null;
  $('after').hidden = true; $('stage').hidden = false;
  const r = result; result = null; music(true); if (r) cue(r.result === 'win' ? 'win' : 'lose');
  if (!r || r.auto) {                                    // UC-DS A2, A3
    if (r && r.auto) { slide({ who: '', text: 'AUTO drove that one. It does not count. Drive it yourself.', acts: [button('To the line', race, 'go')] }); return; }
    raceSlide(); return;
  }
  const c = chapter();
  if (r.result !== 'win') {                              // UC-DS step 6
    playLines(c.lose, () => slide({ who: '', text: r.foul ? 'Red light.' : r.stalled ? 'Stalled.' : 'Beaten.', acts: [button('Rematch', race, 'go')] }));
    return;
  }
  const i = save.chapter;                                // UC-DS step 5
  const t = r.reaction + r.quarter;
  if (Number.isFinite(t) && !(save.best[i] <= t)) save.best[i] = t;
  store({ ...save, chapter: i + 1 });                    // kept before the talk: closing the page during it must not lose the win
  playLines(c.win, () => {
    save.chapter = i + 1; store();
    const text = c.unlock ? 'The ' + CARS[c.unlock].short + ' is yours.' : 'One rung up.';
    if (c.unlock) car(c.unlock, true);
    slide({ who: '', text, acts: [button(save.chapter < CHAPTERS.length ? 'Next chapter' : 'The end', start, 'go')] });
  });
}
function ending() {                                      // UC-DS step 7
  $('chap').textContent = 'The top rung';
  $('skip').hidden = true;
  car(CHAPTERS[CHAPTERS.length - 1].car, true);
  const rows = CHAPTERS.map((c, i) => (i + 1) + '. ' + c.title + ': ' + (save.best[i] ? save.best[i].toFixed(3) + ' s' : '--')).join('<br>');
  slide({ who: '', html: 'Your best runs, green to line:<br>' + rows, acts: [button('New story', fresh, 'go')] });
}
function fresh() { save = { chapter: 0, best: [] }; store(); history.length = 0; start(); }

function title() {                                       // UC-DS step 1
  const had = load();
  car('tripo_muscle', true);
  const acts = [];
  if (had && save.chapter > 0) acts.push(button('New story', fresh), button(save.chapter < CHAPTERS.length ? 'Continue' : 'Your times', start, 'go'));
  else acts.push(button('New story', fresh, 'go'));
  slide({ html: '<h1>NIGHT <span>QUARTER</span></h1>Five rivals, one quarter mile each. ' + (saveError ? saveError : 'A drag race story.') +
    '<div class="credit">Cars: generated with Tripo AI. Unofficial; no maker or dealer is involved.</div>', acts });
}

addEventListener('message', (e) => {                     // UC-DS step 4: the strip reports its run
  if (e.origin !== location.origin || !strip || e.source !== strip.contentWindow || !e.data || e.data.type !== 'hoc-drag') return;
  result = e.data.run;
  $('back').textContent = 'Continue the story';
  $('back').className = 'go';
});
$('back').onclick = leaveStrip;
$('box').onclick = () => { if ($('acts').querySelector('button') && queue.length + (after ? 1 : 0) && !$('choices').children.length) next(); };
$('skip').onclick = () => {                              // UC-DS A1
  if (!after) return;
  while (queue.length && !(queue[0].choice && !chosen)) { const item = queue.shift(); if (!item.choice) history.push(item); }
  clearInterval(typing); typing = 0; next();
};
$('logb').onclick = () => {
  const log = $('log');
  log.replaceChildren(button('Close', () => { log.hidden = true; }), ...history.map(([who, text]) => {
    const p = document.createElement('p'), b = document.createElement('b');
    b.textContent = who ? who + ': ' : ''; p.append(b, text); return p;
  }));
  log.hidden = false;
};
addEventListener('keydown', (e) => {
  if (strip || (e.code !== 'Space' && e.code !== 'Enter') || document.activeElement.tagName === 'BUTTON') return;
  e.preventDefault(); if (after) next();
});
title();
