// Input: a phone (through PhonePad) or the keyboard, turned into lane presses.
// Pure functions over snapshots, so the whole mapping is testable with no phone,
// no relay and no browser (tests/input.test.mjs).
//
// PhonePad hands the page ordinary Gamepad API devices, one per seat, named
// "PhonePad player N ...". Its 'pad' layout has the usual buttons, so the frets are
// a table of button indices rather than anything PhonePad-specific.

// The fret lanes, left to right, in Guitar Hero's colours.
export const LANE_NAMES = ["GREEN", "RED", "YELLOW", "BLUE", "ORANGE"];
export const LANE_COLORS = [
  [0.19, 0.95, 0.38],
  [0.98, 0.21, 0.25],
  [0.99, 0.86, 0.17],
  [0.23, 0.56, 1.0],
  [1.0, 0.56, 0.14],
];

// The phone's controller (PhonePad's "pad" screen, held sideways) has a diamond of four
// coloured buttons under the right thumb, and they are the guitar's colours: A is green,
// B red, Y yellow and X blue. So each fret is the button of its own colour, and Easy
// (green, red, yellow) and Medium (adds blue) are played on that diamond alone. Orange,
// for Hard, is on the right shoulders (RB, RT); star power on the left ones (LB, LT).
// That screen has no d-pad, so the d-pad (on a real pad) only doubles up. Each button
// carries its fret's name on the phone (PAD_LABELS). Change this table and PAD_LABELS
// together if the reach is wrong; nothing else depends on it.
export const LANE_BUTTONS = [
  [0, 14],   // GREEN  - A (green), d-pad left
  [1, 12],   // RED    - B (red), d-pad up
  [3, 15],   // YELLOW - Y (yellow), d-pad right
  [2],       // BLUE   - X (blue)
  [5, 7],    // ORANGE - RB, RT
];
export const STAR_BUTTONS = [4, 6];    // LB, LT
export const PAUSE_BUTTONS = [9];      // Start

// What each button says on the phone (PhonePad labels are "b<index>": caption text).
export const PAD_LABELS = {
  b0: "GREEN", b1: "RED", b3: "YELLOW", b2: "BLUE", b5: "ORANGE", b7: "ORANGE", b4: "STAR", b6: "STAR", b9: "PAUSE",
};

// Keyboard, for playing at the desk and for the tests: two rows that both work.
export const LANE_KEYS = [
  ["Digit1", "KeyA"],
  ["Digit2", "KeyS"],
  ["Digit3", "KeyD"],
  ["Digit4", "KeyF"],
  ["Digit5", "KeyG"],
];
export const STAR_KEYS = ["Space", "KeyB"];

// Seats for gamepads plugged into this computer: GAMEPAD_SEAT_BASE + the pad's index.
export const GAMEPAD_SEAT_BASE = 11;

// PhonePad names its pads "PhonePad player 1 ...". Returns the 1-based seat, or null
// for any other gamepad, so a real controller plugged into the PC is left alone.
export function seatFromPadId(id) {
  const m = /^PhonePad player (\d+)\b/.exec(String(id || ""));
  if (!m) return null;
  const seat = Number(m[1]);
  return seat >= 1 ? seat : null;
}

// True when `button` is held. Accepts a GamepadButton, a bare boolean or a number,
// which is what makes a snapshot easy to write in a test.
function isDown(button) {
  if (button == null) return false;
  if (typeof button === "boolean") return button;
  if (typeof button === "number") return button > 0.5;
  if (typeof button.pressed === "boolean") return button.pressed;
  if (typeof button.value === "number") return button.value > 0.5;
  return false;
}

// Which lanes a button array is holding down. `latched` is a bit mask of buttons that
// went down since the last frame and may already be up again (latchPresses).
export function lanesDown(buttons, laneCount = LANE_BUTTONS.length, latched = 0) {
  const down = new Set();
  for (let lane = 0; lane < laneCount; lane++) {
    for (const index of LANE_BUTTONS[lane]) {
      if (isDown(buttons?.[index]) || (latched >> index) & 1) { down.add(lane); break; }
    }
  }
  return down;
}

