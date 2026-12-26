// garage_ui.js - the garage on the page: the cash, the cars and upgrades with their prices, the test drive, the nitrous button, and the
// earnings block on the time slip. The rules and the save are garage.js's; this draws them. Play money only: nothing here takes a card.
import * as G from './garage.js';
import { GAIN, gainOf } from './garage_gain.js';   // what each level does alone to each car's quarter mile: the garage shows it, the slip says it (garage_gain.test.mjs holds it to the sim)

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

const CSS = `
#ggarage{position:fixed;z-index:31;top:52px;left:150px;min-height:44px;padding:6px 14px;border-radius:12px;background:rgba(16,16,16,.88);border:1px solid #ffb38f;color:#fff;font:800 13px 'Chakra Petch',system-ui,sans-serif;letter-spacing:.06em;touch-action:manipulation}
#ggarage i{font-style:normal;color:#ffd27a;margin-left:6px}#ggarage[hidden],body.dragover #ggarage,body:has(#dstart[hidden]) #ggarage{display:none}
html.touchui #ggarage{display:none}
#dgarage{position:fixed;inset:0;z-index:2147482100;display:flex;justify-content:flex-end;background:transparent;font-family:'Chakra Petch',system-ui,sans-serif;color:#e8ecef}
#dgarage[hidden]{display:none}body:has(#dgarage:not([hidden])) #fsBack{display:none!important}
#dgarage .gp{width:min(45%,600px);height:100%;display:flex;flex-direction:column;background:rgba(14,16,20,.97);border-left:1px solid rgba(255,255,255,.2);box-sizing:border-box}
#dgarage .gh{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid rgba(255,255,255,.14)}
#dgarage .gh h2{margin:0;font-size:16px;letter-spacing:.14em;color:#ffb38f;flex:1}#dgarage .gcash{font:800 20px 'Chakra Petch',system-ui,sans-serif;color:#7dffa6}
#dgarage button{min-height:56px;min-width:56px;border-radius:12px;border:2px solid rgba(255,255,255,.28);background:#1f242b;color:#e8ecef;font:800 14px/1.15 'Chakra Petch',system-ui,sans-serif;letter-spacing:.04em;padding:6px 12px;touch-action:manipulation}
#dgarage button:disabled{opacity:.45}#dgarage button.buy{background:#f25827;border-color:#ffb38f;color:#fff}#dgarage button.buy:disabled{background:#3a2a24;border-color:#5a463d;color:#c9b8ae}
#dgarage .tabs{display:flex;gap:8px;padding:8px 12px 0}#dgarage .tabs button{flex:1}#dgarage .tabs button[aria-pressed="true"]{background:#2a2320;border-color:#ffb38f}
#dgarage .gl{flex:1;overflow:auto;padding:8px 12px 12px;display:flex;flex-direction:column;gap:8px;-webkit-overflow-scrolling:touch}
#dgarage .gc{display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;padding:10px 12px;border-radius:14px;background:#191d23;border:1px solid rgba(255,255,255,.14)}
#dgarage .gc.cur{border-color:#7dffa6}#dgarage .gc.lock{opacity:.88}
#dgarage .gc b{font-size:17px}#dgarage .gc .st{font-size:12px;color:#a3abb0;grid-column:1}#dgarage .gc .bl{font-size:12px;color:#8b949b;grid-column:1}
#dgarage .gc .ga{grid-column:2;grid-row:1 / span 3;display:flex;flex-direction:column;gap:6px;min-width:150px}
#dgarage .tag{font-size:11px;font-weight:800;letter-spacing:.1em;padding:2px 8px;border-radius:99px;background:#2b3138;color:#cfd6dc;margin-left:6px;vertical-align:middle}
#dgarage .tag.own{background:#1d3a28;color:#7dffa6}#dgarage .tag.lk{background:#3a2a24;color:#ffb38f}
#dgarage .gn{color:#7dffa6}#dgarage .gn.no{color:#ffb38f}#dgarage .pips{letter-spacing:3px;color:#ffd27a}#dgarage .note{font-size:12px;color:#8b949b;margin:4px 2px}
#dgarage .gf{padding:6px 12px 10px;border-top:1px solid rgba(255,255,255,.14);display:flex;gap:8px;align-items:center}#dgarage .gf small{flex:1;color:#8b949b;font-size:11px}
#dgarage .gf button{min-width:140px}
/* 12-26 (the grader: the panel covered the car it upgrades): sideways the panel is at most the right 45 % (the page frames the car in the left part, app.js gView), upright it is the bottom half under the car */
#dgarage .gc{grid-template-columns:1fr}#dgarage .gc .ga{grid-column:1;grid-row:auto;flex-direction:row;min-width:0}#dgarage .gc .ga button{flex:1;min-width:0}
@media (min-width:1100px) and (orientation:landscape){#dgarage .gc{grid-template-columns:1fr auto}#dgarage .gc .ga{grid-column:2;grid-row:1 / span 3;flex-direction:column;min-width:150px}}
@media (orientation:portrait){#dgarage{flex-direction:column;justify-content:flex-end}#dgarage .gp{width:100%;height:52%;border-left:0;border-top:1px solid rgba(255,255,255,.2)}}
#dnos{display:none}body.hasnos #dnos{display:block}
#dnos{position:fixed;z-index:32;right:16px;bottom:44px;width:84px;height:84px;border-radius:50%;border:3px solid #6fd3ff;background:radial-gradient(circle at 35% 30%,#2a5b78,#0e2431);color:#d8f3ff;font:900 18px/1.05 'Chakra Petch',system-ui,sans-serif;letter-spacing:.06em;touch-action:none;user-select:none;-webkit-user-select:none;box-shadow:0 0 0 3px rgba(111,211,255,.18),0 6px 14px rgba(0,0,0,.55)}
@media (pointer:coarse){#dnos small .k{display:none}}
#dnos small{display:block;font-size:10px;font-weight:700;opacity:.85;letter-spacing:.1em}
#dnos.used{opacity:.4;filter:grayscale(1)}#dnos.on{background:radial-gradient(circle at 35% 30%,#bff0ff,#2aa8e0);color:#04202e;box-shadow:0 0 28px 8px rgba(111,211,255,.9)}
body.dragover #dnos{display:none}
.earn{margin:8px 0;padding:10px 14px;border-radius:12px;background:rgba(61,255,122,.08);border:1px solid rgba(125,255,166,.45);color:#e8ecef}
.earn .big{display:flex;align-items:baseline;gap:10px}.earn .big b{font-size:26px;color:#7dffa6}.earn .big span{font-size:13px;color:#a3abb0}
.earn ul{list-style:none;margin:6px 0 0;padding:0;font-size:13px;color:#c4cbd1}.earn li{display:flex;justify-content:space-between;gap:10px}
.earn p{margin:6px 0 0;font-size:13px;color:#a3abb0}.earn .go2{margin-top:8px;min-height:56px;min-width:56px;width:100%;border-radius:12px;border:2px solid #ffb38f;background:#2a2320;color:#fff;font:800 15px 'Chakra Petch',system-ui,sans-serif;letter-spacing:.06em;touch-action:manipulation}
.fresh{margin:8px 0 0;padding:6px 10px 6px 26px;list-style:none;border-radius:10px;background:rgba(120,230,150,.1);border:1px solid rgba(120,230,150,.5);color:#c9f7d6;font-size:14px;font-weight:700}.fresh li::before{content:'\\25B2';margin-left:-16px;margin-right:6px;color:#7fe39a}
.setup{margin:8px 0 0;padding:6px 10px;border-radius:10px;background:rgba(255,210,122,.1);border:1px solid rgba(255,210,122,.45);color:#ffe3a6;font-size:13px}.setup b{color:#ffd27a}
.earn.none{border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.04)}
#dtestb{position:fixed;z-index:31;left:50%;top:calc(46px + env(safe-area-inset-top,0px));transform:translateX(-50%);padding:4px 14px;border-radius:99px;background:rgba(40,110,150,.9);color:#fff;font:800 12px 'Chakra Petch',system-ui,sans-serif;letter-spacing:.12em;pointer-events:none}
#dtestb[hidden]{display:none}
`;

