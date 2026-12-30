// arcade-profile: who you are in the arcade. A first visit walks in at once as a GUEST (a cute random name, a random hero: guest.js, nothing
// sent anywhere); MAKE YOUR PROFILE is offered later from the hall's profile board and the menu (marketing 12-21: a form at the door lost phone
// players). The card: a name and one of the Meshy heroes as
// your avatar (RJ 12-15: "when you start the lobby, let's create your profile. Select your avatar"; "it's not an avatar that matters,
// it's just your profile"). The avatar is only your look in the halls: other players walk beside it and it changes nothing in any game
// (Boss Ripper keeps its own hero pick, and a hero locked there stays locked there). Every Meshy hero can be picked here.
// It is kept in the save as picks.avatar (an index into ROSTER) and name; the top bar's chip and the menu open the card again.
//   keys on the card: arrows move, Enter / Space picks and enters, Esc closes (once a profile exists). A gamepad: stick moves, A enters.
import {ROSTER} from '../void-titan/sim.js';
import {CHARS, CHAR0, isChar, charOf, charImg} from './chars.js';
const hasSecret = () => { try { return JSON.parse(localStorage.getItem('anchor-arcade-unlocks-v1') || '{}').secretPrize === true; } catch (e) { return false; } };   // same key as claw.js UNLOCKS_KEY (not imported: profile.js stays light)

export const CUTE = CHARS.map((r, i) => (r.group === 'CUTE' ? CHAR0 + i : -1)).filter((i) => i >= 0);
const HEROES = ROSTER.map((r, i) => (r.stick ? -1 : i)).filter((i) => i >= 0);
// Picker order: cute first (new visitors get CUTE, guest.js), then KIDS, the grown-up groups TOUGH (the Suds crew) and SHOW (the Smashed TV people), SILLY, HEROES.
// RJ 12-29: cute is the default "with a few for boys and men". Left out of the card (still walk the hall if sent): Coach, a bare midriff and not a heroic look at the bar.
export const LEFT_OUT = ['coach'];
const inGroup = (g) => CHARS.map((r, i) => (r.group === g && !LEFT_OUT.includes(r.id) ? CHAR0 + i : -1)).filter((i) => i >= 0);
const GROUPS = [['CUTE', inGroup('CUTE')], ['KIDS', inGroup('KIDS')], ['TOUGH', inGroup('SUDS CREW')], ['SHOW', inGroup('SHOW PEOPLE')], ['SILLY', inGroup('SILLY')], ['HEROES', HEROES]].filter(([, l]) => l.length);
export const AVATARS = GROUPS.flatMap(([, l]) => l);   // the Meshy heroes, not the drawn stick figures
const rowOf = (ch) => charOf(ch) || ROSTER[ch];
export const avatarImg = (ch) => isChar(ch) ? charImg(ch) : new URL('./avatars/' + ROSTER[ch].n.toLowerCase() + '.webp', import.meta.url).href;
export const isAvatar = (c) => Number.isInteger(c) && AVATARS.includes(c);
export const cleanName = (v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 14);
const ROLE = {DPS: 'Damage', TANK: 'Tank', SUP: 'Support', HEAL: 'Healer'};

