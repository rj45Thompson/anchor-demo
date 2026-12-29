// overlay.js - the page's own notes over the WebGPU canvas, for what only the page knows. The renderer draws the HUD and every menu
// screen from the ported HudViewModel and MenuModel; this layer adds what is not in the model: which devices sit in each seat on the
// join screen, whether phones can join (and why not, use case 2b), the keys, whether the browser is holding the sound back, and the
// controls & credits panel (TITLE_UC.md UC-T1) with the credits the CC-BY models ask for (app/credits.js). The title's foot is one
// line, so it never stands over the subtitle. It only READS; it decides nothing. The page is rebuilt only when
// what it shows changed.
import { MODEL_CREDITS, CC_BY_4, OWN_MODELS, SOUND_CREDITS, CC0 } from './credits.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Small line icons for the how-to card (24-unit view box, drawn in the text colour): this game's own, built here.
const ICON = Object.freeze({
  keys: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h1M10 10h1M14 10h1M18 10h0M7 14h10"/>',
  mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v6"/>',
  touch: '<path d="M9 11V5a1.5 1.5 0 0 1 3 0v6M12 10V9a1.5 1.5 0 0 1 3 0v2M15 11a1.5 1.5 0 0 1 3 0v3a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-2-4a1.5 1.5 0 0 1 2.5-1.5L9 15"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
});
const icon = (k) => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + '</svg>';

/** What each kind of control does, one line each (the how-to card on the join screen). The bindings are the page's own: keys
 *  core/controller/KeyBindings.js (P1's keys now: s.keysHowto replaces the keys row), mouse input.js (left acts, right click turns, middle is ready, the wheel zooms), touch
 *  controls.js TouchPad, phones PhonePad's A/B/Y. */
const HOWTO_ROWS = Object.freeze({
  // BOMBER_UC.md: one tool a beat (no tool swap); the bombs, B's grab and its defuse are the RAID's
  keys: 'WASD move, Space place / fire / bomb, R turn, F grab bomb (hold: defuse), Tab / Q walk out, 1-4 shop',
  mouse: 'Click place / fire / bomb, right click turn or grab a bomb (hold: defuse), the buttons below: shop, ready, leave the castle',
  touch: 'Stick move, A place / fire / bomb, B turn or grab bomb (hold: defuse), Y ready, or in battle leave the castle / man the guns; pinch to zoom',
  phone: 'Scan the code, A joins; A place / fire / bomb, B turn or grab bomb (hold: defuse), Y ready or leave the castle',
});

/** A how-to row: the keys row from the bindings now when the page passes them (s.keysHowto), the others as written. */
const howtoRow = (k, s) => (k === 'keys' && s.keysHowto ? s.keysHowto : HOWTO_ROWS[k]);

/** The name each how-to row goes under on the controls page. */
const HOWTO_LABEL = Object.freeze({ keys: 'Keyboard', mouse: 'Mouse', touch: 'Touch', phone: 'Phones' });

/** The controls & credits panel's pages, in the order of MenuModel.InfoPages (checked in Overlay's constructor). */
const INFO_PAGES = Object.freeze(['CONTROLS', 'CREDITS']);

/** The devices the how-to card explains for a CONTROLS mode on this device (touchFirst: a phone or tablet, controls.js). */
export function howtoDevices(mode, touchFirst) {
  const here = touchFirst ? ['touch'] : ['keys', 'mouse'];
  if (mode === 'local') return here;
  if (mode === 'phones') return ['phone'];
  if (mode === 'both') return [...here, 'phone'];
  throw new Error('overlay.js: no how-to for controls mode "' + mode + '"');
}

