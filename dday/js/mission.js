// The real mission: Memphis Belle, 17 May 1943. A briefing before the run, lines from the record during it, what really happened after it.
// Everything in quotation marks is from a document; SOURCES.md says which. Do not add a line here that has no row there.
import {FLAK} from './rules.js';

const REC = '91st Bomb Group mission record, Keroman, 17 May 1943';
const CREW = [
  ['Pilot', 'Robert K. Morgan', 'Flew B-29s against Japan, leading the first raid on Japan from Saipan on 24 November 1944. Died 2004.'],
  ['Co-pilot', 'James A. Verinis', 'Rejoined the crew for the war bond tour. Died 2003.'],
  ['Navigator', 'Charles B. Leighton', 'Became a teacher and counselor. Died 1991.'],
  ['Bombardier', 'Vincent B. Evans', 'Flew a second tour with Morgan in B-29s, then wrote for Hollywood and ran a restaurant. Died in a plane crash.'],
  ['Top turret', 'Harold P. Loch', 'Went home and worked as a building contractor and records registrar. Died 2004.'],
  ['Radio', 'Robert Hanson', 'Worked in food distribution. Died 2005.'],
  ['Ball turret', 'Cecil Scott', 'Thirty years with Ford. Died 1979.'],
  ['Right waist', 'Casimer A. Nastal', 'Went back to combat in Europe. Died 2002.'],
  ['Left waist', 'Clarence E. Winchell', 'Was commissioned, and became a chemical engineer. Died 1994.'],
  ['Tail', 'John P. Quinlan', 'Tried to fly with Morgan again in the Pacific. Died 2000.'],
];
const SOURCES = [
  ['91st Bomb Group mission record (40), Keroman, 17 May 1943, via HistoricWings', 'https://fly.historicwings.com/?p=7832'],
  ['History of War, 17 May 1943', 'https://www.historyofwar.org/secondworldwar/date/1943_05_17.html'],
  ['Chronology of World War II, 17 May 1943', 'https://ron84z.neocities.org/43/05/430517.html'],
  ['National Museum of the USAF, The Memphis Belle', 'https://www.nationalmuseum.af.mil/Visit/Museum-Exhibits/Fact-Sheets/Display/article/1506245/the-memphis-belle-american-icon/'],
  ['B-17 Flying Fortress: Queen of the Skies, her crew', 'https://b17flyingfortress.de/en/memphis-belle/crew/'],
  ['Wikipedia, Memphis Belle (aircraft)', 'https://en.wikipedia.org/wiki/Memphis_Belle_(aircraft)'],
  ['Wikipedia, Robert K. Morgan', 'https://en.wikipedia.org/wiki/Robert_K._Morgan'],
  ['Film: The Memphis Belle (USAAF, 1944), National Archives ARC 38755', 'https://archive.org/details/gov.archives.arc.38755'],
];
const sources = () => `<details class="src"><summary>Sources</summary>${SOURCES.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</details>`;
const FILM = 'Film: “The Memphis Belle” (USAAF, 1944, National Archives). It was shot over several missions in 1943 and is not footage of this day.';

