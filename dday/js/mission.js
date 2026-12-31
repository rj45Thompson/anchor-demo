// The real raid, Schweinfurt, 14 October 1943, flown by an invented ship and ten invented men: nobody who lived speaks or dies in the mission.
// After it, on a page of its own (#story), stands the true story of B-17F 42-29952 "Sizzle" and her ten men: record only, no invented word on that page.
// Facts, names and fates come from the records listed in SOURCES.md. Do not add a fact here that has no row there.
import {TARGET_AT, WAVES} from './rules.js';

const RUN = 120;   // seconds from the guns to the target
// made up, all of them
export const SHIP = 'Cold Supper';
export const FELL = [
  ['2nd Lt. Warren Haldorf', 'pilot'],
  ['2nd Lt. Owen Prentling', 'navigator'],
  ['2nd Lt. Dale Kostrand', 'bombardier'],
  ['T/Sgt. Len Haskerd', 'flight engineer, top turret'],
  ['S/Sgt. Eddie Marlock', 'waist gunner'],
];
export const REST = [
  ['2nd Lt. Neil Castwick', 'co-pilot'],
  ['T/Sgt. Roy Ambershaw', 'radio operator'],
  ['Sgt. Walt Pruddy', 'ball turret'],
  ['Sgt. Gus Tennerby', 'waist gunner'],
  ['S/Sgt. Hal Whitsome', 'tail gunner'],
];
// real, for the page of record only
export const DEAD = [
  ['2nd Lt. Douglas L. Murdock', 'pilot'],
  ['2nd Lt. John C. Manahan', 'navigator'],
  ['S/Sgt. John E. Miller', 'bombardier'],
  ['S/Sgt. Russel J. Kiggins', 'flight engineer, top turret'],
  ['S/Sgt. Tony E. Dienes', 'waist gunner'],
];
export const TAKEN = [
  ['2nd Lt. Edwin L. Smith', 'co-pilot'],
  ['T/Sgt. Thelma B. Wiggins', 'radio operator'],
  ['Sgt. John W. Lloyd', 'ball turret'],
  ['Sgt. Lester J. Levy', 'waist gunner'],
  ['S/Sgt. William Menzies', 'tail gunner'],
];
const RECORD = [
  ['B-17 Flying Fortress: Queen of the Skies, 42-29952 Sizzle (crew, fates, MACR 917)', 'https://b17flyingfortress.de/en/b17/42-29952-sizzle/'],
  ['American Air Museum in Britain, 42-29952 Sizzle', 'https://www.americanairmuseum.com/aircraft/3901'],
  ['Wikipedia, Second Schweinfurt raid (numbers, times, ball bearings)', 'https://en.wikipedia.org/wiki/Second_Schweinfurt_raid'],
];
const RAID = [
  RECORD[2],
  ['Film: The Memphis Belle (USAAF, 1944), National Archives ARC 38755. Not footage of this mission.', 'https://archive.org/details/gov.archives.arc.38755'],
];
const sources = (list) => `<details class="src"><summary>Sources</summary>${list.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</details>`;
const CARDS = ['14 October 1943.', 'Schweinfurt, Germany.', 'Its factories made about four in ten of Germany’s ball bearings.', 'Every engine, every tank, every fighter turned on them.', '291 B-17s went to break them.', '60 bombers didn’t come back.'];
const CARD_S = 2.5;

const say = (who, text) => ({head: who + ' · dramatized', text});
const luft = (de, en) => ({head: 'German fighter radio · fictional', text: `„${de}“\n${en}`, luft: true});
// by seconds left to the target
export const BEATS = [
  {left: 118, banner: 'STAY IN FORMATION!', ...say('Pilot', 'Stay in formation. Nobody leaves the box.')},
  {left: 108, ...luft('Horrido! Dicke Autos, direkt voraus.', 'Tally-ho. Bombers, dead ahead.')},
  {left: 98, breaks: true, ...say('Waist', 'She just came apart. The one beside us just came apart. I don’t see chutes.')},
  {left: 90, dark: true, ...say('Intercom', 'Lieutenant Haldorf? ... Skipper, answer me. ... Haldorf is not answering.')},
  {left: 80, film: 3.2},
  {left: 75, ...luft('Nimm den linken. Er brennt schon.', 'Take the one on the left. He is already burning.')},
  {left: 69, dark: true, breaks: true, ...say('Intercom', 'Nose, check in. ... Prentling? ... Prentling.')},
  {left: 60, banner: 'STAY IN FORMATION!', ...say('Co-pilot', 'Bomb run. Straight and level. No evasive action. I don’t care what hits us, hold her.')},
  {left: 49, dark: true, ...say('Intercom', 'Somebody check on Kostrand. ... ... Don’t go down there.')},
  {left: 41, film: 2.8},
  {left: 37, ...luft('Sie weichen nicht aus. Warum weichen sie nicht aus?', 'They don’t turn away. Why don’t they turn away?')},
  {left: 31, dark: true, breaks: true, ...say('Intercom', 'Top turret’s stopped firing. Haskerd? ... There’s blood coming down through the hatch.')},
  {left: 20, banner: 'STAY IN FORMATION!', ...say('Intercom', 'Eddie, on your gun, to you alone: “Hey. You still got her picture? Good. You look at that. Don’t look out there.”')},
  {left: 9, dark: true, ...say('Intercom', 'Eddie? ... Eddie, talk to me. ... ... Eddie.')},
];