/** The first match's hint for each phase (by the ported Phase name), and how to do it with a touch screen or a desk. */
// desk(k): k(action) is player 1's keys for a movable action now (core/controller/KeyBindings.js label), so a rebind shows here too
export const PHASE_HINTS = Object.freeze({
  Claim: { say: 'Pick a castle', touch: 'tap one', desk: (k) => 'click one, or walk there and press ' + k('confirm') + ' / A' },
  Cannons: { say: 'Place cannons inside your walls', touch: 'drag one in, lift to place; then Y', desk: (k) => 'click inside, then Ready (' + k('ready') + ' / Y)' },
  Battle: { say: 'Fire at ships', touch: 'tap a ship', desk: (k) => 'click a ship, or aim and press ' + k('confirm') },
  // BOMBER_UC.md step 1: the RAID's strip says what to do there
  Raid: { say: 'Bomb the raiders', touch: 'stick walks, A drops a bomb, B grabs one (hold: defuse)',
          desk: (k) => k('up') + k('left') + k('down') + k('right') + ' walk, ' + k('confirm') + ' drops a bomb, ' + k('grab') + ' grabs one (hold: defuse)' },
  // VOXEL_UC.md UC-V4 step 4: the RAID with no raider left, only thrown blocks
  Clear: { say: 'Bomb the fallen blocks', touch: 'stick walks, A drops a bomb', desk: (k) => k('up') + k('left') + k('down') + k('right') + ' walk, ' + k('confirm') + ' drops a bomb' },
  // POLISH_UC.md UC-PL35 step 1: REPAIR with the player's ring intact has nothing to close
  RepairClosed: { say: 'Your walls are closed', touch: 'get ready: the next battle is coming', desk: (k) => 'the next battle is coming; 1-4 shop' },
  Repair: { say: 'Close the ring with pieces', touch: 'tap the hole, tap again to build', desk: (k) => 'click to place, ' + k('rotate') + ' turns; 1-4 shop' },
});

/** The CSS zoom an element is drawn at (TEXT SIZE, style.css --ts): a px offset written to its style is multiplied by it, so a place
 *  in the window's px is divided by it first. */
export function zoomOf(el) {
  const z = Number(getComputedStyle(el).zoom);
  if (!(z > 0)) throw new Error('overlay.js: the element has no readable zoom: ' + getComputedStyle(el).zoom);
  return z;
}

/** A phone-sized window: the same query style.css shrinks the strip with. */
const COMPACT = () => matchMedia('(max-width: 639px), (max-height: 559px)').matches;

/** The first-match hint strip: one line under the top bar in the first round of the first match a player plays on this page, the
 *  phase's goal and how to do it; it fades out when that round ends and does not come back. It is its own element (not the overlay's
 *  rebuilt HTML) so it can fade, and its screen rect is one of the camera's cover rects (main.js), so the camera frames round it. */
/** UC-PL15: the first round's pointer: a bobbing gold arrow with a few words, over the thing to look at (null hides it). */
/** A small raider (a helmeted grunt), drawn here: the picture beside the because-line. */
const RAIDER_ICON = '<svg class="craider" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3 11a7 7 0 0 1 14 0z" fill="#c8402f"/><rect x="2.5" y="10" width="15" height="2.4" rx="1" fill="#7a2218"/><circle cx="10" cy="14.4" r="4.4" fill="#e8b98a"/><circle cx="8.2" cy="14.2" r="1" fill="#222"/><circle cx="11.8" cy="14.2" r="1" fill="#222"/><path d="M7.4 16.6q2.6 1.5 5.2 0" stroke="#222" stroke-width="1" fill="none"/></svg>';