/** hooks: { drive(key, { test, upg }): runs the strip in that car; how(): the controls card */
export function createGarage(hooks) {
  const st = document.createElement('style'); st.id = 'garagecss'; st.textContent = CSS; document.head.appendChild(st);
  let save;
  try { save = G.loadSave(localStorage.getItem(G.SAVE_KEY)); } catch (e) { save = G.newSave(); }
  const keep = () => { try { localStorage.setItem(G.SAVE_KEY, JSON.stringify(save)); } catch (e) { /* a private window: kept for this visit */ } };
  const btn = document.createElement('button'); btn.id = 'ggarage'; btn.type = 'button';
  const box = document.createElement('div'); box.id = 'dgarage'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Garage');
  const nos = document.createElement('button'); nos.id = 'dnos'; nos.type = 'button'; nos.setAttribute('aria-label', 'Nitrous: press once per run');
  const tb = document.createElement('div'); tb.id = 'dtestb'; tb.hidden = true; tb.textContent = 'TEST DRIVE · NO CASH';
  document.body.append(btn, box, nos, tb);
  let tab = 'cars', dirty = false;

  // what the next level of an upgrade adds over the level you have, from the sim (garage_gain.js): [60 ft, quarter] seconds, or null for a car it was not measured on.
  // A level that adds under 0.05 s to the quarter and under 0.05 s to 60 ft does nothing a player could see: the garage says so and does not sell it
  const dud = (car, k, lvl) => { const g = gainOf(car, k, lvl); return !!g && g[1] > -0.05 && g[0] > -0.05; };
  const buyable = () => G.CARS.filter((c) => G.canBuyCar(save, c.key).ok).length + G.UPGRADE_KEYS.filter((k) => G.canBuyUpgrade(save, save.car, k).ok && !dud(save.car, k, G.levelOf(save, save.car, k) + 1)).length;
  const paintBtn = () => { const n = buyable(); btn.innerHTML = 'GARAGE <i>' + money(save.cash) + '</i>' + (n ? ' <i>· ' + n + ' to buy</i>' : ''); };
  const stats = (c) => '0-100 ' + c.z100.toFixed(1) + ' s · 1/4 mile ' + c.et.toFixed(1) + ' s';
  const carCard = (c) => {
    const own = !!save.owned[c.key], cur = save.car === c.key, t = G.canBuyCar(save, c.key);
    const u = own ? save.owned[c.key] : null, ups = own ? G.UPGRADE_KEYS.filter((k) => u[k]).map((k) => G.UPGRADES[k].name + ' ' + u[k]).join(', ') : '';
    return '<div class="gc ' + (cur ? 'cur' : own ? 'own' : 'lock') + '"><b>' + esc(c.short) + (cur ? '<span class="tag own">DRIVING</span>' : own ? '<span class="tag own">OWNED</span>' : '<span class="tag lk">' + (t.ok ? 'FOR SALE' : 'LOCKED') + '</span>') + '</b>' +
      '<span class="st">' + stats(c) + (ups ? ' · ' + esc(ups) : '') + '</span><span class="bl">' + esc(c.blurb) + '</span><div class="ga">' +
      (own ? (cur ? '' : '<button type="button" class="buy" data-drive="' + c.key + '">DRIVE</button>')
        : '<button type="button" class="buy" data-buycar="' + c.key + '"' + (t.ok ? '' : ' disabled') + '>' + (t.ok ? 'BUY ' + money(c.price) : money(c.price) + ' · ' + esc(t.why)) + '</button>') +
      (cur ? '<button type="button" data-test="' + c.key + '">TEST DRIVE</button>' : '<button type="button" data-test="' + c.key + '">TEST DRIVE</button>') + '</div></div>';
  };
  const upgRow = (k) => {
    const U = G.UPGRADES[k], lvl = G.levelOf(save, save.car, k), n = U.prices.length, t = G.canBuyUpgrade(save, save.car, k), p = G.priceOfNext(save, save.car, k);
    const pips = '●'.repeat(lvl) + '○'.repeat(n - lvl), nope = lvl < n && dud(save.car, k, lvl + 1), g = lvl < n ? gainOf(save.car, k, lvl + 1) : null;
    return '<div class="gc ' + (lvl ? 'own' : 'lock') + '"><b>' + esc(U.name) + ' <span class="pips">' + pips + '</span></b><span class="st">' + (lvl < n ? 'Next: ' + esc(U.what[lvl]) : 'Fully upgraded: ' + esc(U.what[n - 1])) + (g ? ' · <b class="' + (nope ? 'gn no' : 'gn') + '">' + (nope ? 'adds nothing on this car' : (lvl ? 'level ' + (lvl + 1) + ' adds ' + (-g[1]).toFixed(2) + ' s more' : (-g[1]).toFixed(2) + ' s off the quarter') + (g[0] < -0.03 ? ', ' + (-g[0]).toFixed(2) + ' s off 60 ft' : '')) + '</b>' : '') + '</span><span class="bl">' + esc(U.note) + '</span><div class="ga">' +
      (p === null ? '<button type="button" disabled>MAXED</button>' : '<button type="button" class="buy" data-buyup="' + k + '"' + (t.ok && !nope ? '' : ' disabled') + '>' + (nope ? 'NO GAIN ON THIS CAR' : t.ok ? 'BUY ' + money(p) : money(p) + ' · ' + esc(t.why)) + '</button>' +
        (k === 'nitrous' ? '' : '<button type="button" data-try="' + k + '">TRY IT</button>')) + '</div></div>';
  };
  const paint = () => {
    const cur = G.CARS.find((c) => c.key === save.car);
    box.innerHTML = '<div class="gp"><div class="gh"><h2>GARAGE</h2><span class="gcash">' + money(save.cash) + '</span><button type="button" data-close>' + (hooks.race() && hooks.race().garage && hooks.race().garage.test ? 'END TEST DRIVE' : 'DONE') + '</button></div>' +
      '<div class="tabs"><button type="button" data-tab="cars" aria-pressed="' + (tab === 'cars') + '">CARS</button><button type="button" data-tab="up" aria-pressed="' + (tab === 'up') + '">UPGRADES · ' + esc(cur.short) + '</button></div>' +
      '<div class="gl">' + (tab === 'cars' ? G.CARS.map(carCard).join('') + '<p class="note">The Muscle is free. Cars are bought with cash from races: nothing here costs real money. Each car keeps its own upgrades.</p>'
        : G.UPGRADE_KEYS.map(upgRow).join('') + '<p class="note">Upgrades change how the car drives (torque, grip, weight, the top end) or the run (nitrous: one shot a run, after the green). TRY IT is a free test drive with the next level fitted. A run on an upgraded car stays off the leaderboard.</p>') + '</div>' +
      '<div class="gf"><small>Races: ' + save.races + ' · wins: ' + save.wins + ' · streak: ' + save.streak + ' · earned ' + money(save.earned) + '</small></div></div>';
    paintBtn();
  };
  const open = (t) => { if (t) tab = t; paint(); box.hidden = false; box.querySelector('[data-close]').focus(); };
  const close = (drive = true) => {
    box.hidden = true;
    const r = hooks.race(), testing = !!(r && r.garage && r.garage.test);   // a test drive ends when the garage is shut: back to your own car
    if (drive && (dirty || testing)) { dirty = false; hooks.drive(save.car, {}); }
  };
  // on the window, first: a repaint drops the focused button, and the keys would reach the strip behind the garage
  addEventListener('keydown', (e) => { if (box.hidden) return; e.stopImmediatePropagation(); if (e.key === 'Escape') close(); }, true);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) { if (e.target === box) close(); return; }
    const d = b.dataset;
    if ('close' in d) { close(); return; }
    if (d.tab) { tab = d.tab; paint(); return; }
    if (d.buycar) { G.buyCar(save, d.buycar); keep(); dirty = true; tab = 'up'; paint(); return; }
    if (d.buyup) { const had = G.levelOf(save, save.car, d.buyup); G.buyUpgrade(save, save.car, d.buyup); keep(); dirty = true; paint();
      if (G.levelOf(save, save.car, d.buyup) > had && hooks.bought && hooks.bought(save.car, d.buyup, G.levelOf(save, save.car, d.buyup))) { box.style.visibility = 'hidden'; setTimeout(() => { box.style.visibility = ''; }, 1300); }   // 12-24 the camera goes to the new part for 2 s, the panel steps aside
      return; }
    if (d.drive) { save.car = d.drive; keep(); dirty = true; close(); return; }
    if (d.test) { box.hidden = true; dirty = false; hooks.drive(d.test, { test: true, upg: G.emptyUpg() }); return; }
    if (d.try) { const u = { ...save.owned[save.car] }; u[d.try] = Math.min(G.UPGRADES[d.try].prices.length, u[d.try] + 1); if (d.try === 'turbo' && !u.engine) u.engine = 1; box.hidden = true; dirty = false; hooks.drive(save.car, { test: true, upg: u }); }
  });
  btn.addEventListener('click', () => open());
  paintBtn();

  // the nitrous: once a run, after the green, for the level's seconds; the sim sees more torque (v.engine.maxTorque) while it burns
  const nosFire = (r) => {
    const n = r && r.nos;
    if (!n || n.used || !r.armed || r.run.green === null || r.run.done || r.over || r.selfDrive) return false;
    n.used = true; n.t = n.seconds; nos.classList.add('on'); nos.classList.add('used'); return true;
  };
  nos.addEventListener('pointerdown', (e) => { e.preventDefault(); if (hooks.race()) nosFire(hooks.race()); });
  return {
    get save() { return save; },
    current: () => save.car,
    upgOf: (key) => save.owned[key] || G.emptyUpg(),
    open, paintBtn,
    nosFire,
    /** a run starts: its upgrades (the save's, or a test's) and the nitrous button */
    setup(r, key, o) {
      const upg = o.test ? (o.upg || G.emptyUpg()) : (save.owned[key] || G.emptyUpg());
      r.garage = { car: key, upg, test: !!o.test, stock: G.isStock(upg) };
      const ni = G.nitrousOf(upg);
      r.nos = ni.level ? { seconds: ni.seconds, torque: ni.torque, base: r.v.engine.maxTorque, t: 0, used: false } : null;
      document.body.classList.toggle('hasnos', !!r.nos); nos.classList.remove('on', 'used');
      nos.innerHTML = 'NOS<small>' + (r.nos ? ni.seconds + ' s<span class="k"> · X</span>' : '') + '</small>';   // 12-25 a phone has no X: there only NOS and the seconds
      tb.hidden = !o.test;
      btn.hidden = false; paintBtn();
    },
    tick(r, dt) {
      const n = r.nos; if (!n) return;
      const was = n.t > 0;
      if (n.t > 0) n.t = Math.max(0, n.t - Math.min(dt, 0.1));
      r.v.engine.maxTorque = n.base * (n.t > 0 ? n.torque : 1);
      if (was && n.t === 0) nos.classList.remove('on');
    },
    /** the run is over: what it pays (a test drive, a red light and an AUTO run pay nothing). Returns { pay, html } for the slip */
    finish(r, s, res) {
      const gz = r.garage || { test: true };
      const run = { finished: s.quarter_s !== null && !s.foul && !r.v.stalled, foul: !!s.foul, auto: !!r.selfDrive, test: !!gz.test,
        won: !!res && res.kind === 'win', reaction_s: s.reaction_s, perfects: (s.shifts || []).filter((x) => x.grade === 'PERFECT').length };
      const pay = G.payout(run, save.streak);
      if (!r.paid) { r.paid = true; if (!gz.test && !r.selfDrive) { G.applyPay(save, pay, run.won); keep(); } }
      paintBtn();
      const lines = pay.parts.map(([l, v]) => '<li><span>' + esc(l) + '</span><b>+' + money(v) + '</b></li>').join('');
      // 12-25 the buy is felt: the first real race after a buy says what the part did (garage.js freshLines, the sim's own figure), once
      if (!r.freshHtml && !gz.test && !r.selfDrive && run.finished) { const fl = G.freshLines(save, gz.car, gainOf); r.freshHtml = fl.length ? '<ul class="fresh">' + fl.map((f) => '<li>' + esc(f.text) + '</li>').join('') + '</ul>' : ' '; if (fl.length || (save.fresh || []).some((f) => f.car === gz.car)) { G.clearFresh(save, gz.car); keep(); } }
      const next = buyable(), car = gz.car, sq = GAIN[car] && GAIN[car].stock.q, mq = r.house && r.house.slip && r.house.slip.quarter_s;
      // what the setup is worth, from the sim's own house run on this car and the stock one (garage_gain.js): the answer to "did my money do anything"
      const setup = ['tyres', 'weight', 'engine', 'turbo'].some((k) => gz.upg && gz.upg[k]) && sq && mq ? (sq - mq >= 0.05 ? '<p class="setup"><b>Your upgrades: ' + (sq - mq).toFixed(2) + ' s quicker</b> over the quarter than stock (' + mq.toFixed(2) + ' s against ' + sq.toFixed(2) + ' s).</p>' : '<p class="setup"><b>Your upgrades do not change the time on this car.</b></p>') : '';
      const html = gz.test ? '<div class="earn none"><p><b>Test drive.</b> No cash on a test drive.</p>' + setup + '<button type="button" class="go2" data-garage>BACK TO THE GARAGE</button></div>'
        : r.selfDrive ? '<div class="earn none"><p>AUTO run: no cash in automatic mode.</p></div>'
          : (r.freshHtml || '') + setup + '<div class="earn' + (pay.total ? '' : ' none') + '"><div class="big"><b>+' + money(pay.total) + '</b><span>cash · now ' + money(save.cash) + '</span></div>' + (lines ? '<ul>' + lines + '</ul>' : '<p>' + (run.foul ? 'A red light pays nothing.' : r.v.stalled ? 'A stall pays nothing.' : 'No cash this run.') + '</p>') +
            '<p>' + (save.streak > 0 ? 'Win streak: ' + save.streak + (save.streak >= 1 ? ' (pays +' + Math.round(Math.min(G.PAY.streakMax, G.PAY.streakStep * save.streak) * 100) + ' % on the next win)' : '') : 'Win to start a streak.') + '</p>' +
            '<button type="button" class="go2" data-garage>GARAGE' + (next ? ' · ' + next + ' you can buy' : '') + '</button></div>';
      return { pay, html };
    },
    /** a red light or a stall: no cash, and the streak ends */
    fail(r) { if (!r.paid && r.garage && !r.garage.test && !r.selfDrive) { r.paid = true; save.streak = 0; save.races++; keep(); paintBtn(); } },
    bindSlip(root) { for (const b of root.querySelectorAll('[data-garage]')) b.addEventListener('click', () => open()); },
    testBanner(on) { tb.hidden = !on; },
  };
}