const CSS = `
#real { margin-top: 2px; }
.hist { position: fixed; inset: 0; z-index: 55; display: none; place-items: center; background: #050503; padding: max(8px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left)); }
.hist.on { display: grid; }
.hist video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .34; filter: sepia(.55) contrast(1.1); }
.hist .paper { position: relative; box-sizing: border-box; width: min(640px, 100%); max-height: 100%; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; padding: 16px 20px; background: #0c0c08e0; border: 1px solid #8a7640; box-shadow: 0 8px 40px #000; color: #e4dcc4; font: 15px/1.5 "Special Elite", "Courier New", monospace; user-select: text; -webkit-user-select: text; }
.hist h3 { margin: 0 0 4px; font: 22px/1.2 var(--stencil); font-weight: 400; letter-spacing: .12em; color: var(--amber); text-align: center; }
.hist h4 { margin: 16px 0 6px; font: 12px var(--stencil); font-weight: 400; letter-spacing: .2em; color: var(--amber); }
.hist p { margin: 8px 0 0; }
.hist .typed { white-space: pre-wrap; min-height: 6.2em; }
.hist dl { display: grid; grid-template-columns: max-content 1fr; gap: 3px 12px; margin: 0; }
.hist dt { color: #a99e7e; } .hist dd { margin: 0; }
.hist .men dl { display: block; } .hist .men dt { color: #e4dcc4; margin-top: 9px; } .hist .men dd { color: #bdb397; font-size: 13px; }
.hist small { display: block; margin-top: 14px; font-size: 11.5px; line-height: 1.4; color: #968d75; }
.hist .row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-top: 14px; position: sticky; bottom: -16px; padding: 8px 0; background: #0c0c08; }
.hist .row .btn { font-size: 15px; }
.hist .src { margin-top: 12px; font-size: 12px; }
.hist .src summary { cursor: pointer; color: var(--amber); padding: 8px 0; }
.hist .src a { display: block; color: #cdbf93; padding: 7px 0; }
#record { position: absolute; left: 50%; bottom: 21%; transform: translateX(-50%); box-sizing: border-box; width: min(430px, 46vw); padding: 8px 12px 7px; background: #0c0c08d9; border: 1px solid #8a7640; color: #e4dcc4; font: 13px/1.4 "Special Elite", "Courier New", monospace; pointer-events: none; opacity: 0; visibility: hidden; transition: opacity .35s, visibility 0s .35s; }
#record.on { opacity: 1; visibility: visible; transition: opacity .35s; }
#record b { display: block; font: 10px var(--stencil); font-weight: 400; letter-spacing: .22em; color: var(--amber); margin-bottom: 3px; }
#record i { display: block; margin-top: 4px; font-size: 10px; font-style: normal; color: #968d75; }
@media (orientation: portrait) { #record { width: min(380px, 84vw); bottom: auto; top: 33.5%; transform: translate(-50%, -100%); } }
@media (orientation: landscape) and (max-height: 520px) { #record { bottom: auto; top: 80px; width: min(360px, 42vw); font-size: 11.5px; } }
#record span { white-space: pre-line; }
#record.luft { border-color: #7a2a22; } #record.luft b { color: #e0705f; }
#countdown { position: absolute; left: 50%; top: max(44px, calc(env(safe-area-inset-top) + 44px)); transform: translateX(-50%); font: 26px var(--stencil); letter-spacing: .14em; color: #ff5a3c; text-shadow: 0 0 12px #000, 0 2px 0 #000; pointer-events: none; display: none; font-variant-numeric: tabular-nums; }
#formation { position: absolute; left: 0; right: 0; top: 17%; text-align: center; font: min(58px, 8.4vw) var(--stencil); letter-spacing: .08em; color: #ffdfb0; text-shadow: 0 0 24px #ff2a00, 0 3px 0 #000; pointer-events: none; opacity: 0; transition: opacity .25s; }
#formation.on { opacity: 1; animation: formation .5s steps(2) infinite; }
@keyframes formation { 50% { color: #ff5a3c; } }
@media (prefers-reduced-motion: reduce) { #formation.on { animation: none; } }
#keepsake { position: absolute; right: max(10px, env(safe-area-inset-right)); top: 108px; width: min(92px, 17vmin); margin: 0; padding: 4px 4px 2px; background: #d8ceb0; box-shadow: 0 3px 10px #000c, inset 0 0 14px #6b5a2e66; transform: rotate(-6deg); opacity: .72; transition: opacity 1.2s, transform 1.2s; pointer-events: none; display: none; }
#keepsake img { display: block; width: 100%; filter: sepia(.6) contrast(1.05) brightness(.92); }
#keepsake figcaption { font: 7px "Special Elite", monospace; color: #5b5135; text-align: center; letter-spacing: .08em; }
#keepsake.bad { opacity: 1; transform: rotate(-3deg) scale(1.28); }
body.mission #countdown, body.mission #keepsake { display: block; }
.hist .card1 { position: relative; max-width: 620px; text-align: center; color: #efe6cc; font: min(30px, 6.4vw)/1.4 "Special Elite", "Courier New", monospace; text-shadow: 0 2px 12px #000; padding: 0 18px; }
.hist .skip { position: absolute; right: max(12px, env(safe-area-inset-right)); bottom: max(12px, env(safe-area-inset-bottom)); }
.hist .snap { float: right; width: 34%; max-width: 170px; margin: 4px 0 10px 14px; padding: 5px 5px 3px; background: #d8ceb0; transform: rotate(3deg); box-shadow: 0 3px 12px #000; }
.hist .snap img { display: block; width: 100%; filter: sepia(.6); } .hist .snap i { display: block; font: normal 9px "Special Elite", monospace; color: #5b5135; text-align: center; }
.hist .roll { text-align: center; margin: 12px 0 0; } .hist .roll b { display: block; font-weight: 400; font-size: 17px; margin-top: 12px; } .hist .roll i { display: block; font-style: normal; font-size: 12px; color: #968d75; }
#cut { position: fixed; inset: 0; z-index: 30; display: none; background: #000; pointer-events: none; }
#cut.on { display: block; }
#cut video { width: 100%; height: 100%; object-fit: cover; filter: sepia(.3) contrast(1.15); }
#cut p { position: absolute; left: 0; right: 0; bottom: 8px; margin: 0; text-align: center; font: 11px "Special Elite", monospace; color: #bdb397; }
body.mission #officer, body.mission #calls, body.mission #goal { display: none !important; }`;

