// Review 12-25 (19): a phone or pad that goes away frees its seat; a keyboard seat that never had another device stays; a seat whose keys were used stays. node tidewall/tests/seatdrop.test.mjs
globalThis.Element = class {}; globalThis.addEventListener = () => {}; globalThis.document = { addEventListener: () => {}, hidden: false, querySelectorAll: () => [], body: { appendChild() {} }, createElement: () => ({ style: {}, remove() {} }) }; globalThis.window = { innerWidth: 1000, innerHeight: 700 };
const realPads = [null, null, null, null, null, null, null, null]; Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => realPads }, configurable: true });
const si = globalThis.setInterval; globalThis.setInterval = () => 0;
const { InputHub } = await import('../app/input.js'); globalThis.setInterval = si;
const pad = () => ({ connected: true, mapping: 'standard', id: 'pad', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) });
let bad = 0; const check = (w, ok) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const hub = () => { const h = new InputHub({ addEventListener() {}, removeEventListener() {} }); h.attachPhones({ base: () => 4 }); return h; };
for (const gone of [0, 1]) {
  realPads.fill(null); realPads[4] = pad(); realPads[5] = pad(); const h = hub(); let t = 0; for (let i = 0; i < 5; i++) h.sample(t += 16);
  check('phones in seats 1 and 2 are present', h.devices[0].any && h.devices[1].any);
  realPads[4 + gone] = null; for (let i = 0; i < 5; i++) h.sample(t += 16);
  check('seat ' + (gone + 1) + ' phone gone: the seat is let go', !h.devices[gone].any && h.devices[1 - gone].any);
}
{ realPads.fill(null); const h = hub(); h.sample(16); h.sample(32); check('keyboard-only seats never had a pad: still present', h.devices[0].any && h.devices[1].any); }
{ realPads.fill(null); realPads[0] = pad(); const h = hub(); h.sample(16); h.down.add('KeyW'); h.pressed.add('KeyW'); h.sample(32); h.sample(48); realPads[0] = null; h.sample(64);
  check('pad seat whose keys were used keeps the keyboard', h.devices[0].any); }
process.exit(bad ? 1 : 0);