export class CoachArrow {
  constructor(parent) {
    const el = document.createElement('div');
    el.className = 'coach'; el.hidden = true; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span class="csay"><span class="cmain"></span><span class="cwhy" hidden>' + RAIDER_ICON + '<span class="cwhytext"></span></span><span class="cgoal" hidden></span></span><span class="carrow">▼</span>';
    parent.appendChild(el);
    this.el = el; this.say = el.firstChild.firstChild; this.whyEl = el.firstChild.children[1]; this.whyText = this.whyEl.lastChild; this.goalEl = el.firstChild.lastChild; this.goal = ''; this.arrow = el.lastChild; this.text = ''; this.why = ''; this.below = false;
  }
  /** target: { x, y, say } in CSS px of the page, or null. */
  set(target) {
    const el = this.el;
    if (!target) { el.hidden = true; return; }
    if (target.say !== this.text) { this.text = target.say; this.say.textContent = target.say; }
    const goal = target.goal || ''; if (goal !== this.goal) { this.goal = goal; this.goalEl.textContent = goal; this.goalEl.hidden = !goal; }
    const why = target.why || ''; if (why !== this.why) { this.why = why; this.whyText.textContent = why; this.whyEl.hidden = !why; }
    el.hidden = false; el.classList.toggle('live', !!target.live);
    const W = window.innerWidth, H = window.innerHeight, half = Math.max(80, el.offsetWidth / 2 + 6), x = Math.min(W - half, Math.max(half, target.x)), y = Math.min(H - 60, Math.max(target.above ? 90 : 20, target.y));
    // under the top banners the arrow stands BELOW the target and points up, so its words never cover "CHOOSE YOUR HOME CASTLE"
    // a gap near the top of the screen (under the hint strip): the plate goes BESIDE the arrow, on the side away from the screen's middle
    if (target.side) {
      const left = target.x > W / 2, cls = left ? 'side left' : 'side right';
      if (this.cls !== cls) { this.cls = cls; el.className = 'coach ' + cls; this.arrow.textContent = left ? '\u25B6' : '\u25C0'; this.below = null; }
      el.style.left = Math.round(target.x + (left ? -1 : 1) * ((target.halfW || 10) + 2)) + 'px'; el.style.top = Math.round(Math.min(H - 60, Math.max(20, (target.cy ?? target.y) + (target.above === false ? 40 : -4)))) + 'px'; el.hidden = false; return;
    }
    if (this.cls) { this.cls = null; el.className = 'coach'; this.below = null; }
    const below = target.above === undefined ? y < 260 : !target.above;
    if (below !== this.below) { this.below = below; el.classList.toggle('below', below); this.arrow.textContent = below ? '\u25B2' : '\u25BC'; }
    el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(below ? (target.bottom !== undefined ? target.bottom : y + 62) : y) + 'px';
    el.hidden = false;
  }
}

export class HintStrip {
  constructor(parent) {
    const el = document.createElement('div');
    el.className = 'hint'; el.hidden = true; el.setAttribute('role', 'status');
    parent.appendChild(el);
    this.el = el; this.text = ''; this.on = false;
  }
  /** phase: the Phase name or null (nothing to say); touch: say it for a touch screen; fading: the hint round is over; key(action):
   *  player 1's keys now (the desk line names them). */
  set(phase, touch, fading, key, goals = []) {
    const h = phase ? PHASE_HINTS[phase] : null;
    // TUTORIAL_UC.md UC-T2: the phase's goals after it, each ticked when the player has done it (core FirstMatchGuide). On a compact
    // screen (style.css's phone query) only the goal in hand: the whole list made the strip two lines on a 412 px tall phone, and the
    // camera, which frames below the strip, zoomed out to 33.6 squares (run_page camera, 11-11)
    if (goals.length > 1 && COMPACT()) { const open = goals.find((g) => !g.done); goals = [open || goals[goals.length - 1]]; }
    const list = goals.map((g) => (g.done ? '1' : '0') + g.say + (g.count ? ' ' + g.count : '')).join('~');
    const text = h ? h.say + '|' + (touch ? h.touch : h.desk(key)) + '|' + list : '';
    if (text && text !== this.text) {
      const [say, how] = text.split('|');
      this.el.innerHTML = '<b>' + esc(say) + '</b><span>' + esc(how) + '</span>' + (goals.length ? '<span class="goals">'
        + goals.map((g) => '<span class="goal' + (g.done ? ' done' : '') + '" data-goal="' + esc(g.id) + '">' + (g.done ? '✓' : '○') + (g.say === say ? '' : ' ' + esc(g.say))   // POLISH_UC.md UC-PL51: the headline is not said twice
          + (g.count ? ' <i>' + esc(g.count) + '</i>' : '') + '</span>').join('') + '</span>' : '');
    }
    if (text) this.text = text;
    const on = !!text && !fading;
    if (on !== this.on) { this.on = on; this.el.classList.toggle('gone', !on); }
    this.el.hidden = !this.text;
  }
  /** Put the strip `top` CSS px down, centred, then below every rect in `avoid` (DOM rects: the on-screen controls) it would cross. */
  place(top, avoid) {
    let y = top;
    for (let pass = 0; pass < 3; pass++) {
      this.el.style.top = y / zoomOf(this.el) + 'px';
      const r = this.el.getBoundingClientRect();
      const hit = avoid.filter((a) => a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top);
      if (!hit.length) return;
      y = Math.max(...hit.map((a) => a.bottom)) + 6;
    }
    throw new Error('overlay.js: the hint strip found no place clear of the on-screen controls');
  }
  /** Shown (not fading): its rect is kept clear by the camera. */
  get covering() { return this.on && !this.el.hidden; }
  rect() { return this.el.getBoundingClientRect(); }
}

