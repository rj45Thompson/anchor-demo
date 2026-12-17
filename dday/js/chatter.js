// The crew on the interphone, reacting to what is happening: clock calls, positions, the language they had.
// Written for the game and labelled so. Never give one of these lines a real man's name as its speaker.
// Voiced where the 1944 film already has a man saying it (voice/); subtitled always.
const L = {
  kill: ['Nice shooting, {seat}!', 'Splash one, {seat}!', 'He’s burning. He’s going in.', 'You got that son of a bitch, {seat}!', 'That’s one kraut bastard going home in a box.'],
  streak: ['Give those bastards hell, {seat}!', 'Jesus Christ, {seat}, leave some for the rest of us!', 'Give ’em hell! Give the fuckers hell!'],
  miss: ['He was right on top of you, {seat}! Lead the son of a bitch!', 'Goddamn it, {seat}, lead him!', 'You had him! You fucking had him!'],
  flak: ['Flak! Goddamn, that was close.', 'They’ve got our altitude.', 'Christ, you could walk on that stuff.'],
  friend: ['{ship} is hit. Come on, get out of there.', 'She’s burning. Count the chutes. Somebody count the chutes.', 'They got {ship}. Oh, Christ, they got {ship}.'],
  run: ['It’s going to get hot. We need those fighters down now, son.', 'Bomb run. Keep those fuckers off the nose.'],
  low: ['She won’t take much more. Keep them off us!', 'We’re shot to hell back here. Keep firing!'],
};
const SEAT = {top: 'top', ball: 'ball', tail: 'tail'};
const CALLS = {12: null, 1: 'one-high', 3: 'three', 6: 'six-high', 9: 'nine', 10: 'ten', 11: 'eleven'};
const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export function makeChatter(sound, TARGET_AT) {
  const css = document.createElement('style');
  css.textContent = `#chatter { position: absolute; left: 50%; bottom: 29%; transform: translateX(-50%); box-sizing: border-box; width: max-content; max-width: min(520px, 52vw); text-align: center; font: 16px/1.35 "Special Elite", "Courier New", monospace; color: #f0e7cc; text-shadow: 0 1px 3px #000, 0 0 10px #000; pointer-events: none; opacity: 0; transition: opacity .25s; }
    #chatter.on { opacity: 1; }
    #chatter b { display: block; font: 9px var(--stencil); font-weight: 400; letter-spacing: .22em; color: var(--amber); }
    @media (orientation: portrait) { #chatter { max-width: 84vw; bottom: auto; top: 36%; } }
    @media (orientation: landscape) and (max-height: 520px) { #chatter { font-size: 12.5px; max-width: 40vw; bottom: auto; top: 118px; } }`;
  document.head.append(css);
  const box = document.createElement('div');
  box.id = 'chatter';
  box.innerHTML = '<b>Crew on the intercom · dramatized</b><span></span>';
  document.querySelector('#hud').append(box);
  const text = box.querySelector('span'), bufs = {};
  let t = 0, gap = 0, show = 0, run = null, kills = 0, recent = [], contact = false, saidRun, saidLow, fired = 0, close = null, states = new Map();
  const log = [];
  function voice(name) {
    const ctx = sound.ctx;
    if (!ctx || ctx.state !== 'running' || !name) return;
    const play = (b) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.6; g.gain.value = 0.9;
      s.connect(f); f.connect(g); g.connect(sound.dry); s.start();
    };
    if (bufs[name]) return play(bufs[name]);
    fetch(new URL(`../voice/${name}.mp3`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); })
      .then((b) => ctx.decodeAudioData(b)).then((b) => { bufs[name] = b; play(b); }).catch((e) => console.error('D-Day voice', e));
  }
  function say(kind, line, clip, urgent = false) {
    if (gap > 0 && !urgent) return;
    log.push(kind);
    text.textContent = line; box.classList.add('on'); show = 3.6; gap = 4.2;
    voice(clip);
  }
  const pick = (kind, vars = {}) => { const a = L[kind]; return a[Math.floor(Math.random() * a.length)].replace(/\{(\w+)\}/g, (_, k) => vars[k]); };
  return {
    log,
    flak() { if (Math.random() < 0.6) say('flak', pick('flak'), 'watch-out'); },
    update(dt, battle, S) {
      t += dt; gap -= dt;
      if (show > 0 && (show -= dt) <= 0) box.classList.remove('on');
      if (battle !== run) { run = battle; kills = 0; recent = []; contact = false; saidRun = saidLow = false; states = new Map(); close = null; box.classList.remove('on'); }
      if (S.mode !== 'play' || battle.phase !== 'run') return;
      const covered = document.querySelector('#record.on, #cut.on');
      box.style.visibility = covered ? 'hidden' : '';
      const seat = SEAT[S.station] || 'gunner';
      const live = battle.enemies.filter((e) => e.state !== 'down');
      if (live.length && !contact) {
        contact = true;
        const [x, y, z] = live[0].p, h = (Math.round(Math.atan2(x, -z) / (Math.PI / 6)) + 12) % 12 || 12, el = Math.atan2(y, Math.hypot(x, z));
        say('contact', `Bandits, ${WORD[h]} o’clock${el > 0.15 ? ' high' : el < -0.15 ? ' low' : ''}!`, CALLS[h], true);
      }
      if (!live.length) contact = false;
      if (battle.kills > kills) {
        kills = battle.kills; recent = recent.filter((k) => t - k < 20); recent.push(t);
        if (recent.length >= 3) { recent = []; say('streak', pick('streak', {seat}), 'got-him', true); }
        else if (Math.random() < 0.7) say('kill', pick('kill', {seat}), 'got-him');
      }
      if (S.firing) fired = t;
      // an easy one: he came inside 260 m while you were shooting, and he is flying away
      const near = live.find((e) => Math.hypot(...e.p) < 260);
      if (near && t - fired < 0.3) close = near;
      if (close && live.includes(close) && Math.hypot(...close.p) > 520) { say('miss', pick('miss', {seat}), 'on-him'); close = null; }
      if (close && !live.includes(close)) close = null;
      for (const s of battle.squad.ships) {
        const was = states.get(s.id);
        if (was === 'ok' && (s.state === 'hit' || s.state === 'fire') && s.by !== 'you') say('friend', pick('friend', {ship: s.name}), 'get-out');
        states.set(s.id, s.state);
      }
      if (!saidRun && TARGET_AT - battle.t < 60) { saidRun = true; say('run', pick('run'), 'watch-out', true); }
      if (!saidLow && battle.damage > 75) { saidLow = true; say('low', pick('low'), 'engine-fire', true); }
    },
  };
}