// save: the game's save; lobby: lobby.js; first: the avatar to show picked when there is none yet; layout(): 'side' | 'sheet'
// onShot(o): where the camera stands while the card is up; onClose(made): the card went away (made = the profile was saved)
export function createProfile({save, lobby, sfx, first, onShot, onClose}) {
  const $ = (s) => document.querySelector(s), box = $('#profile'), grid = $('#pfGrid'), name = $('#lName');
  if (!box || !grid || !name) {   // a page of the hall's code without the card: the saved avatar, nothing to open
    const c = isAvatar(save.data.picks.avatar) ? save.data.picks.avatar : isAvatar(first) ? first : AVATARS[0];
    return {open() {}, close() {}, isOpen: () => false, gamepad() {}, made: true, pick: c, chip() {}};
  }
  let pick = isAvatar(save.data.picks.avatar) ? save.data.picks.avatar : isAvatar(first) ? first : AVATARS[0];
  try { sessionStorage.setItem('arcade.wear', pick); } catch (e) { /* blocked storage */ }   // who walks the hall in this tab, a visitor without a profile too: the games read it (volley/hero.js)
  const tiles = new Map();
  for (const [group, list] of GROUPS) {
    const hd = document.createElement('div'); hd.className = 'pfhead'; hd.textContent = group; hd.setAttribute('role', 'presentation'); grid.appendChild(hd);
  for (const ch of list) {
    const r = rowOf(ch), b = document.createElement('button');
    b.type = 'button'; b.className = 'pftile'; b.dataset.ch = ch; b.setAttribute('role', 'option'); b.style.setProperty('--c', r.col);
    b.setAttribute('aria-label', r.n); b.title = r.n;
    const img = document.createElement('img'); img.src = avatarImg(ch); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
    const nm = document.createElement('span'); nm.textContent = r.n;
    b.append(img, nm); b.onclick = () => { if (pick === ch) done(); else choose(ch, true); };
    grid.appendChild(b); tiles.set(ch, b);
  } }
  function paint() {
    const r = rowOf(pick);
    for (const [ch, b] of tiles) b.setAttribute('aria-selected', String(ch === pick));
    $('#pfPic').src = avatarImg(pick); $('#pfPic').alt = r.n; $('#pfHero').textContent = r.n; $('#pfRole').textContent = isChar(pick) ? r.group.toLowerCase() : (r.ic ? r.ic + ' ' : '') + (ROLE[r.role] || r.role);
    box.style.setProperty('--c', r.col);
    chip();
  }
  // the top bar's chip: your portrait and your name
  function chip() {
    const c = isAvatar(save.data.picks.avatar) ? save.data.picks.avatar : pick;
    $('#lMePic').src = avatarImg(c); $('#lMeName').textContent = (hasSecret() ? '\u2605 ' : '') + (cleanName(name.value) || save.data.name || 'Player');   // the star: the claw's secret prize was won on this device (claw.js)
  }
  addEventListener('arcade-unlock', () => chip());
  function choose(ch, live) {
    if (!isAvatar(ch)) return; pick = ch; paint();
    if (live) { lobby.setHero(ch, true); if (sfx) sfx.play('ui_click'); tiles.get(ch).focus({preventScroll: false}); }
  }
  let made = isAvatar(save.data.picks.avatar);
  const isOpen = () => !box.hidden;
  let guest = null;   // what the player walks as before a profile exists: {pick, name}; closing the card puts it back
  function open() {
    if (isOpen()) return;
    pick = isAvatar(save.data.picks.avatar) ? save.data.picks.avatar : pick;
    name.value = cleanName(name.value) || save.data.name || '';
    if (!made) guest = {pick, name: name.value};
    $('#pfTitle').textContent = made ? 'YOUR PROFILE' : 'MAKE YOUR PROFILE';
    $('#pfGo').textContent = made ? 'DONE' : box.dataset.enter || 'SAVE MY PROFILE';
    $('#pfClose').hidden = false;
    box.hidden = false; lobby.halt(); paint(); onShot(true);
    requestAnimationFrame(() => { const t = tiles.get(pick); if (t) t.scrollIntoView({block: 'nearest'}); (made ? t : $('#pfGo')).focus({preventScroll: true}); });
  }
  function close(keep) {
    if (!isOpen()) return;
    if (!keep) {   // closed without DONE: back to the profile as it was saved
      if (isAvatar(save.data.picks.avatar) && save.data.picks.avatar !== pick) { pick = save.data.picks.avatar; lobby.setHero(pick); }
      else if (!made && guest) { pick = guest.pick; lobby.setHero(pick); }
      name.value = made ? save.data.name || name.value : guest ? guest.name : name.value;
    }
    box.hidden = true; onShot(false); paint(); onClose(keep);
  }
  function done() {
    const v = cleanName(name.value) || save.data.name || ('Player' + Math.floor(100 + Math.random() * 900));
    name.value = v;
    const was = {n: save.data.name, a: save.data.picks.avatar}, wasMade = made;
    save.data.name = v; save.data.picks.avatar = pick;
    if (was.n !== v || was.a !== pick || !wasMade) save.save('profile');
    if (was.n !== v || !wasMade) lobby.setName(v);
    lobby.setHero(pick);
    if (sfx) sfx.play('ui_confirm');
    made = true; close(true);
  }
  $('#pfGo').onclick = done;
  $('#pfClose').onclick = () => close(false);
  $('#pfDice').onclick = () => { let c = pick; while (c === pick && AVATARS.length > 1) c = AVATARS[Math.floor(Math.random() * AVATARS.length)]; choose(c, true); };
  name.addEventListener('input', chip);
  name.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); done(); } else if (e.key === 'Escape') { e.preventDefault(); close(false); } });
  // arrows move across the grid as it is laid out (the column count is read from the page, so a phone's 4 and a desktop's 5 both work)
  function step(dx, dy) {
    const list = [...tiles.keys()], i = list.indexOf(pick);
    let j = i + dx;
    if (dy) {   // up and down over the groups' headings: the nearest tile of the next line, as it is laid out
      const at = (ch) => { const e = tiles.get(ch); return [e.offsetLeft, e.offsetTop]; }, [x0, y0] = at(pick), ys = list.map((ch) => at(ch)[1]).filter((y) => (y - y0) * dy > 4), y1 = ys.length ? (dy > 0 ? Math.min(...ys) : Math.max(...ys)) : null;
      if (y1 !== null) j = list.map((ch, k) => [k, at(ch)]).filter(([, p]) => p[1] === y1).sort((a, b) => Math.abs(a[1][0] - x0) - Math.abs(b[1][0] - x0))[0][0];
    }
    j = Math.max(0, Math.min(list.length - 1, j)); if (j !== i) choose(list[j], true);
  }
  addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.target === name) return;
    const k = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
    if (k) { e.preventDefault(); e.stopImmediatePropagation(); step(...k); }
    else if (e.key === 'Enter' && e.target.id !== 'pfClose' && e.target.id !== 'pfDice') { e.preventDefault(); e.stopImmediatePropagation(); done(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(false); }
    else e.stopImmediatePropagation();   // the hall's own keys (walk, E, F, Esc menu) wait while the card is up
  }, true);
  // a gamepad: the stick steps (one step a push), A enters, B closes
  const pads = [];   // each pad's own
  function gamepad(g) {
    const pad = pads[g.index || 0] || (pads[g.index || 0] = {m: false, a: false, b: false});
    const x = g.axes[0] || 0, y = g.axes[1] || 0, moved = Math.abs(x) > 0.5 || Math.abs(y) > 0.5, A = !!(g.buttons[0] && g.buttons[0].pressed), B = !!(g.buttons[1] && g.buttons[1].pressed);
    if (moved && !pad.m) step(Math.abs(x) > Math.abs(y) ? Math.sign(x) : 0, Math.abs(y) >= Math.abs(x) ? Math.sign(y) : 0);
    if (A && !pad.a) done(); if (B && !pad.b) close(false);
    pad.m = moved; pad.a = A; pad.b = B;
  }
  paint();
  return {open, close, isOpen, gamepad, get made() { return made; }, get pick() { return pick; }, chip};
}