const CUES = [
  {at: 7, head: 'Takeoff', text: 'Bassingbourn, England. The 91st Bomb Group is off on its 40th mission. Ship 485, Capt. Morgan: the Memphis Belle.', by: REC},
  {at: 70, head: 'Over the coast', text: '159 aircraft were sent to Lorient today. The target, as her group wrote it down: “Platform for pulling U-Boats out of water.”', by: 'History of War; ' + REC},
  {at: 135, head: 'Fighters', text: 'Ship 515, Capt. Gaitley, entered one remark for the day: “Perfect weather.” The record does not time what any of them met. From here the fighting is the game’s.', by: REC},
  {at: FLAK.from + 4, head: 'Flak', text: 'Battle damage entered for ship 031, Lt. Jackson, in the same group: “Minor.”', by: REC},
  {drop: 0.4, head: 'Bombs away', text: 'Ship 485, Capt. Morgan: “Bombs on target.”', by: REC},
  {drop: 5.6, head: 'For home', text: '“Smoke and large fires visible long after leaving French coast.”', by: 'Group remarks, ' + REC},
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
@media (orientation: landscape) and (max-height: 520px) { #record { bottom: auto; top: 46px; width: min(360px, 42vw); font-size: 11.5px; } }
body.mission #officer, body.mission #calls { display: none !important; }`;

export function makeMission({S, start, leave}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const el = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; };
  const film = (name) => new URL(`../video/${name}.mp4`, import.meta.url).href;
  const brief = el(`<div class="hist" id="brief" role="dialog" aria-label="Mission briefing"><video muted loop playsinline preload="none"></video><div class="paper">
    <h3>Memphis Belle</h3><p class="typed"></p>
    <h4>Her crew at the end of their tour</h4><dl>${CREW.map(([p, n]) => `<dt>${p}</dt><dd>${n}</dd>`).join('')}</dl>
    <small>The ten men photographed after their 25th mission. The group’s record for the day names only her pilot. ${FILM} The raid was flown in daylight; the sky you will fly in is the game’s.</small>
    ${sources()}
    <div class="row"><button class="btn" type="button" data-go>Take off</button><button class="btn" type="button" data-back>Back</button></div></div></div>`);
  const after = el(`<div class="hist" id="after" role="dialog" aria-label="What really happened"><video muted loop playsinline preload="none"></video><div class="paper">
    <h3>What really happened</h3><p class="yours"></p>
    <p>On 17 May 1943 she came home. Ship 485, Capt. Morgan: “Bombs on target.” Her group’s record ends: Squadron losses, “None”. Group losses, “None”.</p>
    <p>Others did not. Counts of the bombers the Eighth Air Force lost that day run from five to seven.</p>
    <p>It was her crew’s 25th mission, the end of their tour. By the Air Force museum’s count it was the aircraft’s 24th: they had flown some of theirs in other ships. She flew her 25th two days later, to Kiel, with Lt. C. L. Anderson’s crew.</p>
    <h4>The plane</h4>
    <p>She flew home to tour America selling war bonds, served as a trainer, and ended up waiting to be scrapped at Altus, Oklahoma. The city of Memphis bought her for $350. Restored, she has been on display at the National Museum of the US Air Force in Dayton, Ohio, since 17 May 2018.</p>
    <h4>The men</h4><div class="men"><dl>${CREW.map(([p, n, f]) => `<dt>${n}, ${p.toLowerCase()}</dt><dd>${f}</dd>`).join('')}</dl></div>
    <p>All ten lived through the war.</p>
    <small>${FILM}</small>
    ${sources()}
    <div class="row"><button class="btn" type="button" data-again>Fly it again</button><button class="btn" type="button" data-back>Stand down</button></div></div></div>`);
  document.body.append(brief, after);
  const box = el('<aside id="record" aria-live="polite"><b></b><span></span><i></i></aside>');
  document.querySelector('#hud').append(box);
  const open = document.createElement('button');
  open.className = 'btn'; open.id = 'real'; open.textContent = 'Real mission: 17 May 1943';
  document.querySelector('#go').after(open);

  const TEXT = `MONDAY, 17 MAY 1943. BASSINGBOURN, ENGLAND.
91st Bomb Group (H), Mission 40.
Ship: B-17F 41-24485, “Memphis Belle”, 324th Squadron.
Target: the U-boat base at Keroman, Lorient, France.
This is her crew’s 25th mission. Finish it and they go home.`;
  let typing = 0, on = false, run = null, shown = null, cur = null, ended = false;
  const roll = (box, name) => { const v = box.querySelector('video'); if (!v.src) v.src = film(name); v.play().catch(() => {}); };
  const shut = (box) => { box.classList.remove('on'); box.querySelector('video').pause(); };
  function briefing() {
    document.activeElement?.blur?.();
    S.mode = 'brief'; document.body.dataset.mode = 'brief';
    brief.classList.add('on'); roll(brief, 'officer-order');
    const p = brief.querySelector('.typed'); let i = 0;
    clearInterval(typing); p.textContent = '';
    typing = setInterval(() => { p.textContent = TEXT.slice(0, i += 2); if (i >= TEXT.length) clearInterval(typing); }, 36);
    p.onclick = () => { clearInterval(typing); p.textContent = TEXT; };
  }
  function off() { on = false; document.body.classList.remove('mission'); shut(brief); shut(after); box.classList.remove('on'); }
  open.onclick = briefing;
  brief.querySelector('[data-go]').onclick = () => {
    clearInterval(typing); shut(brief);
    on = true; ended = false; run = null; document.body.classList.add('mission');
    S.mode = 'title'; start();
  };
  brief.querySelector('[data-back]').onclick = () => { clearInterval(typing); off(); S.mode = 'title'; document.body.dataset.mode = 'title'; };
  after.querySelector('[data-again]').onclick = () => { shut(after); ended = false; run = null; start(); };
  after.querySelector('[data-back]').onclick = () => { off(); leave(); };

  return {
    get on() { return on; },
    update(battle, mode, dt) {
      if (!on) return;
      if (mode === 'title' || mode === 'room') return off();
      if (mode === 'results') {
        if (ended) return;
        ended = true; box.classList.remove('on');
        const p = after.querySelector('.yours');
        p.textContent = battle.phase === 'won' ? 'You brought her through.' : 'In your run she did not make it. In the real one, she did.';
        after.classList.add('on'); roll(after, 'smoke');
        return;
      }
      if (battle !== run) { run = battle; shown = new Set(); cur = null; box.classList.remove('on'); }
      if (mode !== 'play') return;
      CUES.forEach((c, i) => {
        if (shown.has(i)) return;
        if (c.drop !== undefined ? !((battle.phase === 'drop' || battle.phase === 'won') && battle.phaseT >= c.drop) : !(battle.phase === 'run' && battle.t >= c.at)) return;
        shown.add(i);
        if (c.at !== undefined && battle.t > c.at + 12) return;   // the clock jumped past it
        cur = {t: c.drop !== undefined ? 5 : 8.5};
        box.querySelector('b').textContent = c.head; box.querySelector('span').textContent = c.text; box.querySelector('i').textContent = c.by;
        box.classList.add('on');
      });
      if (cur && (cur.t -= dt) <= 0) { cur = null; box.classList.remove('on'); }
    },
  };
}