export class Overlay {
  /**
   * @param root      the #ui element
   * @param colours   the players' CSS colours by seat (the renderer's palette: one source)
   * @param Screen    the ported MenuModel's Screen enum
   * @param keyHelp   () => one line per keyboard cluster, from the key bindings now (UC-ST3)
   * @param infoPages the menu's controls & credits pages (MenuModel.InfoPages), checked against the ones drawn here
   */
  constructor(root, colours, Screen, keyHelp, infoPages) {
    if (typeof keyHelp !== 'function') throw new TypeError('overlay.js: keyHelp is a function giving the clusters lines');
    this.root = root; this.colours = colours; this.Screen = Screen; this.keyHelp = keyHelp;
    if (!Array.isArray(infoPages) || infoPages.join() !== INFO_PAGES.join()) throw new Error('overlay.js: the info pages ' + INFO_PAGES.join() + ' are not the menu pages ' + infoPages);
    this.last = '';
  }

  /** s = { screen, inDemo, attract, devices[], phones: {state, reason}, controls: 'local' | 'phones' | 'both', touchControls, touchFirst,
   *  soundNote, soundError (a sound file that did not load, or unreadable sound settings: on the title footer), scoresNote,
   *  phonesAllowed, phonesWhy (the page's host may not allow phones: app/host.js), hostLines [{ id, text, bad }] (the host's lines on
   *  the title footer), settingsButton (the SETTINGS button is offered), settings (the open settings panel: { row, rows: [{ label,
   *  value, level (a volume's percent, else null) }] }, or null), infoButton (the CONTROLS & CREDITS button is offered), info (the
   *  open controls & credits panel: { page }, or null) } */
  render(s) {
    const html = this.build(s);
    if (html !== this.last) {
      this.last = html; this.root.innerHTML = html;
      // a panel with more rows than the screen has room for scrolls them (UC-ST3's KEYS page, a short phone): keep the chosen one in view
      const sel = this.root.querySelector('.srows .srow.sel');
      if (sel) sel.scrollIntoView({ block: 'nearest' });
      // rows below the fold fade out at the panel's foot, so it shows there is more (style.css .srows.more)
      const rows = this.root.querySelector('.srows');
      if (rows) { const more = () => rows.classList.toggle('more', rows.scrollTop + rows.clientHeight < rows.scrollHeight - 2); more(); rows.addEventListener('scroll', more); }
    }
    // the foot's height, for the how-to card that stands above it on a narrow screen (style.css --foot-h)
    const f = this.root.querySelector('.foot'), h = f ? f.offsetHeight : 0;
    if (h !== this.footH) { this.footH = h; this.root.style.setProperty('--foot-h', h + 'px'); }
  }

