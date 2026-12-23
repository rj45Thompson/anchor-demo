// Phones as controllers, over our existing PhonePad relay (the same one Juke Box Legend, D-Day and Suds & Thunder use).
// The relay hands each phone a seat number; here a seat is given to a player, and keeps that player through locks and reloads.
import { PHONEPAD_RELAY } from '../../gameui/relay-url.js';
// What players are told to type into a phone browser when they cannot scan: our own join page (it hands the code on), never the relay's host name.
export const JOIN_PAGE_SHORT = 'rj45thompson.github.io/anchor-demo/join';
export const JOIN_PAGE = 'https://' + JOIN_PAGE_SHORT;
export const RELAY = PHONEPAD_RELAY;

export async function openPhones(labels, n = 2) {   // n = how many players the phones can be (2 for the couch match, up to 4 for co-op)
  const { PhonePad } = await import(`${RELAY}/phonepad-host.js`);
  // four relay seats for up to four players (two players keep spare seats): a phone whose tab was closed scans again while its old seat is still held
  const pads = await PhonePad.start({ relay: RELAY, layout: 'pad', seats: 4, labels });
  const owner = new Map();            // relay seat -> player 0..n-1
  const people = [...Array(n).keys()];
  const before = people.map(() => null);        // the relay seat each player last had
  const wire = new Map();             // relay seat -> the buttons in its last message
  const presses = [];                 // [player, button], in the order they were pressed
  const phoneOf = (p) => { for (const [s, q] of owner) if (q === p && pads.pads.get(s)?.connected) return pads.pads.get(s); return null; };
  const give = (seat) => {
    if (owner.has(seat)) return;
    const free = people.filter((p) => !phoneOf(p));
    if (!free.length) return;
    let p = free.find((q) => before[q] === seat);
    if (p === undefined) p = free.includes(seat) ? seat : free[0];
    for (const [s, q] of owner) if (q === p) owner.delete(s);
    owner.set(seat, p); before[p] = seat;
  };
  const orig = pads.onMessage.bind(pads);
  pads.onMessage = (m, direct) => {
    if (m.t === 'join') { give(m.seat); wire.set(m.seat, 0); }
    else if (m.t === 's' && Number.isInteger(m.b)) {
      // presses are read off each message, so a tap shorter than a frame still counts
      const down = m.b & ~(wire.get(m.seat) || 0);
      wire.set(m.seat, m.b);
      const p = owner.get(m.seat);
      if (p !== undefined && down) for (let i = 0; i < 17; i++) if ((down >> i) & 1) presses.push([p, i]);
    }
    orig(m, direct);
  };
  return {
    pads, code: pads.code, join: pads.join,
    drawQR: (canvas, scale) => pads.drawQR(canvas, scale),
    poll() { navigator.getGamepads(); for (const [s, g] of pads.pads) if (g.connected) give(s); return presses.splice(0); },
    connected: (p) => !!phoneOf(p),
    axes: (p) => phoneOf(p)?.axes || [0, 0, 0, 0],
    buzz(p, ms) { phoneOf(p)?.vibrationActuator.playEffect('dual-rumble', { duration: ms }); },
    swap() { if (n === 2) for (const [s, q] of owner) { owner.set(s, 1 - q); before[1 - q] = s; } },
    seats: () => Object.fromEntries(owner),
  };
}
