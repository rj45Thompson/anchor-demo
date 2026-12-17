// The officer's orders: three short pop-ups of real 1943 briefing film with the order as a subtitle. They never stop the game or take input.
import {FLAK} from './rules.js';

const CUES = [
  {at: 2.5, secs: 6, clip: 'order', text: 'Gentlemen, your target for tonight: the rail yards behind Normandy. Not one German train reaches those beaches.'},
  {at: FLAK.from, secs: 5.5, clip: 'flak', text: 'You will meet flak from here in. Hold your formation. Nobody turns for home.'},
  {at: 300, secs: 6, clip: 'bombs', text: 'On the bomb run you fly straight and level until it is done. Gunners, keep them off the bombardier.'},
];
const LATE = 8;   // a cue the clock has run this far past is stale and is not shown

export function makeOfficer() {
  const css = document.createElement('style');
  css.textContent = `#officer { position: absolute; left: 196px; top: 46%; width: min(250px, 19vw); border: 12px solid transparent; border-image: url(art/panel.png) 34 fill / 12px; opacity: 0; visibility: hidden; transition: opacity .35s, visibility 0s .35s; }
    #officer.on { opacity: 1; visibility: visible; transition: opacity .35s; }
    #officer[data-off] { display: none; }
    #officer b { display: block; font: 11px var(--stencil); font-weight: 400; letter-spacing: .22em; color: var(--amber); margin: 0 0 5px; text-align: center; }
    #officer div { position: relative; overflow: hidden; aspect-ratio: 4 / 3; background: #0b0c08; box-shadow: 0 0 0 2px #8a7640; }
    #officer video { display: block; width: 100%; height: 100%; object-fit: cover; filter: sepia(.45) contrast(1.08) brightness(.95) saturate(.8); animation: officer-flicker 1.7s steps(6) infinite; }
    #officer div::after { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 50%, #0000 55%, #000a 100%); }
    @keyframes officer-flicker { 0%, 100% { opacity: 1; } 34% { opacity: .9; } 67% { opacity: .96; } }
    #officer p { padding: 6px 2px 2px; font-size: 14px; line-height: 1.35; text-align: center; color: var(--paper); }
    body.coop #officer { left: 50%; top: 10px; transform: translateX(-50%); width: min(210px, 15vw, 26vh); }
    body.coop #officer p { font-size: 12px; }
    body.touch:not(.coop) #officer { left: 10px; top: 36%; width: min(170px, 24vw); }
    body.touch #officer p { font-size: 10px; }`;
  const box = document.createElement('aside');
  box.id = 'officer';
  box.innerHTML = '<b>ORDERS</b><div></div><p></p>';
  document.head.append(css);
  document.querySelector('#hud').append(box);
  const clips = CUES.map((c) => {
    const v = document.createElement('video');
    Object.assign(v, {muted: true, loop: true, playsInline: true, preload: 'auto'});
    const fail = (e) => { if (v.dead) return; v.dead = true; console.error(`D-Day: the officer film "${c.clip}" could not be played`, e); if (cur?.v === v) drop(); };
    v.fail = fail;
    v.addEventListener('error', () => fail(v.error));
    v.src = new URL(`../video/officer-${c.clip}.mp4`, import.meta.url).href;
    return v;
  });
  let run = null, shown = null, cur = null;
  function drop() {
    cur.v.pause();
    cur = null;
    box.classList.remove('on');
  }
  return function update(battle, mode, dt) {
    if (battle !== run) { run = battle; shown = new Set(); if (cur) drop(); }
    const live = mode === 'play' && battle.phase === 'run';
    box.toggleAttribute('data-off', !live);
    if (!live) { if (cur && !cur.v.paused) cur.v.pause(); return; }
    CUES.forEach((c, i) => {
      if (shown.has(i) || battle.t < c.at) return;
      shown.add(i);
      const v = clips[i];
      if (battle.t > c.at + LATE || v.dead) return;
      if (cur) drop();
      cur = {v, t: c.secs};
      box.querySelector('div').replaceChildren(v);
      box.querySelector('p').textContent = c.text;
      v.currentTime = 0;
    });
    if (!cur) return;
    if (cur.v.paused && !cur.asked) {
      const me = cur;
      me.asked = true;
      me.v.play().then(() => { me.asked = false; }, (e) => { me.asked = false; if (e.name !== 'AbortError') me.v.fail(e); });
    }
    // nothing is shown until there is a picture to show
    if (cur.v.readyState < 2) return;
    box.classList.add('on');
    cur.t -= dt;
    if (cur.t <= 0) drop();
  };
}