  build(s) {
    const S = this.Screen;
    const parts = [];
    // the settings panel (SETTINGS_UC.md UC-ST1) stands alone over the dimmed menu: the join screen's foot and how-to card, the title's
    // foot and the scores' note wait under it
    const panel = s.settings || s.info;
    if (s.settings) parts.push(this.settingsPanel(s.settings, s.touchFirst));
    if (s.info) parts.push(this.infoPanel(s.info.page, s));
    if (!panel && !s.attract && s.screen === S.Setup) parts.push(this.seats(s), this.howto(s));
    // the title's foot: one line (UC-T1 step 2), then a sound error and the host's lines; the keys and the credits are in the panel
    if (!panel && !s.attract && s.screen === S.Title && !s.inDemo) parts.push('<div class="keys foot"><div class="brief">'
      + esc(s.touchFirst ? 'Tap to start. CONTROLS & CREDITS explains every control.'
        : 'Keyboard, mouse' + (s.phonesAllowed ? ', gamepads and phones' : ' and gamepads') + '. H or X: controls and credits.') + '</div>'
      + (s.soundError ? '<div class="note sounderr">' + esc(s.soundError) + '</div>' : '')
      + s.hostLines.map((l) => '<div class="hostline' + (l.bad ? ' bad' : '') + '" data-host-line="' + esc(l.id) + '">' + esc(l.text) + '</div>').join('') + '</div>');
    if (!s.settings && s.screen === S.HighScores && s.scoresNote) parts.push('<div class="note foot">' + esc(s.scoresNote) + '</div>');
    if (s.settingsButton) parts.push('<button class="setopen" data-settings="open" aria-label="Settings">SETTINGS<span class="sk">E / Y</span></button>');
    if (s.infoButton) parts.push('<button class="setopen infoopen" data-info="open" aria-label="Controls and credits">CONTROLS &amp; CREDITS<span class="sk">H / X</span></button>');
    if (s.soundNote) parts.push('<div class="corner">' + esc(s.soundNote) + '</div>');
    return parts.join('');
  }

  /** The settings panel: a wooden board in a stone frame (the HUD's panels, UC-L1), one row per setting with its value; a volume
   *  has a ten-step meter and an arrow each side. The rows are plain boxes the pointer passes through to the page (#ui takes no
   *  pointer events): main.js finds the row or arrow under the pointer with settingsHitAt and feeds it to the menu like a HUD row.
   *  st.head (the KEYS page, UC-ST3: 'KEYS'), st.note (what the last key did) and st.help (the line under it) replace the defaults. */
  settingsPanel(st, touch) {
    const rows = st.rows.map((r, i) => {
      const sel = i === st.row ? ' sel' : '';
      let val = '';
      if (r.value) {
        const meter = r.level === null ? '' : '<span class="meter">' + Array.from({ length: 10 }, (_, k) => '<i' + (k < Math.floor(r.level / 10) ? ' class="on"' : '') + '></i>').join('') + '</span>';
        val = r.arrows === false ? '<span class="sval"><span class="skey">' + esc(r.value) + '</span></span>'      // a key, not a value to step (UC-ST3)
          : '<span class="sval"><span class="sarr" data-sstep="-1">◀</span>' + meter + '<span class="snum">' + esc(r.value) + '</span><span class="sarr" data-sstep="1">▶</span></span>';
      }
      return '<div class="srow' + sel + '" data-srow="' + i + '"><span class="slab">' + esc(r.label) + '</span>' + val + '</div>';
    }).join('');
    const head = st.head || 'SETTINGS';
    return '<div class="setdim"></div><div class="settings" role="dialog" aria-label="' + esc(head) + '" data-page="' + esc(head) + '"><div class="sbody"><div class="shead">' + esc(head) + '</div>'
      + '<div class="srows">' + rows + '</div>'
      + (st.note ? '<div class="snote">' + esc(st.note) + '</div>' : '')
      + '<div class="shelp">' + esc(st.help || (touch ? 'Tap a row to change it, or its arrows; BACK closes' : 'Up / down choose, left / right change, B or Backspace goes back'))
      + (touch ? ' <span class="iclose" data-sback="' + (st.rows.length - 1) + '">BACK</span>' : '')   // POLISH_UC.md UC-PL47 step 1: the last row is BACK, below the scroll
      + '</div></div></div>';
  }