export function anyDown(buttons, indices, latched = 0) {
  return indices.some((i) => isDown(buttons?.[i]) || (latched >> i) & 1);
}

// A quick tap on a phone reaches the page as "down", then "up" 15 ms later. The page
// reads the buttons once a frame, so both can land between two frames and the tap is
// lost. This keeps every button a phone pressed (the bits of each state message) on its
// gamepad as `latched` until the frame has read it (clearLatches). `phonePad` is the
// PhonePad host; its messages, by the relay or the direct link, all pass onMessage.
export function latchPresses(phonePad) {
  const original = phonePad.onMessage.bind(phonePad);
  phonePad.onMessage = (m, direct) => {
    original(m, direct);
    if (!m || m.t !== "s" || !Number.isInteger(m.b)) return;
    const pad = phonePad.pads && phonePad.pads.get(m.seat);
    if (pad) pad.latched = (pad.latched || 0) | m.b;
  };
  return phonePad;
}
export function clearLatches(phonePad) {
  if (phonePad && phonePad.pads) for (const pad of phonePad.pads.values()) pad.latched = 0;
}

// Which lanes a set of held keys is holding down.
export function lanesDownFromKeys(heldCodes, laneCount = LANE_KEYS.length) {
  const down = new Set();
  for (let lane = 0; lane < laneCount; lane++) {
    if (LANE_KEYS[lane].some((code) => heldCodes.has(code))) down.add(lane);
  }
  return down;
}

// The edges between two snapshots of the same seat. This is the whole point of the
// module: the game acts on edges, never on "is held", so one press is one note.
export function edges(prev, next) {
  const pressed = [];
  const released = [];
  for (const lane of next) if (!prev.has(lane)) pressed.push(lane);
  for (const lane of prev) if (!next.has(lane)) released.push(lane);
  pressed.sort((a, b) => a - b);
  released.sort((a, b) => a - b);
  return { pressed, released };
}

// Tracks every seat's held lanes between frames.
export function createTracker() {
  return { seats: new Map() };
}

// Feeds one seat's current state in and gets its edges out. `starDown` and
// `pauseDown` are reported as edges too, so a held button does not retrigger.
export function update(tracker, seatId, down, { starDown = false, pauseDown = false } = {}) {
  let prev = tracker.seats.get(seatId);
  if (!prev) {
    prev = { lanes: new Set(), star: false, pause: false };
    tracker.seats.set(seatId, prev);
  }
  const { pressed, released } = edges(prev.lanes, down);
  const star = starDown && !prev.star;
  const pause = pauseDown && !prev.pause;
  tracker.seats.set(seatId, { lanes: new Set(down), star: starDown, pause: pauseDown });
  return { seat: seatId, pressed, released, star, pause };
}

// A seat that goes away (a phone that slept, PhonePad says, lets go of everything)
// must not leave lanes stuck down, or a sustain would pay for ever.
export function dropSeat(tracker, seatId) {
  const prev = tracker.seats.get(seatId);
  tracker.seats.delete(seatId);
  return { released: prev ? [...prev.lanes].sort((a, b) => a - b) : [] };
}

// Reads the live gamepads into per-seat snapshots. The only impure function here,
// and the only one that touches navigator.
export function readPads(getGamepads, laneCount = LANE_BUTTONS.length) {
  const out = new Map();
  for (const pad of getGamepads() || []) {
    if (!pad || !pad.connected) continue;
    // A phone is the seat PhonePad gave it; a gamepad on this computer (an Xbox pad's A, B, Y, X are green, red,
    // yellow, blue already) is seat 11 and up, by its place in the browser's list.
    const seat = seatFromPadId(pad.id) ?? (pad.mapping === "standard" ? GAMEPAD_SEAT_BASE + pad.index : null);
    if (seat === null) continue;
    const latched = pad.latched || 0;
    out.set(seat, {
      down: lanesDown(pad.buttons, laneCount, latched),
      starDown: anyDown(pad.buttons, STAR_BUTTONS, latched),
      pauseDown: anyDown(pad.buttons, PAUSE_BUTTONS, latched),
    });
  }
  return out;
}
