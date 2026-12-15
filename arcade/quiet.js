// A hidden tab (another tab, a locked phone) makes no sound: Web Audio plays on there unless it is stopped. Load this as a
// plain script before the game's own, so it sees every AudioContext the game makes. What was stopped starts again on return;
// a context the game had stopped itself stays stopped.
(() => {
  const Base = window.AudioContext || window.webkitAudioContext;
  if (!Base) return;
  const all = [], media = [];
  let held = [];
  const Quiet = class extends Base {
    constructor(...a) { super(...a); all.push(this); if (document.hidden) { held.push(this); super.suspend(); } }
    // a game that wakes its sound from a timer must not do so while nobody is looking
    resume() { if (!document.hidden) return super.resume(); if (!held.includes(this)) held.push(this); return Promise.resolve(); }
    // an <audio> element played through a context would run on in silence: it is paused with it
    createMediaElementSource(el) { media.push(el); return super.createMediaElementSource(el); }
  };
  window.AudioContext = Quiet;
  if (window.webkitAudioContext) window.webkitAudioContext = Quiet;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      held = [...all.filter((c) => c.state === 'running'), ...media.filter((m) => !m.paused)];
      for (const x of held) x.pause ? x.pause() : x.suspend();
    } else {
      for (const x of held) Promise.resolve(x.play ? x.play() : x.resume()).catch((e) => console.warn('quiet', e));
      held = [];
    }
  });
})();
