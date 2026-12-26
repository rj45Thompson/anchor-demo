import {page} from './_page.mjs'; import {check} from './_lib.mjs';
function game(o) { const p = page(o); let threw = p.error && p.error.name; if (typeof p.$('#go').onclick === 'function') { p.$('#go').onclick(); for (let i = 0; i < 60; i++) p.frame(16.7); } return {p, threw}; }
{ const {p, threw} = game(); check(!threw && p.ev('state') === 'play', 'control: PLAY starts a run', p.ev('state')); try { for (let i = 0; i < 3; i++) p.ev('hurt()'); } catch (e) { console.log(e.name); }
  check(p.ev('state') === 'over' && !p.$('#cover').hidden, 'control: the third ship lost brings up the score and PLAY AGAIN', 'card up=' + !p.$('#cover').hidden); }
{ const {p, threw} = game({noWrite: true}); let err = ''; for (let i = 0; i < 3; i++) try { p.ev('hurt()'); } catch (e) { err = e.name; }
  for (let i = 0; i < 120; i++) p.frame(16.7);
  check(!p.$('#cover').hidden, 'storage full: the third ship lost brings up the score and PLAY AGAIN', `card up=${!p.$('#cover').hidden}, state=${p.ev('state')}, pause button hidden=${p.$('#bPause').hidden}, thrown=${err}`); }
{ const {p, threw} = game({blocked: true}); check(!threw && typeof p.$('#go').onclick === 'function', 'site data blocked: PLAY starts a run', `script stopped with ${threw}, PLAY button wired=${typeof p.$('#go').onclick === 'function'}`); }