  /** The controls & credits panel (UC-T1 steps 3-5): the settings panel's wooden board, two page tabs, the page, and CLOSE. Unlike
   *  the settings rows it takes the pointer itself (style.css .info): the credits are links, and a click on the dim around it closes
   *  it (main.js reads the data-info of what was clicked). */
  infoPanel(page, s) {
    const tabs = INFO_PAGES.map((t, i) => '<span class="itab' + (i === page ? ' sel' : '') + '" data-info="page:' + i + '">' + esc(t) + '</span>').join('');
    let body;
    if (page === 0) {
      const lines = [...this.keyHelp(), (s.phonesAllowed ? 'Gamepads and phones' : 'Gamepads') + ': stick or d-pad move, A place/fire, B rotate/back, Y ready or (in battle) leave the castle / man the guns, X held fast, START pause',
        'Depth charge: on foot in BATTLE, throw a bomb into the sea by a ship to hit it',
        // the how-to rows past the keys (both clusters are listed in full above): the mouse or touch, and phones where they can join
        ...howtoDevices(s.phonesAllowed ? 'both' : 'local', s.touchFirst).filter((k) => k !== 'keys').map((k) => HOWTO_LABEL[k] + ': ' + howtoRow(k, s))];
      if (s.touchFirst) lines.sort((a, b) => b.startsWith(HOWTO_LABEL.touch + ':') - a.startsWith(HOWTO_LABEL.touch + ':'));   // POLISH_UC.md UC-PL46 step 1: a phone's own line first
      body = lines.map((l) => '<div class="iline">' + esc(l) + '</div>').join('');
    } else {
      const link = (c) => (c.url ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.title) + '</a>' : esc(c.title)) + ' by ' + esc(c.author);
      body = '<div class="ihead">MODELS</div>' + MODEL_CREDITS.map((c) => '<div class="iline" data-credit="model">' + link(c) + ' (<a href="' + CC_BY_4 + '" target="_blank" rel="noopener">' + esc(c.licence) + '</a>, Sketchfab)</div>').join('')
        + '<div class="iline">' + esc(OWN_MODELS) + '</div>'
        + '<div class="ihead">SOUNDS</div>' + SOUND_CREDITS.map((c) => '<div class="iline" data-credit="sound">' + link(c) + ' (' + (c.licence ? esc(c.licence) : '<a href="' + CC0 + '" target="_blank" rel="noopener">CC0</a>') + ')</div>').join('');
    }
    return '<div class="setdim idim" data-info="close" data-nogame="1"></div><div class="settings info" data-nogame="1" role="dialog" aria-label="Controls and credits"><div class="sbody">'
      + '<div class="itabs">' + tabs + '</div><div class="ipage" data-page="' + esc(INFO_PAGES[page]) + '">' + body + '</div>'
      + '<div class="shelp">' + (s.touchFirst ? 'Tap a tab to turn the page; CLOSE or tap outside to go back' : 'Left / right turn the page; B, Backspace, Enter or H closes')
      + ' <span class="iclose" data-info="close">CLOSE</span></div></div></div>';
  }

  /** The settings row or arrow under a point (client CSS px), from the boxes drawn last frame: { kind: 'step', row, dir },
   *  { kind: 'row', row } or null - the shapes render/hud.js hitAt gives for the HUD's rows. */
  settingsHitAt(x, y) {
    const inside = (e) => { const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
    const back = this.root.querySelector('.settings [data-sback]');          // first: rows scrolled out of view still have rects here
    if (back && inside(back)) return { kind: 'row', row: Number(back.dataset.sback) };
    for (const row of this.root.querySelectorAll('.settings [data-srow]')) {
      if (!inside(row)) continue;
      const n = Number(row.dataset.srow);
      for (const a of row.querySelectorAll('[data-sstep]')) if (inside(a)) return { kind: 'step', row: n, dir: Number(a.dataset.sstep) };
      return { kind: 'row', row: n };
    }
    return null;
  }

  /** The how-to card on the join screen: the goal in one line, then what each control of the chosen CONTROLS mode does. */
  howto(s) {
    const how = s.touchFirst ? 'Drag to move, tap A to place or fire.' : 'WASD or arrows move, Space places or fires.';   // one line; CONTROLS & CREDITS has every control
    return '<div class="howto"><div class="hhead">HOW TO PLAY</div><div class="hgoal">Wall in your castle, place cannons, sink the ships.</div><div class="hrow"><span>' + esc(how) + '</span></div></div>';
  }

  seats(s) {
    let line = '';
    for (let seat = 0; seat < s.devices.length; seat++) {
      const d = s.devices[seat], dev = [];
      // only what a player has used is named (a phone's join screen said "P1: keys WASD" with no keyboard in sight)
      if (seat === 0 && s.touchControls) dev.push('touch controls');
      if (d.keysUsed) dev.push('keys ' + (s.keysMove ? s.keysMove[seat] : seat === 0 ? 'WASD' : 'arrows'));
      if (d.mouseUsed) dev.push('mouse');
      if (d.pad) dev.push('gamepad');
      if (d.phone) dev.push('phone');
      if (d.touch) dev.push('touch');
      if (d.padId && !d.pad) dev.push(d.padId);
      line += '<span class="dev" style="color:' + this.colours[seat] + '">P' + (seat + 1) + ': ' + esc(dev.length ? dev.join(' + ') : 'no controller yet') + '</span>';
    }
    // a host that does not allow phones (the desktop build): the reason, and PHONES and BOTH drawn disabled with it
    const phones = !s.phonesAllowed ? 'Phones unavailable: ' + s.phonesWhy + ' Keyboard and gamepads still work.'
      : s.phones.state === 'open' ? 'Phones: scan the code, then press A on the phone to join its seat.'
      : s.phones.state === 'opening' ? 'Phones: opening a room...'
      : s.phones.state === 'off' ? 'Phones: off. Choose PHONES or BOTH to let phones join with a QR code' + (globalThis.matchMedia?.('(pointer: coarse)').matches ? '.' : ' (C switches).')   // POLISH_UC.md UC-PL45
      : 'Phones cannot connect right now. Keyboard and gamepads still work.';   // UC-PL9 step 3
    const off = (k) => (!s.phonesAllowed && k !== 'local' ? ' disabled title="phones: ' + esc(s.phonesWhy) + '"' : '');
    const ctl = '<div class="ctl">CONTROLS ' + ['local', 'phones', 'both'].map((k) => '<button data-controls="' + k + '" class="'
      + (s.controls === k ? 'on' : '') + '"' + off(k) + '>' + ({ local: 'LOCAL', phones: 'PHONES', both: 'BOTH' })[k] + '</button>').join('') + '</div>';
    return '<div class="foot">' + ctl + '<div class="devs">' + line + '</div>'
      + '<div class="' + (!s.phonesAllowed ? 'note' : 'sub') + '"' + (s.phones.state === 'failed' ? ' title="' + esc(s.phones.reason) + '"' : '') + '>' + esc(phones) + '</div></div>';
  }
}