export function makeMission({S, start, leave, sound, battle: now}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const el = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; };
  const file = (path) => new URL(`../${path}`, import.meta.url).href;
  const photo = file('art/family.jpg');
  const open0 = el(`<div class="hist" id="opener"><video muted loop playsinline preload="none"></video><p class="card1"></p><button class="btn skip" type="button">Skip</button></div>`);
  const brief = el(`<div class="hist" id="brief" role="dialog" aria-label="Before takeoff"><video muted loop playsinline preload="none"></video><div class="paper">
    <h3>${SHIP}</h3>
    <p>A B-17 of the Eighth Air Force, England.<br>14 October 1943. Target: Schweinfurt.</p>
    <h4>Before takeoff · dramatized</h4>
    <figure class="snap"><img src="${photo}" alt="A worn photograph of a woman and a little girl"><i>dramatized</i></figure>
    <p>You wedge the photograph into the frame by your gun. Your wife. Your girl.</p>
    <p>Your friend Eddie leans in and looks at it a long time.</p>
    <p>“She’s got your ears, poor kid. Leave that where I can see it. When this one’s done you’re buying me a beer and I’m coming to meet them.”</p>
    <small>The raid was real. ${SHIP}, her ten men, Eddie and the photograph are made up, and so is everything said aboard. The true story of one B-17 that flew that day comes after the mission. The film is from 1943 but not from this mission. The raid was flown in daylight; the sky you will fly in is the game’s.</small>
    ${sources(RAID)}
    <div class="row"><button class="btn" type="button" data-go>Take off</button><button class="btn" type="button" data-back>Back</button></div></div></div>`);
  const roll = (list) => list.map(([n, p]) => `<b>${n}</b><i>${p}</i>`).join('');
  const after = el(`<div class="hist" id="after" role="dialog" aria-label="The end of the mission"><video muted loop playsinline preload="none"></video><div class="paper">
    <h3>${SHIP}</h3>
    <p class="yours" style="text-align:center"></p>
    <h4 style="text-align:center">They stopped answering</h4>
    <div class="roll">${roll(FELL)}</div>
    <h4 style="text-align:center">The rest of the crew</h4>
    <div class="roll">${roll(REST)}</div>
    <small>${SHIP}, these ten men and everything said aboard are made up. The film is not from this mission. The next page is not made up.</small>
    <div class="row"><button class="btn" type="button" data-next>The true story</button><button class="btn" type="button" data-again>Fly it again</button><button class="btn" type="button" data-back>Stand down</button></div></div></div>`);
  // the record: names and facts with their sources, no film, nothing invented
  const story = el(`<div class="hist" id="story" role="dialog" aria-label="The true story of Sizzle"><div class="paper">
    <h3>Sizzle</h3>
    <p style="text-align:center">B-17F 42-29952. 364th Squadron, 305th Bomb Group, Chelveston, England.</p>
    <p>On 14 October 1943 Sizzle was shot down by enemy fighters and came down near Maastricht, in the occupied Netherlands, at about 13:40. The first bombs fell on Schweinfurt at 14:39.</p>
    <h4 style="text-align:center">They did not come home</h4>
    <div class="roll">${roll(DEAD)}</div>
    <h4 style="text-align:center">Taken prisoner</h4>
    <div class="roll">${roll(TAKEN)}</div>
    <p>Her group, the 305th, lost 13 of its 16 bombers. Sixty B-17s did not come back that day.</p>
    <small>Everything on this page is from the record. Positions differ a little from one record to another.</small>
    ${sources(RECORD)}
    <div class="row"><button class="btn" type="button" data-again>Fly the mission again</button><button class="btn" type="button" data-back>Stand down</button></div></div></div>`);
  const cut = el('<div id="cut"><video muted playsinline preload="none"></video><p>Real combat film, 1943. Not this mission.</p></div>');
  document.body.append(open0, brief, after, story, cut);
  const hud = document.querySelector('#hud');
  const box = el('<aside id="record" aria-live="polite"><b></b><span></span></aside>');
  const clock = el('<div id="countdown"></div>'), banner = el('<div id="formation"></div>');
  const snap = el(`<figure id="keepsake"><img src="${photo}" alt=""><figcaption>dramatized</figcaption></figure>`);
  hud.append(box, clock, banner, snap);
  const btn = document.createElement('button');
  btn.className = 'btn'; btn.id = 'real'; btn.textContent = 'The real raid: Black Thursday';
  document.querySelector('#go').after(btn);

  const times = WAVES.map((w) => w.t);
  let on = false, run = null, done = null, cur = null, ended = false, cards = 0, dark = 0, film = 0, shout = 0;
  const roll2 = (box2, name) => { const v = box2.querySelector('video'); if (!v.src) v.src = file(`video/${name}.mp4`); v.play().catch(() => {}); };
  const shut = (box2) => { box2.classList.remove('on'); box2.querySelector('video')?.pause(); };
  function briefing() { clearInterval(cards); shut(open0); brief.classList.add('on'); roll2(brief, 'smoke'); }
  function opener() {
    document.activeElement?.blur?.();
    S.mode = 'brief'; document.body.dataset.mode = 'brief';
    open0.classList.add('on'); roll2(open0, 'raid');
    const p = open0.querySelector('.card1'), t0 = performance.now();
    let at = -1, chars = 0;
    cards = setInterval(() => {
      const t = (performance.now() - t0) / 1000, i = Math.floor(t / CARD_S);
      if (i >= CARDS.length + (t > CARDS.length * CARD_S + 1 ? 0 : 1)) return briefing();
      const c = CARDS[Math.min(i, CARDS.length - 1)];
      if (i !== at && i < CARDS.length) { at = i; chars = 0; }
      p.textContent = c.slice(0, chars += 2);
    }, 40);
  }
  function quiet() { box.classList.remove('on'); banner.classList.remove('on'); snap.classList.remove('bad'); cut.classList.remove('on'); cut.querySelector('video').pause(); cur = null; film = 0; }
  function off() {
    on = false; document.body.classList.remove('mission'); clearInterval(cards); shut(open0); shut(brief); shut(after); shut(story); quiet();
    WAVES.forEach((w, i) => { w.t = times[i]; });
  }
  function fly() {
    shut(brief); shut(after); shut(story);
    on = true; ended = false; run = null; document.body.classList.add('mission');
    // the whole raid's fighters, packed into the last two minutes
    WAVES.forEach((w, i) => { w.t = TARGET_AT - RUN + times[i] / 3; });
    S.mode = 'title'; start();
  }
  btn.onclick = opener;
  open0.querySelector('.skip').onclick = briefing;
  brief.querySelector('[data-go]').onclick = fly;
  brief.querySelector('[data-back]').onclick = () => { off(); S.mode = 'title'; document.body.dataset.mode = 'title'; };
  after.querySelector('[data-next]').onclick = () => { shut(after); story.classList.add('on'); story.querySelector('.paper').scrollTop = 0; };
  for (const page of [after, story]) { page.querySelector('[data-again]').onclick = fly; page.querySelector('[data-back]').onclick = () => { off(); leave(); }; }
  function breakUp(b) {
    const s = b.squad.ships.find((x) => !x.escort && (x.state === 'ok' || x.state === 'hit'));
    if (s) { s.state = 'fire'; s.by = 'flak'; s.fate = 'explode'; s.t = 0; s.chutes = 0; }
  }
  function play(c, b) {
    if (c.breaks) breakUp(b);
    if (c.dark) dark = 1;
    if (c.film) { film = c.film; const v = cut.querySelector('video'); if (!v.src) v.src = file('video/raid.mp4'); v.currentTime = Math.random() * 16; v.play().catch(() => {}); cut.classList.add('on'); }
    if (c.banner) { banner.textContent = c.banner; banner.classList.add('on'); shout = 2.6; }
    if (!c.text) return;
    cur = 6.5;
    box.classList.toggle('luft', !!c.luft);
    box.querySelector('b').textContent = c.head; box.querySelector('span').textContent = c.text;
    box.classList.add('on');
  }

  return {
    get on() { return on; },
    again: fly,
    update(battle, mode, dt) {
      if (!on) return;
      if (mode === 'title' || mode === 'room') return off();
      if (mode === 'results') {
        if (ended) return;
        ended = true; quiet();
        sound.mood('paused');   // no victory music
        after.querySelector('.yours').textContent = battle.phase === 'won' ? 'In your run she reached the target.' : 'In your run she went down short of the target.';
        after.classList.add('on'); after.querySelector('.paper').scrollTop = 0; roll2(after, 'smoke');
        return;
      }
      if (battle !== run) {
        run = battle; done = new Set(); dark = 0; quiet();
        if (battle.phase === 'run' && battle.t < TARGET_AT - RUN) battle.t = TARGET_AT - RUN;
      }
      battle.lull = 0;   // the clock is the clock: no skipping ahead to the next contact
      const left = Math.max(0, TARGET_AT - battle.t);
      clock.textContent = battle.phase === 'run' ? `TARGET ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : battle.phase === 'drop' || battle.phase === 'won' ? 'BOMBS AWAY' : '';
      snap.classList.toggle('bad', battle.damage > 55 || dark > 0);
      cut.classList.toggle('on', film > 0 && mode === 'play');   // it lay over the pause card
      if (mode !== 'play' || battle.phase !== 'run') { if (battle.phase !== 'run') quiet(); return; }
      BEATS.forEach((c, i) => { if (!done.has(i) && left <= c.left) { done.add(i); play(c, battle); } });
      if (cur !== null && (cur -= dt) <= 0) { cur = null; box.classList.remove('on'); }
      if (shout > 0 && (shout -= dt) <= 0) banner.classList.remove('on');
      if (film > 0 && (film -= dt) <= 0) { cut.classList.remove('on'); cut.querySelector('video').pause(); }
      // while the film is over the glass nobody can see to shoot, so nothing hits you either
      if (film > 0) { if (battle.hold === undefined) battle.hold = battle.damage; battle.damage = battle.hold; } else delete battle.hold;
    },
  };
}
