// Juke Box Legend: the page. Holds the screens, the seats, the loop, and the two
// kinds of player — phones on the frets, and one voice on this machine's microphone.
//
// Everything with a rule in it lives in js/ and is tested in Node. This file is the
// wiring: DOM, the relay, the microphone, and the frame.
import { onSoundMute, setSoundMuted, soundMuted } from "./js/mute.js";
import { PHONEPAD_RELAY } from '../gameui/relay-url.js';
import { buildGems, parseSong } from "./js/chart.js";
import {
  STAR_NEEDED, activateStar, activeMultiplier, advance, createPlay,
  multiplierFor, press, release, starReady, summary,
} from "./js/scoring.js";
import { GAMEPAD_SEAT_BASE, clearLatches, seatFromPadId, createTracker, dropSeat, lanesDownFromKeys, latchPresses, readPads, update, LANE_KEYS, PAD_LABELS, STAR_KEYS } from "./js/input.js";
import { createVocals, feed as feedVocals, finish as finishVocals } from "./js/vocals.js";
import { detectPitch } from "./js/pitch.js";
import { PITCH, createDuet } from "./js/duet/screen.js";
import { SING_PANEL, SPEED, Scene, build, camera, cameraFeel, laneX, vocalLayout } from "./js/scene.js";
import { transform, viewProjection } from "./js/mat4.js";
import { pickBackend } from "./js/backend.js";
import { PART_COLORS, PARTS } from "./js/band.js";
import { createLiveAudio, shareTab } from "./js/capture.js";
import { createDemo, demoStep, DEMO } from "./js/demo.js";
import { playEnd, prefetchEndSounds } from "./js/endsound.js";
import { LEVELS, forLevel } from "./js/difficulty.js";
import { DRUM_PADS, PART_LABEL, PART_LIST } from "./js/parts.js";
import { karaokeAt, parseLrc, timeWords, wordNotes } from "./js/lyrics.js";
import { chartFile } from "./js/songfile.js";
import { createFileAudio } from "./js/fileaudio.js";
import { bender, roadAt } from "./js/roadmap.js";
import { headline } from "./js/results.js";
import { DELAY_CHOICES, clampDelayMs, pressOffset, suggestDelay } from "./js/tvdelay.js";
import { createWizard } from "./js/wizard.js";
import * as rules from "./js/startrules.js";
import { createStagePic } from "./js/stagepic.js";
import { beatLabel, createMoods, moodAt, moodLabel, noteResult } from "./js/moods.js";
import { A as PAD_A, B as PAD_B, X as PAD_X, Y as PAD_Y, START as PAD_START, createRepeater, nextInDirection, padDirection, stepDirection, stepOrder } from "./js/padnav.js";

// ?relay=http://127.0.0.1:<port> uses a relay running on this computer (wrangler dev, for the tests); nothing else
// may replace the real one.
const RELAY = (() => {
  const r = new URLSearchParams(location.search).get("relay");
  return r && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(r) ? r : PHONEPAD_RELAY;
})();
// ?split=off keeps every player on one shared highway, as before the split screen.
const noSplit = new URLSearchParams(location.search).get("split") === "off";
const SEATS = 4;
const KEYBOARD_SEAT = 99;          // the player at this machine, not on a phone
const TOUCH = matchMedia("(pointer: coarse)").matches;   // a touch screen: one tap on any mode starts it, PLAY is never dead
if (TOUCH) document.body.classList.add("touchfirst");
const COUNT_IN = 3;                // seconds of countdown before the song starts
const SMOOTHING = 5;

const $ = (id) => document.getElementById(id);
const els = {
  stage: $("stage"), join: $("join"), hud: $("hud"), results: $("results"),
  qr: $("qr"), code: $("code"), joinbox: $("joinbox"), joinhost: $("joinhost"), joinhere: $("joinhere"), padserr: $("padserr"),
  seatlist: $("seatlist"), usemic: $("usemic"), micnote: $("micnote"), play: $("play"),
  songline: $("songline"), rendernote: $("rendernote"), hudseats: $("hudseats"),
  lyric: $("lyric"), countdown: $("countdown"), quit: $("quit"), callout: $("callout"), demo: $("demo"),
  judge: $("judge"), pause: $("pause"), infocard: $("infocard"), mkicker: $("mkicker"), mtitle: $("mtitle"),
  mbody: $("mbody"), mslot: $("mslot"), mprev: $("mprev"), mnext: $("mnext"), maction: $("maction"), mcount: $("mcount"),
  pillrender: $("pillrender"), live: document.querySelector(".live"),
  roadbox: $("roadbox"), roadfile: $("roadfile"), roadprog: $("roadprog"), roadnote: $("roadnote"), roadagain: $("roadagain"),
  roadmap: $("roadmap"), roadsongs: $("roadsongs"), roadown: $("roadown"),
  lrcfile: $("lrcfile"), roadlrc: $("roadlrc"), singwords: $("singwords"), pausebtn: $("pausebtn"), resume: $("resume"), restart: $("restart"), quit2: $("quit2"),
  titlecard: $("titlecard"), verdict: $("verdict"), levels: $("levels"), parts: $("parts"), pads: $("pads"),
  scoreboard: $("scoreboard"), again: $("again"), back: $("back"),
  band: $("band"), tags: $("tags"), bandnote: $("bandnote"), creditlist: $("creditlist"),
  duet: $("duet"), songsel: $("songsel"), modes: $("modes"),
  ytopen: $("ytopen"), ytplay: $("ytplay"), ytnote: $("ytnote"),
  tvdelay: $("tvdelay"), delayhint: $("delayhint"), latejoin: $("latejoin"), wizard: $("wizard"), setup: $("setup"),
};

const app = {
  song: null, gems: null,
  pads: null, backend: null, scene: new Scene(),
  roles: new Map([[KEYBOARD_SEAT, "guitar"]]),   // seat -> "guitar" | "vocals" | "out"
  known: new Set(),                               // seats that have ever appeared
  keyboardIn: false,
  tracker: createTracker(),
  roadTrim: 1,           // Song Road songs play louder than the page level by this (songs/music/level.json)
  lastSeen: new Map(),   // seat -> when its pad was last in the list (review JUKEBOX-6)
  keys: new Set(),
  play: null, audio: null, vocalState: null, vocalSeat: null, demo: false, demoState: null, paused: false,
  mic: { stream: null, analyser: null, buffer: null, recent: [] },
  effects: [], running: false, startedAt: 0, raf: 0, lyricIndex: -1,
  stage: null, idleRaf: 0, tagEls: new Map(),
  builtin: null,        // the chosen recording's chart and gems, put back after a live song
  music: [],            // the bundled recordings (songs/music/credits.json)
  bundle: null,         // { id, ctx, buffer }: the chosen recording, decoded
  duet: null, duetOpen: false,
  live: null,           // a song heard from a shared tab while it plays (UC-Y)
  tvDelay: 0,           // s: how late the room sees and hears the game (a cast screen); presses are judged this much earlier
  offsets: [],          // this song's presses: how far each was from the nearest gem in its lane (s), for the TV delay hint
};
// ?delay=<ms> sets the TV delay for this visit; otherwise it is what this computer last used.
{
  let ms = new URLSearchParams(location.search).get("delay");
  if (ms === null) try { ms = localStorage.getItem("jukebox.tvDelay"); } catch { ms = null; }
  app.tvDelay = clampDelayMs(ms) / 1000;
}

// ---------------------------------------------------------------- screens
function show(which) {
  if (which === "play") document.getElementById("firstpaint")?.remove();   // the tiny blurred copy of the stage picture in the page head (index.html) stays under the menu (the real picture covers it) until a song starts
  if (which !== "duet") els.duet.hidden = true;
  els.join.hidden = which !== "join";
  els.results.hidden = which !== "results";
  els.hud.hidden = which !== "play";
  document.body.dataset.screen = which;
  if (which === "join" && app.stage) app.stage.setRoad(false);
  if (which !== "play") { els.roadmap.hidden = true; document.body.classList.remove("riding", "starlit", "split"); }
  guardExits();   // at once, not at the next tick of its timer: Back must not be tappable for even a moment
}

// ---------------------------------------------------------------- seats
function seatName(seat) {
  if (seat === KEYBOARD_SEAT) return app.demo ? "Autoplay" : app.known.size > 1 ? "Keyboard" : "You";
  if (seat >= GAMEPAD_SEAT_BASE) return `Gamepad ${seat - GAMEPAD_SEAT_BASE + 1}`;
  return `Player ${seat}`;
}

// The seats that will actually play, in a stable order.
function activeSeats() {
  const out = [];
  for (const seat of [...app.known].sort((a, b) => a - b)) {
    const role = app.roles.get(seat);
    if (role === "guitar" || role === "vocals") out.push({ id: seat, role, name: seatName(seat), part: seat === KEYBOARD_SEAT && role === "guitar" ? app.part : "guitar" });
  }
  return out;
}

function renderSeats() {
  const seats = [...app.known].sort((a, b) => a - b);
  // Rebuild the list only when a seat, a role or a name changed (review JUKEBOX-11): it used to be rebuilt every 300 ms, which
  // swallowed clicks and dropped the pad ring; the ping text is updated in place.
  const key = seats.map((seat) => `${seat}:${seatName(seat)}:${app.roles.get(seat) || ""}`).join("|");
  if (key === app.seatKey && els.seatlist.children.length) {
    const rows = els.seatlist.querySelectorAll(".rtt");
    seats.forEach((seat, i) => { const ms = app.pads && app.pads.rtt ? app.pads.rtt.get(seat) : null; if (rows[i]) rows[i].textContent = ms ? `${Math.round(ms)} ms` : ""; });
  } else {
  app.seatKey = key;
  els.seatlist.replaceChildren();
  if (!seats.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.innerHTML = 'Just you? Press <b>Play solo</b> (keys <kbd>1</kbd>-<kbd>5</kbd>, or tap the circles on a touch screen). Friends can scan the code to join.';
    els.seatlist.append(li);
  }
  for (const seat of seats) {
    const li = document.createElement("li");
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = seatName(seat);
    const rtt = document.createElement("span");
    rtt.className = "rtt";
    const ms = app.pads && app.pads.rtt ? app.pads.rtt.get(seat) : null;
    rtt.textContent = ms ? `${Math.round(ms)} ms` : "";
    const role = document.createElement("span");
    role.className = "role";
    for (const [value, label] of [["guitar", "Guitar"], ["vocals", "Sing"], ["out", "Sit out"]]) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.setAttribute("aria-pressed", String(app.roles.get(seat) === value));
      b.addEventListener("click", () => {
        // Only one voice: this machine has one microphone.
        if (value === "vocals") {
          for (const [s, r] of app.roles) if (r === "vocals" && s !== seat) app.roles.set(s, "guitar");
          els.usemic.checked = true;
        }
        app.roles.set(seat, value);
        renderSeats();
      });
      role.append(b);
    }
    li.append(who, rtt, role);
    els.seatlist.append(li);
  }
  }
  // Nobody joined yet: Start still works, as one player on this keyboard (or the
  // touch frets), so no one ever faces a dead button.
  const ready = activeSeats().length > 0;
  // Nothing starts until there is a renderer to draw it (a fast click on a slow phone).
  els.play.disabled = !canPlay();
  els.demo.disabled = !canPlay();
  renderMenu();
  els.play.textContent = ready ? "Start the song" : "Play solo";
}

// A song can start once its recording is decoded and something can draw it.
function canPlay() { return !!(app.song && app.backend && app.bundle); }

function noticeSeat(seat) {
  if (app.known.has(seat)) return;
  app.known.add(seat);
  if (!app.roles.has(seat)) app.roles.set(seat, "guitar");
  renderSeats();
}

// ---------------------------------------------------------------- the microphone
async function openMic() {
  if (rules.micReusable(app.mic)) { app.mic.analyser.context.resume?.().catch?.(() => {}); return true; }   // the track must still be live; a context made before any song starts suspended (iPhone)
  if (app.mic.analyser) { try { app.mic.stream?.getTracks().forEach((t) => t.stop()); } catch { /* gone */ } app.mic = { stream: null, analyser: null, buffer: null, recent: [] }; }   // the track ended (headset unplugged): open it again
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    els.micnote.textContent = "This browser has no microphone API, so nobody can sing.";
    return false;
  }
  try {
    const ctx = app.audio ? app.audio.context : new (window.AudioContext || window.webkitAudioContext)();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true },
    });
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(analyser);
    app.mic = { stream, analyser, buffer: new Float32Array(analyser.fftSize), recent: [] };
    ctx.resume?.().catch?.(() => {});   // nothing else wakes a context made here
    els.micnote.textContent = "Microphone is on. Headphones help, so the speakers do not sing along.";
    return true;
  } catch (e) {
    els.micnote.textContent = `Microphone not available (${e.name}). The guitars still work.`;
    return false;
  }
}

function readVoice() {
  const { analyser, buffer } = app.mic;
  if (!analyser) return null;
  analyser.getFloatTimeDomainData(buffer);
  const hz = detectPitch(buffer, app.audio.context.sampleRate, PITCH);
  // A short median smooths the reading without letting it lag the singer.
  if (hz === null) { app.mic.recent.length = 0; return null; }
  app.mic.recent.push(hz);
  if (app.mic.recent.length > SMOOTHING) app.mic.recent.shift();
  const sorted = [...app.mic.recent].sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
}

// ---------------------------------------------------------------- the frame
function hudFor(seat) {
  const card = document.createElement("div");
  card.className = "card";
  card.dataset.seat = String(seat.id);
  card.innerHTML = `<div class="name"></div><div class="score">0</div>
    <div class="combo"></div><div class="meter"><i></i></div>`;
  return card;
}

function renderHud() {
  for (const card of els.hudseats.children) {
    const seat = app.play.seats.get(Number(card.dataset.seat));
    if (!seat) continue;
    const star = seat.starUntil > app.play.time;
    const partName = seat.role === "vocals" ? "vocals" : seat.id === KEYBOARD_SEAT && app.part !== "guitar" ? app.part : "";
    card.querySelector(".name").textContent = `${seat.name}${partName ? ` - ${partName}` : ""}`;
    card.querySelector(".score").textContent = Math.round(seat.score).toLocaleString();
    const mult = activeMultiplier(app.play, seat);
    card.querySelector(".combo").innerHTML = seat.combo > 0
      ? `${seat.combo} in a row &middot; <b>${mult}x</b>`
      : (starReady(seat) ? "<b>star power ready</b>" : `<b>${mult}x</b>`);
    card.classList.toggle("star", star);
    card.querySelector(".meter i").style.width =
      `${Math.round(100 * (star ? 1 : Math.min(1, seat.starCharge / STAR_NEEDED)))}%`;
  }
}

// Synced lyrics (js/lyrics.js): every word timed. A song whose singer holds one note a
// line gets a note per word, so each word is sung on its own; the karaoke line lights
// each word as it is due, with a fill sweeping through the one being sung, and shows
// the next line underneath.
function withWords(song) {
  if (!song.lyrics || !song.lyrics.length) return { ...song, words: [] };
  const words = timeWords(song.lyrics, song.vocals || [], song.duration);
  const coarse = (song.vocals || []).length <= song.lyrics.length * 1.3;
  const vocals = coarse && words.length ? wordNotes(words, song.vocals || []) : song.vocals;
  return { ...song, words, vocals: vocals && vocals.length ? vocals : song.vocals };
}

function showLyric(t) {
  if (app.live) return;
  const k = karaokeAt(app.song.words || [], t);
  const key = k ? `${k.line}` : "none";
  if (key !== app.lyricIndex) {
    app.lyricIndex = key;
    els.lyric.replaceChildren();
    if (k) {
      const line = document.createElement("span");
      line.className = "kline";
      for (const w of k.words) {
        const s = document.createElement("span");
        s.className = "kw";
        s.textContent = w.text;
        line.append(s, " ");
      }
      const next = document.createElement("span");
      next.className = "knext";
      next.textContent = k.next;
      els.lyric.append(line, next);
    }
  }
  if (!k) return;
  const spans = els.lyric.querySelectorAll(".kw");
  k.words.forEach((w, i) => {
    const s = spans[i];
    if (!s) return;
    s.dataset.state = w.state;
    s.style.setProperty("--p", `${Math.round(w.progress * 100)}%`);
  });
}

// On the singer's band each note carries its word, under the bar, karaoke style.
function placeSingWords(t) {
  const on = app.singOnly && app.running && app.lastView && app.song.vocals.some((n) => n.word);
  els.singwords.hidden = !on;
  if (!on) return;
  const L = vocalLayout(app.song, t, SING_PANEL);
  const v = app.lastView, r = els.stage.getBoundingClientRect();
  const vp = viewProjection(v.cam.eye, v.cam.target, v.cam.up, v.cam.fov, v.w / v.h, v.cam.near, v.cam.far, false);
  const shown = app.song.vocals.filter((n) => n.word && n.end >= L.t0 && n.t <= L.t1).slice(0, 14);
  let lastRight = -Infinity;
  while (els.singwords.children.length < shown.length) els.singwords.append(document.createElement("span"));
  [...els.singwords.children].forEach((el, i) => {
    const n = shown[i];
    el.hidden = !n;
    if (!n) return;
    const x = Math.max(-SING_PANEL.halfX, L.xOf(n.t));
    const p = transform(vp, [x, L.yOf(n.midi) - 0.2, SING_PANEL.z + 0.02]);
    el.textContent = n.word;
    el.dataset.state = t >= n.end ? "sung" : t >= n.t ? "now" : "ahead";
    const left = (p[0] / p[3] * 0.5 + 0.5) * r.width;
    el.style.left = `${left}px`;
    el.style.top = `${(-p[1] / p[3] * 0.5 + 0.5) * r.height}px`;
    // Fast words would sit on top of each other: one that would overlap the last label
    // shown waits for room (it is still lit in the karaoke line below).
    const w = el.offsetWidth || el.textContent.length * 8;
    el.hidden = left < lastRight + 6;
    if (!el.hidden) lastRight = left + w;
  });
}

function sizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(window.innerWidth * dpr));
  const h = Math.max(1, Math.round(window.innerHeight * dpr));
  if (els.stage.width !== w || els.stage.height !== h) {
    els.stage.width = w;
    els.stage.height = h;
  }
  return { w, h };
}

// The first frames of a show are the slowest (render targets at the real size, first uploads). They are drawn here, before the
// count-in clock starts, until two frames in a row are calm, so the count-in itself does not stutter. At most 3 s.
async function warmStage() {
  if (!app.stage) return;
  try {
    let calm = 0, n = 0, last = performance.now();
    const t0 = last;
    while (calm < 2 && performance.now() - t0 < 3000) {
      await new Promise((r) => requestAnimationFrame(r));
      const now = performance.now(), gap = now - last; last = now;
      const { w, h } = sizeCanvas();
      if (app.split && app.stage) drawSplit(-COUNT_IN, w, h); else drawOne(-COUNT_IN, w, h);
      if (++n > 2) calm = gap < 28 ? calm + 1 : 0;
    }
  } catch (e) { console.warn("stage warm-up:", e); }
}

function frame() {
  if (!app.running) return;
  app.raf = requestAnimationFrame(frame);
  if (app.paused) return;                      // the last frame stays on screen under the menu
  const t = app.audio.now();
  const P = globalThis.__prof, p0 = P ? performance.now() : 0; let p1 = 0, p2 = 0;

  if (t < 0) {
    els.countdown.hidden = false;
    const n = String(Math.max(1, Math.ceil(-t)));
    if (els.countdown.textContent !== n) {
      els.countdown.textContent = n;
      els.countdown.classList.remove("tick"); void els.countdown.offsetWidth; els.countdown.classList.add("tick");
    }
    if (els.titlecard.hidden && !app.live) {
      els.titlecard.querySelector("b").textContent = app.song.title;
      els.titlecard.querySelector("span").textContent = app.song.artist || "";
      els.titlecard.hidden = false;
    }
    sendMoods(judgeTime(t));                      // the phones start pulsing in the count-in
  } else if (!els.countdown.hidden) {
    els.countdown.hidden = true;
    els.titlecard.hidden = true;
  }

  // Input first, so a press this frame is judged against this frame's clock, less the
  // TV delay: the room sees (and hears) the song that much late, and presses with it.
  if (t >= 0) {
    const tj = judgeTime(t);
    const fromPads = readPads(() => navigator.getGamepads());
    clearLatches(app.pads);
    for (const [seat, snapshot] of fromPads) {
      if (!app.play.seats.has(seat)) continue;    // joined after the song started: in from the next one
      if (app.roles.get(seat) !== "guitar") continue;
      const edge = update(app.tracker, seat, snapshot.down, snapshot);
      if (app.settle) edge.pressed = [];          // just resumed: what is still held (the A that resumed) is not a new press (review JUKEBOX-5)
      handle(edge, tj);
    }
    app.settle = false;
    // A phone that slept stops holding its lanes.
    for (const seat of [...app.tracker.seats.keys()]) {
      if (seat !== KEYBOARD_SEAT && !fromPads.has(seat)) {
        for (const lane of dropSeat(app.tracker, seat).released) release(app.play, seat, lane, tj);
      }
    }
    pumpKeyboard(tj);
    for (const m of advance(app.play, tj).missed) { noteResult(app.moods, m.seat, false, tj); feel(m.seat, false); }
    sendMoods(tj);
    if (app.vocalSeat !== null) {
      feedVocals(app.vocalState, app.play, app.vocalSeat, readVoice(), tj);
    }
  }

  // Draw.
  if (P) p1 = performance.now();
  dropSlowStage();
  const { w, h } = sizeCanvas();
  const split = !!(app.split && app.stage);
  document.body.classList.toggle("split", split);
  if (split) drawSplit(t, w, h); else drawOne(t, w, h);

  if (P) p2 = performance.now();
  if (app.effects.length > 40) app.effects = app.effects.slice(-24);
  renderHud();
  placePads();
  placeSingWords(Math.max(0, t));
  showLyric(t);
  if (P) { const p3 = performance.now(); if (p3 - p0 > 20) P.push({ frame: +t.toFixed(2), input: Math.round(p1 - p0), draw: Math.round(p2 - p1), hud: Math.round(p3 - p2) }); }

  if (app.live) {
    // UC-Y: the tempo is read as the song plays; the song ends when its music stops
    // (six seconds of silence) or the tab stops being shared.
    const c = app.live.audio.charter;
    if (c.bpm && c.bpm !== app.song.bpm) {
      app.song.bpm = app.live.song.bpm = c.bpm;
      if (app.stage) app.stage.setTempo(c.bpm);
    }
    liveStatus(c, t);
    if (app.live.shareEnded || (c.ended !== null && t > c.ended + 1)) finishSong();
  } else if (t > app.song.duration + 1.5) {
    finishSong();
  }
}

// The phone guitar's Scripted skin (phone/guitar.html): each phone player's mood, in a label PhonePad passes to
// the phones (b16, a button no pad draws). Sent when it changes, at most five times a second; `off` puts every
// pad back on the stage between songs.
function sendMoods(t, off = false) {
  if (!app.pads || !app.pads.layout || !app.play) return;
  const map = new Map();
  for (const [id, player] of app.play.seats) {
    if (id === KEYBOARD_SEAT || id >= GAMEPAD_SEAT_BASE) continue;
    map.set(id, off ? "stage" : moodAt(app.moods, id, player, t));
  }
  const label = moodLabel(map), now = performance.now();
  // the beat goes with it (b15): sent when the mood changes and every 6 s, so a phone's pulse stays on the beat
  const beatDue = !off && now - (app.beatSentAt || 0) > 6000;
  if ((label === app.moodSent && !beatDue && !off) || (!off && now - (app.moodSentAt || 0) < 200)) return;
  if (off && label === app.moodSent && app.beatOff) return;
  app.moodSent = label; app.moodSentAt = now; app.beatSentAt = now; app.beatOff = off;
  const beat = off ? "bpm:0" : beatLabel(app.song.bpm, t);
  try { app.pads.layout(app.padLayout || "pad", { ...PAD_LABELS, b15: beat, b16: label }); } catch (e) { console.warn("pad moods:", e.message); }
}

// Hit feel: the phone that made a note is told at once how it went (a short buzz = hit, the fret flashes; a longer
// one = miss, the pad flashes red: phone/guitar.js), and a miss flashes that player's part of the TV at the edges.
const HIT_MS = 12, MISS_MS = 61;
function feel(seat, ok) {
  const now = performance.now(), last = (app.feelAt ||= new Map()), key = `${seat}:${ok}`;
  if (now - (last.get(key) || -1e9) < (ok ? 60 : 250)) return;
  last.set(key, now);
  if (seat !== KEYBOARD_SEAT && seat < GAMEPAD_SEAT_BASE && app.pads && app.pads.rumble) {
    try { app.pads.rumble(seat - 1, ok ? HIT_MS : MISS_MS); } catch (e) { console.warn("pad feel:", e.message); }
  }
  if (ok || app.demo) return;
  const n = app.split ? app.split.length : 1, side = app.split ? app.split.indexOf(seat) : 0;
  if (side < 0) return;
  const el = document.createElement("div");
  el.className = "missflash";
  el.style.left = `${(100 * side) / n}%`;
  el.style.width = `${100 / n}%`;
  els.hud.prepend(el);
  setTimeout(() => el.remove(), 420);
}

// While a song is on (paused too: the pause menu has its own way out) and on the singing screen (which has its own
// Stop and Band buttons in that corner) there is no way out to hit by accident: the arcade's Close (on its page, same
// site) and the Back button of this page on its own are put away, and come back on the results and in the menus.
let guardGone = false;   // the page is going away: its guard rule leaves the arcade page and is not made again (pageshow brings it back)
function guardStyle(create) {
  try {
    const doc = window.frameElement?.ownerDocument;
    if (!doc) return null;
    let st = doc.getElementById("jbExitGuard");
    if (!st && create) { st = doc.createElement("style"); st.id = "jbExitGuard"; st.textContent = "#arcBar{visibility:hidden!important}"; doc.head.appendChild(st); }
    return st;
  } catch { return null; }   // another site's page around us: nothing to guard
}
function guardExits() {
  if (guardGone) return;
  const away = app.running || app.duetOpen || !!document.querySelector("details.credits[open]");
  const back = document.getElementById("fsBack");
  if (back && (back.style.visibility === "hidden") !== away) back.style.visibility = away ? "hidden" : "";
  // The arcade's bar lives in the page around this frame, which clears the bar's own inline style every 700 ms (arcade/overlay.js put()):
  // a hidden-by-style bar showed again for up to 150 ms each time. A rule in a style element of ours is not touched by that.
  const st = guardStyle(away);
  if (st && st.disabled === away) st.disabled = !away;
}
addEventListener("pagehide", () => { guardGone = true; guardStyle(false)?.remove(); });
addEventListener("pageshow", () => { guardGone = false; });
setInterval(guardExits, 150);
// the top bar wraps to a second line on some screens: the menu's columns start below it, however tall it is
{
  const bar = document.querySelector(".topbar");
  if (bar && window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty("--topbar-h", `${bar.offsetHeight}px`)).observe(bar);
}
window.addEventListener("pagehide", () => { app.running = false; guardExits(); });

// The song time a press is judged at: the clock, less the TV delay (never for the demo,
// which presses off the clock itself, nor a song from a shared tab, which has its own lead).
function judgeTime(t) {
  return app.demo || app.live ? t : t - app.tvDelay;
}

// Two players, two highways: the screen splits down the middle and each half is the
// stage seen down that player's own road, with their own gems clearing, their own held
// frets lit and their own sparks. Seats are app.split, left then right.
function splitViews(t, w, h) {
  const now = Math.max(0, t);
  return app.split.map((id) => {
    const seat = app.play.seats.get(id);
    const starLit = !!(seat && seat.starUntil > app.play.time);
    const effects = app.effects.filter((e) => e.seat === id);
    const cam = camera(app.song, now, { starLit, ...cameraFeel(effects, now), aspect: w / app.split.length / h });
    return {
      id, cam,
      road: {
        song: app.song, gems: app.gems, now: t, held: app.tracker.seats.get(id)?.lanes || new Set(),
        settled: seat ? seat.settled : new Set(), effects, starLit, lanes: true,
      },
    };
  });
}
function drawSplit(t, w, h) {
  const views = splitViews(t, w, h);
  app.lastViews = views.map((v, i) => ({ cam: v.cam, w: w / views.length, h, x: (i * w) / views.length }));
  app.lastView = null;
  document.body.classList.toggle("starlit", views.some((v) => v.road.starLit));
  // the flat canvas carries nothing over a split stage (no singer plays in a split)
  app.scene.reset();
  app.backend.draw(app.scene, viewProjection(views[0].cam.eye, views[0].cam.target, views[0].cam.up, views[0].cam.fov, w / h, 0.1, 260, app.backend.depth01), w, h, true);
  app.stage.draw(t, app.play, views[0].cam, w, h, null, null, null, views);
  for (const tag of app.tagEls.values()) tag.hidden = true;
}

function drawOne(t, w, h) {
  // Song Road: the world bends with the song, and the camera leans into the curves and
  // looks up a climb or down a drop.
  const riding = !!(app.track && app.track.active && !app.live);
  const roadBend = riding ? bender(app.track.road, Math.max(0, t), SPEED) : null;
  const roadBass = riding ? (tt) => roadAt(app.track.road, tt).bass : null;
  const lead = app.play.seats.get(leadSeatId());
  const starLit = !!(lead && lead.starUntil > app.play.time);
  build(app.scene, {
    song: app.vocalSeat === null ? app.songNoVoice || (app.songNoVoice = { ...app.song, vocals: [] }) : app.song,
    gems: app.gems, now: Math.max(0, t),
    held: app.tracker.seats.get(leadSeatId())?.lanes || new Set(),
    settled: lead && lead.role === "guitar" ? lead.settled : new Set(),
    effects: app.effects, vocalState: app.vocalState, seat: lead, singOnly: app.singOnly,
    bend: roadBend, bassAt: roadBass, overlay: !!app.stage, backdrop: !app.stage && !roadBass && app.pic.ok,
  });
  // Only the lead seat's hits move the camera: four players would shake it constantly.
  const feel = cameraFeel(app.effects.filter((e) => e.lead !== false), Math.max(0, t));
  const cam = camera(app.song, Math.max(0, t), { starLit, ...feel, aspect: w / h });
  if (riding) {
    const here = roadAt(app.track.road, Math.max(0, t));
    cam.up = [Math.sin(here.roll), Math.cos(here.roll), 0];
    cam.target[1] += roadBend(-12)[1] * 0.8;
    cam.target[0] += roadBend(-12)[0] * 0.35;
    drawRoadMap(Math.max(0, t));
  }
  { const ms = performance.now(); if (app.running && !app.paused && app.lastMs && app.stage) { const g = ms - app.lastMs; if (g < 400) { app.frameSum = (app.frameSum || 0) + g; app.frameN = (app.frameN || 0) + 1; } } app.lastMs = ms; }   // average frame time of the song, for the 40 fps rule
  app.lastView = { cam, w, h };
  document.body.classList.toggle("starlit", starLit);
  { const look = app.stage ? "A" : "B"; if (app.look !== look) { app.look = look; (app.looks ||= []).push({ at: Math.round(performance.now()), song: +t.toFixed(2), look }); } }   // debug: which look was drawn, and when it changed (window.jukebox.looks)
  const usePic = (!app.stage || app.stage.lite) && !roadBass && app.pic.ok;   // level 4 (lite stage): the picture stays behind the 3D highway
  app.backend.draw(app.scene, viewProjection(cam.eye, cam.target, cam.up, cam.fov, w / h, cam.near, cam.far, app.backend.depth01), w, h, !!app.stage || usePic);
  app.pic.show(usePic);
  if (usePic) {
    let hype = 0;
    for (const s of app.play.seats.values()) hype = Math.max(hype, Math.min(1, s.combo / 40), s.starUntil > t ? 1 : 0);
    app.pic.update(t, app.song.bpm, hype, w, h);
  }
  if (app.stage) {
    app.stage.draw(t, app.play, cam, w, h, roadBend, {
      song: app.song, gems: app.gems, now: t, held: app.tracker.seats.get(leadSeatId())?.lanes || new Set(),
      settled: lead && lead.role === "guitar" ? lead.settled : new Set(), effects: app.effects, starLit,
      lanes: !app.singOnly, bassAt: roadBass,
    }, app.vocalSeat !== null && app.song.vocals.length ? { only: app.singOnly } : null);
    placeTags();
  }
}

// Which seat the highway is drawn for: the first guitar seat, since everyone reads
// the same chart. The gems clear as that player catches them.
function leadSeatId() {
  // Only seats that are in this song (review JUKEBOX-4): a friend who joined mid-song is in from the next one and must not take the highway.
  const mine = app.running && app.play ? activeSeats().filter((s) => app.play.seats.has(s.id)) : activeSeats();
  const seats = mine.length ? mine : activeSeats();
  for (const s of seats) if (s.role === "guitar") return s.id;
  return seats[0]?.id ?? KEYBOARD_SEAT;
}

// Early / Late: a small word over the circle when a hit was not perfect, so a player
// can tell which way they are off. Placed by projecting the lane's circle each time.
function judge(lane, which, side = -1) {
  const v = side >= 0 && app.lastViews ? app.lastViews[side] : app.lastView;
  if (!v || !app.song) return;
  const r = els.stage.getBoundingClientRect();
  const k = r.width / (app.lastViews && side >= 0 ? app.lastViews.reduce((a, b) => a + b.w, 0) : v.w);
  const vp = viewProjection(v.cam.eye, v.cam.target, v.cam.up, v.cam.fov, v.w / v.h, v.cam.near, v.cam.far, false);
  const p = transform(vp, [laneX(lane, app.song.lanes), 0.85, 0]);
  const el = document.createElement("span");
  el.className = `judge ${which}`;
  el.textContent = which === "early" ? "Early" : "Late";
  el.style.left = side >= 0 ? `${(v.x + (p[0] / p[3] * 0.5 + 0.5) * v.w) * k}px` : `${(p[0] / p[3] * 0.5 + 0.5) * r.width}px`;
  el.style.top = `${(-p[1] / p[3] * 0.5 + 0.5) * r.height}px`;
  els.judge.append(el);
  while (els.judge.children.length > 8) els.judge.firstChild.remove();
  setTimeout(() => el.remove(), 650);
}

// The big words over the highway: a streak, a new multiplier, star power, a lost
// streak. One at a time; a newer one replaces what is showing.
const STREAKS = [25, 50, 100, 150, 200, 300, 400, 500];
// In a split screen each half has its own (side 0 left, 1 right), over that player's road.
function callout(text, kind = "", side = -1) {
  let el = els.callout;
  if (side >= 0) {
    app.sideCallouts = app.sideCallouts || [];
    el = app.sideCallouts[side];
    if (!el) {
      el = app.sideCallouts[side] = document.createElement("p");
      el.setAttribute("aria-live", "polite");
      els.callout.after(el);
    }
  }
  if (side >= 0) {
    const n = app.split ? app.split.length : 2;
    el.style.left = `${(100 * side) / n}%`;
    el.style.right = `${100 - (100 * (side + 1)) / n}%`;
  }
  if (!els.titlecard.hidden) els.titlecard.hidden = true;   // a callout never lands on the song title: the title is cut at once
  el.textContent = text;
  el.className = `callout ${kind}${side >= 0 ? " side" : ""}`;
  void el.offsetWidth;          // restart the animation
  el.classList.add("go");
  document.body.classList.add("calling");      // the name signs step aside while the callout is up
  clearTimeout(app.callTimer);
  app.callTimer = setTimeout(() => document.body.classList.remove("calling"), 1250);
}

function handle(ev, t) {
  // In a split screen every player has a road of their own, so each gets the sounds,
  // words and camera kicks on it; otherwise only the lead seat does (four players would
  // shake one camera constantly).
  const side = app.split ? app.split.indexOf(ev.seat) : -1;
  const lead = side >= 0 || (!app.split && ev.seat === leadSeatId());
  // `t` is the judged time; sparks are timed on the screen's clock, so they start fresh.
  const shown = t + (app.demo || app.live ? 0 : app.tvDelay);
  for (const lane of ev.pressed) {
    const seat = app.play.seats.get(ev.seat);
    const before = seat ? { combo: seat.combo, mult: activeMultiplier(app.play, seat) } : null;
    const r = press(app.play, ev.seat, lane, t);
    if (app.moods) noteResult(app.moods, ev.seat, !!r.verdict, t);
    feel(ev.seat, !!r.verdict);
    if (!app.demo) { const off = pressOffset(app.gems, lane, t); if (off !== null) app.offsets.push(off); }
    app.effects.push({ lane, at: shown, kind: r.verdict ? "hit" : "miss", lead, seat: ev.seat });
    if (!before || !lead) continue;
    if (!r.verdict && app.audio && app.audio.sfx) app.audio.sfx("miss");
    if (app.audio && app.audio.react) { app.audio.react(r.verdict ? r.combo : 0, r.verdict ? "hit" : "miss"); if (r.verdict && app.audio.hitTick) app.audio.hitTick(r.combo); }
    if (r.verdict && r.verdict !== "perfect") judge(lane, r.off > 0 ? "early" : "late", side);
    if (r.verdict) {
      if (r.multiplier > before.mult) {
        app.effects.push({ lane: 0, at: shown, kind: "level", seat: ev.seat });
        callout(`${r.multiplier}x multiplier`, "level", side);
      } else if (STREAKS.includes(r.combo)) {
        callout(`${r.combo} note streak!`, "streak", side);
        if (r.combo >= 50 && app.audio && app.audio.sfx) app.audio.sfx("cheer");
      }
    } else if (before.combo >= 20) {
      callout("streak lost", "lost", side);
    }
  }
  for (const lane of ev.released) release(app.play, ev.seat, lane, t);
  if (ev.star && activateStar(app.play, ev.seat, t).started) {
    app.effects.push({ lane: 0, at: shown, kind: "star", seat: ev.seat });
    callout("Star power!", "star", app.split ? app.split.indexOf(ev.seat) : -1);
    if (app.audio && app.audio.sfx) app.audio.sfx("cheer");
  }
}

// ---------------------------------------------------------------- pause
// Esc or P, the Pause button, or leaving the tab. A song from a shared tab cannot be
// paused (that tab keeps playing), so it only stops.
async function setPaused(on, { silent = false } = {}) {
  if (!app.running || app.paused === on) return;
  if (on && app.live) return;
  app.paused = on;
  els.pause.hidden = !on;
  if (on) {
    const w = document.getElementById("pausewho");
    if (w) w.textContent = (nav && nav.owner && nav.owner !== "Pad" ? nav.owner + " paused. " : "Paused. ") + "Press Start or A on any controller, or tap Resume, to go on.";
    app.keys.clear();
    app.touches.clear();
    await app.audio.pause();
    els.resume.focus();
  } else {
    // Let go of whatever was held when the menu came up, then carry on.
    if (!silent) for (const seat of [...app.tracker.seats.keys()]) {
      for (const lane of dropSeat(app.tracker, seat).released) release(app.play, seat, lane, judgeTime(app.audio.now()));
    }
    app.settle = true;
    await app.audio.resume();
  }
}
function togglePause() { return setPaused(!app.paused); }

// Ends the song where it is, with no results screen (Restart).
function abortSong() {
  app.running = false;
  adoptStage();
  app.paused = false;
  cancelAnimationFrame(app.raf);
  if (app.audio) app.audio.stop();
  els.callout.className = "callout";
  clearTags();
}

// ---------------------------------------------------------------- start and stop
// Starts a song: the song file, or `live`, a song heard from a shared tab (UC-Y), which
// brings its own song, gems and audio clock: { song, gems, audio }.
// One start at a time (review JUKEBOX-2): every await below (stage, microphone question, audio start) used to leave a window where a second press began a second song.
async function startSong(live = null) {
  if (app.booting) return;
  const id = app.booting = app.startId = (app.startId || 0) + 1;
  try { await startSongOnce(live, id); } finally { if (app.booting === id) app.booting = 0; renderMenu(); }   // the menu button comes back however the start ended
}
// A start the player has left (another song picked, Back) lets go of the flag at once; when its awaits finish it stands down.
function abandonStart() { rules.abandonStart(app); }
async function startSongOnce(live, id) {
  if (!app.backend || app.running || app.starting || (!live && !(app.track && app.track.active) && !app.bundle)) return;
  app.bundle?.ctx.resume(); // while the tap that started this still counts
  if (!activeSeats().length) return;
  if (app.stageDeferred && !app.stage && !live) {
    app.starting = true;
    await buildStageBehindCurtain();
    if (!rules.endWait(app, id) || app.running || app.duetOpen) return;
  }
  // The 3D stage loads after the menu is up. Building it takes seconds of the page's
  // time, so a song started before it is ready would freeze for those seconds mid-song
  // (and the split screen needs it): wait for it first, at most 4 s.
  // At the tap: a fast phone (good probe) whose full stage is already building waits for it, 10 s in all, so the first song has the band; a slow one goes straight to level 4.
  // With a GPU the flat look never shows: if level 4 is not up yet the picture stays with SETTING UP THE STAGE, up to 20 s.
  const goodProbe = app.cpuMs <= 130 && !liteRecently();
  if (!live && app.liteReady && (!app.stage || (goodProbe && app.stage.lite && !app.bandDone))) {
    app.starting = true;
    const label = els.maction.textContent;
    els.maction.textContent = "Setting up the stage...";
    els.maction.disabled = true;
    const t0 = performance.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    if (goodProbe && !app.bandDone && app.bandReady) await Promise.race([app.bandReady, sleep(10000)]);
    if (!app.stage) await Promise.race([app.liteReady, sleep(Math.max(0, 20000 - (performance.now() - t0)))]);
    const wanted = rules.endWait(app, id);
    els.maction.textContent = label;
    renderMenu();
    if (!wanted || app.running || app.duetOpen) return;   // Duet Night was opened while the stage loaded, or the player left
  }
  const seats = activeSeats();
  if (!seats.length) return;
  app.live = live;
  const riding = !live && app.track && app.track.active;
  app.song = live ? live.song : riding ? forLevel(songForPart(app.track.song), app.level) : app.builtin.song;
  app.gems = live ? live.gems : riding ? buildGems(app.song) : app.builtin.gems;
  app.song = withWords(app.song);
  if (SHORT) app.song = { ...app.song, duration: Math.min(app.song.duration, 28) };   // ?short=1: the song ends at 28 s, with the real result screen
  app.songNoVoice = null;
  if (app.stage) {
    app.stage.setRoad(!!riding);
    app.stage.setDrums(live || riding ? null : drumHits());
  }
  els.roadmap.hidden = !riding;
  document.body.classList.toggle("riding", !!riding);
  const singer = seats.find((s) => s.role === "vocals");
  if (singer && !(await openMic())) {
    // No microphone: that seat plays guitar instead rather than sitting silent.
    app.roles.set(singer.id, "guitar");
    renderSeats();
  }
  if (app.startId !== id) return;   // the player went Back or picked another song while the microphone question was up
  const final = activeSeats();
  app.play = createPlay(app.song, app.gems, final);
  app.vocalSeat = final.find((s) => s.role === "vocals")?.id ?? null;
  // Two to four guitars and nobody singing: a highway each, side by side (drawSplit).
  // A singer's pitch band needs the whole screen, so with a singer everyone shares one.
  const guitars = final.filter((s) => s.role === "guitar").map((s) => s.id);
  app.split = !riding && app.vocalSeat === null && guitars.length >= 2 && guitars.length <= 4 && !noSplit ? guitars : null;
  app.singOnly = final.every((s) => s.role === "vocals");
  document.body.classList.toggle("singing", app.singOnly);
  app.vocalState = createVocals(app.song);
  app.effects = [];
  app.offsets = [];
  app.moods = createMoods();
  app.beatSentAt = 0; app.beatOff = false;
  app.paused = false;
  els.pause.hidden = true;
  app.lyricIndex = -2;
  app.tracker = createTracker();

  els.latejoin.hidden = true;
  els.hudseats.replaceChildren(...final.map(hudFor));
  els.hudseats.style.setProperty("--n", String(app.split ? app.split.length : 1));
  els.hud.querySelectorAll(".splitline").forEach((el) => el.remove());
  if (app.split) for (let i = 1; i < app.split.length; i++) {
    const line = document.createElement("div");
    line.className = "splitline";
    line.style.left = `${(100 * i) / app.split.length}%`;
    els.hud.prepend(line);
  }
  castBand(final);
  show("play");

  const audio = app.audio = live ? live.audio : riding ? createFileAudio(app.track.ctx, app.track.buffer, app.roadTrim) : createFileAudio(app.bundle.ctx, app.bundle.buffer);
  // A start the player left stands down without touching anything a newer start owns (its screen, its audio).
  const standDown = () => { if (!app.booting && !app.running) show("join"); };
  if (app.vocalSeat !== null) await openMic();
  if (app.startId !== id) { standDown(); return; }
  // A live song needs no count-in of its own: the room hears it LEAD seconds after it
  // starts, and those seconds count down.
  if (audio.setBpm) audio.setBpm(app.song.bpm);
  if (!live) await warmStage();
  if (app.startId !== id) { standDown(); return; }
  prefetchEndSounds();                             // the end screen's recorded sounds are fetched while the song plays
  if (live) await audio.start(); else await audio.start(-COUNT_IN);
  if (app.startId !== id) { audio.stop(); standDown(); return; }
  if (app.stage) {
    app.stage.setTempo(app.song.bpm);
    app.stage.setSound(audio.levels ? () => audio.levels() : null);
  }
  els.lyric.textContent = live ? "Listening to the shared tab..." : "";
  app.running = true;
  guardExits();                                  // the arcade's Close goes away at once, not at the next 150 ms tick
  if (document.hidden) setPaused(true);         // it finished loading after the player left
  cancelAnimationFrame(app.idleRaf);
  app.raf = requestAnimationFrame(frame);
}

// The bundled song's written drum hits, which the drummer on stage plays; null for a song without any.
function drumHits() { return app.written?.parts?.drums || null; }

// The top of the results screen: stars and a grade for the best player, the score
// counting up, and a personal best kept on this machine (not for the demo).
function starsFor(accuracy) {
  return accuracy >= 0.98 ? 5 : accuracy >= 0.9 ? 4 : accuracy >= 0.75 ? 3 : accuracy >= 0.5 ? 2 : 1;
}
function showVerdict(rows, stoppedAt = null) {
  const top = rows[0], line = headline(rows);
  const sub = document.getElementById("resultsub");
  sub.textContent = line.sub; sub.hidden = !line.sub;
  const title = document.getElementById("resulttitle");
  title.textContent = line.title;   // with a match: who won; alone: the best line, set below once it is known
  document.getElementById("results").classList.toggle("versus", rows.length > 1);
  if (!top) { els.verdict.hidden = true; return null; }
  const stars = starsFor(top.accuracy);
  const grade = top.accuracy >= 0.98 ? "S" : ["D", "C", "B", "A", "A"][stars - 1];
  const part = app.song.partKind && app.song.partKind !== "guitar" ? `.${app.song.partKind}` : "";   // each part has its own chart
  const key = `jukebox.best.${app.song.title}.${app.song.level || "hard"}${part}`;
  let best = 0;
  try { best = Number(localStorage.getItem(key)) || 0; } catch {}
  const isBest = !app.demo && !app.live && top.score > best;
  if (isBest) try { localStorage.setItem(key, String(top.score)); } catch {}
  els.verdict.hidden = false;
  const starHtml = [1, 2, 3, 4, 5].map((i) => `<i class="${i <= stars ? "on" : ""}" style="--d:${(0.6 + (i - 1) * 0.45).toFixed(2)}s">&#9733;</i>`).join("");
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const bestLine = stoppedAt !== null ? `Stopped at ${clock(stoppedAt)} of ${clock(app.song.duration)}. Play to the end for stars.` : isBest ? (best ? "New best" : "Your first score")
    : best ? `Best: ${best.toLocaleString()}` : "";
  els.verdict.innerHTML = `${stoppedAt !== null ? "" : `<div class="stars" aria-label="${stars} of 5 stars">${starHtml}</div>`}
    <div class="big"><span class="count">0</span> <small></small></div>
    ${rows.length < 2 ? `<p class="solodetail">${Math.round(top.accuracy * 100)}% of notes &middot; best streak ${top.bestCombo}</p>` : ""}`;
  if (rows.length < 2 && bestLine) title.textContent = bestLine;    // YOUR FIRST SCORE / NEW BEST / BEST: n, in place of "How that went"
  const lvl = LEVELS[app.song.level];
  els.verdict.querySelector("small").textContent = lvl && !app.live ? lvl.label : top.name;
  const el = els.verdict.querySelector(".count");
  const t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / 1400);
    el.textContent = Math.round(top.score * (1 - Math.pow(1 - k, 3))).toLocaleString();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  setTimeout(() => { el.textContent = top.score.toLocaleString(); }, 1600);
  return { stars, isBest, grade };
}

function finishSong() {
  if (!app.running) return;
  app.running = false;
  // a whole song at the lowest full level and still under 28 fps: the next page loads on level 4 (the lite stage) for three days
  if (app.stage && !app.stage.lite && app.stage.quality >= 3 && app.frameN > 300 && app.frameSum / app.frameN > 1000 / 28) {
    try { localStorage.setItem("jb-lite-until", String(Date.now() + 3 * 24 * 3600 * 1000)); } catch { /* ok */ }
  }
  app.frameSum = app.frameN = 0;
  adoptStage();
  cancelAnimationFrame(app.raf);
  // a grade is for the song, so one stopped early gets none
  const at = app.audio ? app.audio.now() : 0;
  const stoppedAt = !app.live && at < app.song.duration - 3 ? Math.max(0, at) : null;
  if (stoppedAt === null) app.resultsAt = performance.now();
  if (app.vocalSeat !== null) finishVocals(app.vocalState, app.play, app.vocalSeat);
  if (app.audio) app.audio.stop();
  const verdict = showVerdict(summary(app.play), stoppedAt);
  if (verdict && stoppedAt === null && app.audio && app.audio.context) playEnd(app.audio.context, { stars: verdict.stars, isBest: verdict.isBest, seed: (app.endCount = (app.endCount || 0) + 1) });
  else if (app.audio && app.audio.sfx) app.audio.sfx("roar");
  if (!app.demo) markVeteran(true);
  els.scoreboard.replaceChildren();
  summary(app.play).forEach((row, i) => {
    const li = document.createElement("li");
    const pct = Math.round(row.accuracy * 100);
    li.innerHTML = `<span class="rank">${i + 1}</span>
      <span><b>${row.name}</b>${row.role === "vocals" ? " - voice" : ""}
        <span class="detail">${pct}% of notes &middot; best streak ${row.bestCombo}</span></span>
      <span class="pts">${row.score.toLocaleString()}</span>`;
    els.scoreboard.append(li);
  });
  showDelayHint();
  sendMoods(0, true);
  show("results");
  clearTags();
  if (app.live) {
    // Back to the song file: a shared tab cannot be played again from the start.
    app.live = null;
    app.song = app.builtin.song;
    app.gems = app.builtin.gems;
    if (app.stage) app.stage.setTempo(app.song.bpm);
  }
  idleBand();
}

// ---------------------------------------------------------------- TV delay
// The picker in the top bar, and after a song a line saying how late the presses landed,
// with a button that sets the delay that would have centred them.
function setTvDelay(ms) {
  ms = clampDelayMs(ms);
  app.tvDelay = ms / 1000;
  try { localStorage.setItem("jukebox.tvDelay", String(ms)); } catch { /* private window: this visit only */ }
  renderTvDelay();
}
function renderTvDelay() {
  const ms = Math.round(app.tvDelay * 1000);
  const choices = [...new Set([...DELAY_CHOICES, ms])].sort((a, b) => a - b);
  if (els.tvdelay.options.length !== choices.length || [...els.tvdelay.options].some((o, i) => Number(o.value) !== choices[i])) {
    els.tvdelay.replaceChildren(...choices.map((v) => new Option(v ? `TV delay ${v} ms` : "TV delay: none", String(v))));
  }
  els.tvdelay.value = String(ms);
}
function showDelayHint() {
  const s = app.demo || app.live ? null : suggestDelay(app.offsets, Math.round(app.tvDelay * 1000));
  els.delayhint.hidden = !s;
  if (!s) return;
  const way = s.lateMs > 0 ? "late" : "early";
  els.delayhint.querySelector("span").textContent =
    `Your presses landed about ${Math.abs(s.lateMs)} ms ${way}. On a TV the game is cast to, that is the TV's delay.`;
  const b = els.delayhint.querySelector("button");
  b.textContent = `Set TV delay to ${s.suggestMs} ms`;
  b.onclick = () => { setTvDelay(s.suggestMs); els.delayhint.hidden = true; };
}

// ---------------------------------------------------------------- the band
// Puts the seats onto the characters and makes a name tag for each one played. A guitar
// seat past the third has no character, and the page says so rather than dropping it.
function castBand(seats) {
  if (!app.stage) return;
  const { cast, unplaced } = app.stage.cast(seats);
  clearTags();
  for (const part of PARTS) {
    if (!cast[part]) continue;
    if (app.demo && cast[part].name === "Autoplay") continue;   // the score plate already says AUTOPLAY; no second sign over the band
    const tag = document.createElement("div");
    tag.className = "tag";
    const [r, g, b] = PART_COLORS[part];
    const lit = `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;   /* no tag background: it would show in the plate's cut corners */
    const label = document.createElement("span");
    label.style.color = lit;   /* lit in the part's colour on the dark framed plate */
    label.textContent = cast[part].name;
    tag.append(label);
    els.tags.append(tag);
    app.tagEls.set(part, tag);
  }
  els.bandnote.textContent = unplaced.length
    ? `${unplaced.map((u) => u.name).join(", ")} ${unplaced.length === 1 ? "plays" : "play"} without a character: the band has three guitar parts.`
    : "";
}

function clearTags() {
  els.tags.replaceChildren();
  app.tagEls.clear();
}

function placeTags() {
  const W = window.innerWidth, H = window.innerHeight;
  for (const [part, tag] of app.tagEls) {
    const at = app.stage.headOnScreen(part, W, H);
    tag.hidden = !at;
    if (at) { tag.style.left = `${at.x}px`; tag.style.top = `${at.y}px`; }
  }
}

// A browser drawing in software cannot keep a 3D stage and a song going at once.
const SLOW_CPU_MS = 190;   // probe time on a desktop is about 110 ms; 190 and over is 1.7x slower or worse
// A middling device (190 to this) could build the stage once, at PLAY of the first song, behind a curtain. Measured 12-23 at 2x slower CPU and 9 Mbit/s:
// the build took 23 s (the curtain would not do) and the song then ran with 55 frames over 50 ms, under 40 fps, so there is no middle tier: the same as SLOW_CPU_MS.
const MID_CPU_MS = SLOW_CPU_MS;
const VERY_BAD_CPU_MS = 380;   // twice the slow mark: such a phone never builds the full stage
const liteRecently = () => { try { return Number(localStorage.getItem("jb-lite-until")) > Date.now(); } catch { return false; } };
// The flat look is only for a device with no graphics hardware. A device that once ran a song slowly was sent flat for good (jb-flat): that setting is cleared once here
// (new key version), and nothing writes it any more: a slow phone gets a lower level of the 3D stage and climbs back when it runs smoothly.
try { if (!localStorage.getItem("jb-flat-reset-2")) { localStorage.removeItem("jb-flat"); localStorage.setItem("jb-flat-reset-2", "1"); } } catch { /* storage off */ }

// The 3D stage, once it is built and no song is running: it takes over from the flat stage.
// A middling device builds the stage once, when the first song is started: a curtain with a SKIP (which takes the flat stage) while it does.
async function buildStageBehindCurtain() {
  const cur = document.getElementById("curtain"), btn = document.getElementById("curtainskip");
  let skip = false;
  btn.onclick = () => { skip = true; };
  cur.hidden = false;
  await new Promise((r) => setTimeout(r, 700));   // a moment to paint the curtain and to be skipped; then the build holds the page
  app.stageAsked = true;
  app.stageDeferred = false;
  if (!skip) { app.bandDone = false; app.bandReady = loadBand().finally(() => { app.bandDone = true; }); await app.bandReady; }
  cur.hidden = true;
}

function adoptStage() {
  const stage = app.stagePending;
  if (!stage || stage === app.stage) return;
  if (app.stage && !app.stage.lite) return;     // the full stage is in: nothing replaces it
  app.stagePending = null;
  const old = app.stage;
  app.stage = stage;
  app.stage.setDuet(app.duetOpen);
  app.stage.setDrums(drumHits());
  els.bandnote.textContent = "";
  if (stage.lite) { els.band.hidden = true; if (stage.canvas) stage.canvas.hidden = false; }
  else {   // the full stage takes over from level 4: its canvas shows, the picture fades, the lite renderer goes
    els.band.hidden = false;
    app.pic.fade();
    if (old && old.lite) { if (old.canvas) old.canvas.hidden = true; old.dispose && old.dispose(); }
  }
  idleBand();
}

// A fixed bit of arithmetic, timed: the same sum on a phone that is three times slower takes three times as long.
function cpuProbe() {
  const t0 = performance.now();
  let x = 0;
  for (let i = 0; i < 1.2e6; i++) x += Math.sqrt(i) * Math.sin(i);
  app.cpuSink = x;
  return Math.round(performance.now() - t0);
}

function noGraphicsHardware() {
  const gl = document.createElement("canvas").getContext("webgl2");
  const info = gl && gl.getExtension("WEBGL_debug_renderer_info");
  return !!info && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
}

// A machine that cannot draw the stage fast enough to play on gets the flat highway instead.
function dropSlowStage() {
  if (!app.stage || !app.stage.tooSlow) return;
  app.stage = null;
  els.band.hidden = true;
  clearTags();
  els.bandnote.textContent = "This device is too slow for the 3D stage, so the song plays on the flat highway.";
}

// Between songs the band keeps playing behind the join and results screens, on the
// page clock, with nobody steering any of it.
function idleBand() {
  if (!app.stage || app.running) return;
  cancelAnimationFrame(app.idleRaf);
  const tick = () => {
    if (app.running) return;
    dropSlowStage();
    if (!app.stage) return;
    app.idleRaf = requestAnimationFrame(tick);
    const t = performance.now() / 1000;
    const { w, h } = sizeCanvas();
    const cam = app.duetOpen ? duetCamera(w / h) : camera(app.song, t, { aspect: w / h });
    const finale = document.body.dataset.screen === "results" && !app.duetOpen;   // after a song: the fretboard is gone, the band stands in the part of the picture the board leaves free
    if (finale) {
      const f = [cam.target[0] - cam.eye[0], cam.target[1] - cam.eye[1], cam.target[2] - cam.eye[2]], d = Math.hypot(...f), up = cam.up;
      const r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], rl = Math.hypot(...r) || 1;
      const worldH = 2 * d * Math.tan(cam.fov / 2), wide = w / h > 1.25;
      const dx = wide ? 0.2 * worldH * (w / h) : 0, dy = wide ? 0 : -0.26 * worldH;   // sideways: the band to the left of the board; upright: up above it
      for (let i = 0; i < 3; i++) { const m = (r[i] / rl) * dx + up[i] * dy; cam.eye[i] += m; cam.target[i] += m; }
    }
    if (app.backend) {
      build(app.scene, { song: { ...app.song, vocals: [] }, gems: [], now: t, held: new Set(), settled: new Set(), effects: [], vocalState: null, seat: null, singOnly: true, overlay: true });
      app.backend.draw(app.scene, viewProjection(cam.eye, cam.target, cam.up, cam.fov, w / h, cam.near, cam.far, app.backend.depth01), w, h, true);
    }
    app.stage.draw(t, null, cam, w, h, null, app.duetOpen || finale ? null : { song: app.song, gems: [], now: t });
  };
  app.idleRaf = requestAnimationFrame(tick);
}

// The bundled songs for Song Road (songs/music/credits.json): one button each on the
// Song Road card, beside "your own song".
async function loadMusic() {
  els.roadsongs.replaceChildren(...app.music.map((m) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "songpick";
    b.innerHTML = "<b></b><span></span>";
    b.querySelector("b").textContent = m.title;
    b.querySelector("span").textContent = `${m.author} - ${m.blurb}`;
    b.addEventListener("click", () => loadRoadSong(m));
    return b;
  }));
}

async function loadRoadSong(m) {
  if (app.running) return;
  const loadNo = rules.beginRoadLoad(app);   // the number is taken at the tap, so a slow download cannot overtake a later tap
  els.roadnote.textContent = `Loading "${m.title}"...`;
  try {
    const blob = await (await fetch(`songs/music/${m.file}`)).blob();
    if (!rules.roadLoadCurrent(app, loadNo)) return;
    await loadRoadFile(new File([blob], m.file, { type: "audio/mpeg" }), { title: m.title, artist: m.author, loadNo });
  } catch (e) {
    els.roadnote.textContent = `"${m.title}" could not be loaded: ${e.message}`;
  }
}

async function loadBand() {
  app.liteReady = new Promise((r) => { app.liteResolve = r; });
  app.pic.menu();
  try {
    const duetCredits = await (await fetch("songs/duet/audio/credits.json")).json();
    const credits = [...await (await fetch("models/credits.json")).json(), ...(app.music || []), ...duetCredits];
    els.creditlist.replaceChildren(...credits.map((c) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = c.source; a.target = "_blank"; a.rel = "noopener"; a.textContent = c.title;
      const by = document.createElement("a");
      by.href = c.authorUrl; by.target = "_blank"; by.rel = "noopener"; by.textContent = c.author;
      const lic = document.createElement("a");
      lic.href = c.licenseUrl; lic.target = "_blank"; lic.rel = "noopener"; lic.textContent = c.license;
      if (c.creditLine) { a.textContent = c.creditLine; li.append(a, " (", lic, ")"); }   // the credit line the author asks for, as they wrote it
      else li.append(a, " by ", by, " (", lic, ")");
      return li;
    }));
    const { createStage } = await import("./js/stage3d.js");
    if (app.stageMarks) app.stageMarks.imported = Math.round(performance.now());
    const forceWebGL = new URLSearchParams(location.search).get("backend") === "gl";
    // ?stage=keep draws the stage however slow the machine is (for the browser tests)
    const keep = new URLSearchParams(location.search).get("stage") === "keep";
    if (!keep && noGraphicsHardware()) {
      els.bandnote.textContent = "This device has no graphics acceleration, so the song plays on the flat highway.";
      app.liteResolve && app.liteResolve();
      return;
    }
    // Measured 12-23: building the stage holds the page for 2.6 s on a desktop, 8 s at 2x slower and 20 s at 4x. A song's presses are judged
    // when the page gets to them, so a slow device never builds it (the flat stage is its show).
    // (the CPU probe no longer decides for the flat look: it only picks the level the 3D stage starts at; the picture of the stage stands in until it is built)
    const startQuality = app.cpuMs > SLOW_CPU_MS ? 2 : app.cpuMs > 130 ? 1 : 0;
    // Level 4: the stage picture behind, only the wooden highway and the round gems in 3D (js/stagelite.js). For a phone whose probe is very bad, one whose last song
    // stayed under 28 fps at level 3 (remembered for three days), or ?quality=4.
    const forced = new URLSearchParams(location.search).get("quality");
    const lite = forced === "4" || (forced === null && !keep && (app.cpuMs > VERY_BAD_CPU_MS || liteRecently()));
    // The stand-in while the full stage loads is ALWAYS level 4 (the picture with the 3D wooden highway and round gems), never the flat look: it is built first, on a canvas of its
    // own (it takes about a second), and the full stage is built behind it and takes over between songs. The flat look is only for a device with no graphics hardware.
    let liteStage = null;
    try {
      const { createLiteStage } = await import("./js/stagelite.js");
      const canvas = document.getElementById("bandlite") || Object.assign(document.createElement("canvas"), { id: "bandlite" });
      canvas.setAttribute("aria-hidden", "true"); els.band.before(canvas);
      liteStage = await createLiteStage(canvas, { bpm: app.song.bpm, forceWebGL });
      liteStage.lite = true; liteStage.canvas = canvas;
      app.stagePending = liteStage;
      if (!app.running) adoptStage();
    } catch (e) { console.error("level 4 stage:", e); app.liteResolve && app.liteResolve(); }
    app.liteResolve && app.liteResolve();
    if (lite && liteStage) { app.stageReadyAt = Math.round(performance.now()); return; }
    // Building the full stage holds the page for seconds (more on a slow phone): not while a song is starting or running. It waits (the first song plays on level 4 at a steady
    // frame rate) and is built in the menu or on the results screen; ?stage=keep (the browser tests) builds at once.
    while (!keep && app.cpuMs > 130 && (app.pendingMode != null || app.booting || app.running)) await new Promise((r) => setTimeout(r, 500));
    try {
      const { createStage } = await import("./js/stage3d.js");
      const stage = await createStage(els.band, { bpm: app.song.bpm, forceWebGL, keep, startQuality });
      app.stageReadyAt = Math.round(performance.now());   // debug: when the 3D stage was ready
      if (app.stageMarks) app.stageMarks.created = app.stageReadyAt;
      app.stagePending = stage;
      if (!app.running) adoptStage();   // ready while a song plays: it takes over after the song, never in it
    } catch (e) {
      console.error("full stage (level 4 stays):", e);   // stage3d.js failed to load or threw: level 4 keeps playing, never the flat look
      if (!liteStage) throw e;
    }
    return;
  } catch (e) {
    // The game plays without the band; the page says why it is missing.
    els.bandnote.textContent = `The band could not load, so the song plays without it: ${e.message}`;
    app.liteResolve && app.liteResolve();
    console.error(e);
  }
}

// ---------------------------------------------------------------- YouTube Music (UC-Y)
function ytNote(text, bad = false) {
  els.ytnote.textContent = text;
  els.ytnote.classList.toggle("err", bad);
}

// What the game can hear, on the line under the highway (Y2, Y3a, Y6). `t` is song time;
// the tab's sound reaches the charter LEAD seconds before the room hears it.
function liveStatus(c, t) {
  const heard = t + app.live.audio.lead;           // how far into the tab the charter is
  let text;
  if (c.heardAt === null) {
    text = heard > 5
      ? "No sound is coming from the shared tab. Is the song playing, and was “Also share tab audio” ticked?"
      : "Listening to the shared tab...";
  } else if (!c.gems.length && heard - c.heardAt > 6) {
    text = "The game hears the song but finds no notes in it to chart yet.";
  } else {
    text = "Hearing the song. The words are in the YouTube Music window.";
  }
  if (els.lyric.textContent !== text) els.lyric.textContent = text;
}

// Y1: a window of its own, because YouTube Music refuses to load inside another page.
function openYouTube() {
  const win = window.open("https://music.youtube.com/", "jukebox-ytm", "popup,width=560,height=880");
  ytNote(win
    ? "Pick a song in the YouTube Music window and let it play, then press 2."
    : "The browser blocked the window. Open music.youtube.com in a tab of its own, then press 2.");
}

// Y2 and Y3: share that tab's sound, then play the song it is playing.
async function playYouTube() {
  if (!activeSeats().length) {
    app.keyboardIn = true;
    app.roles.set(KEYBOARD_SEAT, "guitar");
    noticeSeat(KEYBOARD_SEAT);
  }
  let stream;
  try {
    stream = await shareTab();
  } catch (e) {
    ytNote(`The game could not hear the tab: ${e.message}.`, true);
    return;
  }
  try {
    const live = { song: null, gems: null, audio: null, shareEnded: false };
    live.audio = await createLiveAudio(stream, { onEnded: () => { live.shareEnded = true; } });
    const c = live.audio.charter;
    live.song = {
      title: "YouTube Music", artist: "live", bpm: app.builtin.song.bpm, lanes: c.o.lanes,
      duration: Infinity, guitar: [], vocals: c.vocals, lyrics: [],
    };
    live.gems = c.gems;
    ytNote("");
    await startSong(live);
  } catch (e) {
    for (const track of stream.getTracks()) track.stop();
    ytNote(`The song could not start: ${e.message}.`, true);
  }
}

// ---------------------------------------------------------------- the menu
// The modes, one button each down the side. The info card explains the selected one, and its button starts it. `slot` moves a piece of
// the old join screen into the card (the phones' code, the YouTube steps).
const coarse = matchMedia("(pointer: coarse)").matches && matchMedia("(hover: none)").matches;
const MENU = [
  { id: "play", icon: "guitar", color: "#6ad7ff", kicker: "Guitar, bass, drums or vocals", title: "Join the band",
    lines: ["Pick your part up top.", "Hit the gem as it crosses the line.", "Ten in a row doubles it."],
    action: "Play", run: () => startSolo(),
    body: ["Pick guitar, bass, drums or vocals up top. Gems come down five lanes: press the matching key as one crosses the white line, 1 to 5 (or A S D F G), and Space for star power. On a touch screen, tap the circles. On drums the lanes are kick, snare, hi-hat, tom and crash.",
      "Ten in a row doubles your score, and it climbs to four times. Hold a long gem to keep it scoring."] },
  { id: "road", icon: "road", color: "#ff8f24", kicker: "Your music", title: "Song Road",
    lines: ["Drop in any song.", "The road rises and falls with it.", "Drops plunge. Choruses fly."],
    action: "Ride", run: () => (app.track ? startRoad() : app.music && app.music[0] ? loadRoadSong(app.music[0]) : els.roadfile.click()), slot: () => els.roadbox,
    body: ["Pick a song file and ride it: the quiet parts climb, the loud parts race downhill, a drop plunges, and the mountains either side jump with the bass. The notes are written from the song itself, on its own beats.",
      "Pick one of the songs below, or ride your own: it is read on this device and never uploaded. MP3, M4A, WAV, OGG or FLAC."] },
  { id: "sing", icon: "mic", color: "#ff4fd8", kicker: "Grab the mic", title: "Duet mode",
    lines: ["One singer or two.", "See your voice on the note.", "An octave out still counts."],
    action: "Sing", run: () => openDuet(),
    body: ["Songs everybody knows, alone or as a duet. The notes run toward a line on the left, and your voice draws itself there: sing until the dot sits on the note.",
      "Take turns line by line, or sing everything together. One microphone works, two are better."] },
  { id: "party", icon: "phones", color: "#31f261", kicker: "Up to four players", title: "Band party",
    lines: ["Phones are the guitars.", "Scan the code to join.", "One of you can sing."],
    action: "Start the band", run: () => startParty(), slot: () => els.joinbox,
    body: ["Everyone scans the code and their phone becomes a guitar: hold it sideways and press the button of the gem's colour. Two to four guitars get a highway each, side by side. Set one player to Sing and this device's microphone is theirs (then everyone shares one highway)."] },
  { id: "demo", icon: "play", color: "#ffd36a", kicker: "Sit back", title: "Watch a demo",
    lines: ["The band plays the song itself.", "Sparks, star power, the crowd.", "Then it's your turn."],
    action: "Watch", run: () => startDemo(),
    body: ["The game plays the song for you at the level you picked. It misses a note now and then."] },
  ...(coarse ? [] : [{ id: "youtube", icon: "wave", color: "#ff5a5a", kicker: "Any song", title: "YouTube Music",
    lines: ["Play along to any song.", "Notes charted live", "from the sound itself."],
    action: "Open YouTube Music", run: () => els.ytopen.click(), slot: () => els.live,
    body: ["Open YouTube Music, pick a song, then share that tab's sound here. The notes are written from what the song actually sounds like, three seconds ahead of you."] }]),
];
app.menuIndex = 0;

function renderMenu() {
  const item = MENU[app.menuIndex];
  els.mkicker.textContent = item.kicker;
  els.mkicker.style.color = item.color;
  els.mtitle.textContent = item.title;
  els.mbody.replaceChildren(...item.body.map((t) => { if (coarse) t = t.replace(/press the matching key(.*?), 1 to 5 \(or A S D F G\), and Space for star power\. On a touch screen, tap the circles\./, "tap its circle$1."); const p = document.createElement("p"); p.textContent = t; return p; }));
  const slot = item.slot ? item.slot() : null;
  if (app.wizard && app.wizard.isOpen) { /* the wizard holds the join box while it is open */ }
  else if (slot && slot.parentElement !== els.mslot) els.mslot.replaceChildren(slot);
  else if (!slot) {
    for (const el of [...els.mslot.children]) document.querySelector(".stash").append(el);
  }
  els.infocard.style.setProperty("--c", item.color);
  els.maction.style.setProperty("--c", item.color);
  const seats = activeSeats().length;
  els.maction.textContent = app.starting ? els.maction.textContent : item.id === "party" && !seats ? "Play solo" : item.action;   // while the stage sets up the button keeps saying so (review JUKEBOX-1)
  els.maction.disabled = !modeReady(item);
  if (TOUCH) {
    // On a touch screen PLAY is never dead grey: a tap before everything is loaded is remembered, the button says STARTING with a filling bar
    // and the mode starts by itself the moment it can (pendingMode, the 120 ms timer below).
    els.maction.disabled = false;
    const wait = app.pendingMode != null || !!app.booting;
    els.maction.classList.toggle("starting", wait);
    if (app.pendingMode != null) els.maction.textContent = "Starting";
  }
  if (app.booting && !TOUCH) els.maction.disabled = true;   // a song is starting: a second press would start a second copy (review JUKEBOX-2)
  els.mcount.textContent = `${app.menuIndex + 1} / ${MENU.length}`;
  if (els.modes.children.length !== MENU.length) {
    els.modes.replaceChildren(...MENU.map((m, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = m.title;
      b.style.setProperty("--c", m.color);
      b.addEventListener("click", () => { selectMenu(i); if (TOUCH && TAP_STARTS.has(m.id)) { b.classList.add("pending"); pressMode(i); } });   // the tap shows at once (green, pulsing) and stays while the mode waits for the stage   // on a phone one tap on JOIN THE BAND, WATCH A DEMO or DUET MODE starts it; Band party and Song Road show their card (QR, songs) and PLAY starts them
      return b;
    }));
  }
  [...els.modes.children].forEach((b, i) => b.setAttribute("aria-current", String(i === app.menuIndex)));
  [...els.modes.children].forEach((b, i) => b.classList.toggle("pending", app.pendingMode === i || (!!app.booting && i === app.menuIndex && TAP_STARTS.has(MENU[i].id))));
}

// A touch screen: no button does nothing. Every mode button, and PLAY, starts its mode on ONE tap; before the page is ready the tap is remembered.
const TAP_STARTS = /[?&]notap=1/.test(location.search) ? new Set() : new Set(["play", "demo", "sing"]);   // ?notap=1: the menu test only selects
function modeReady(item) { return item.id === "sing" ? !!app.duet : item.id === "road" ? !!app.backend : canPlay(); }
function pressMode(i) {
  if (app.running || app.booting) return;
  if (modeReady(MENU[i])) { app.pendingMode = null; MENU[i].run(); } else { app.pendingMode = i; }
  renderMenu();
}
setInterval(() => {
  if (app.pendingMode == null || app.running || app.booting) return;
  const i = app.pendingMode;
  if (modeReady(MENU[i])) { app.pendingMode = null; MENU[i].run(); renderMenu(); }
}, 120);
function selectMenu(i) {
  app.menuIndex = ((i % MENU.length) + MENU.length) % MENU.length;
  renderMenu();
}

// Song Road is on while app.track.active; any other mode turns it off.
function leaveRoad() {
  if (app.track) app.track.active = false;
}

function startSolo() {
  leaveRoad();
  app.demo = false;
  if (app.part === "vocals") return openDuet(); // one way to sing alone: the Duet screen
  app.keyboardIn = true;
  app.roles.set(KEYBOARD_SEAT, "guitar");
  noticeSeat(KEYBOARD_SEAT);
  renderSeats();
  return startSong();
}

// Duet Night (js/duet/screen.js): its own screen over the stage, where two singers stand.
function openDuet() {
  if (!app.duet || app.running) return;
  leaveRoad();
  app.duetOpen = true;
  show("duet");
  if (app.stage) app.stage.setDuet(true);
  app.duet.open();
  idleBand();
}
function closeDuet() {
  app.duetOpen = false;
  if (app.stage) app.stage.setDuet(false);
  show("join");
  renderSeats();
}
function duetCamera(aspect) {
  // looking a little below the singers' feet puts them in the top third, above the words and the lane
  const back = Math.max(1, 1.5 / aspect);
  return { eye: [0, 2.4, 9.6 * back], target: [0, -0.9, -1], up: [0, 1, 0], fov: 0.82, near: 0.1, far: 260 };
}

function startParty() {
  leaveRoad();
  app.demo = false;
  // Band party: the phones are the guitars. A keyboard seat left over from playing solo
  // sits out, so it does not take a highway nobody is playing (K brings it back).
  if ([...app.known].some((seat) => seat !== KEYBOARD_SEAT) && app.known.has(KEYBOARD_SEAT)) {
    app.keyboardIn = false;
    app.known.delete(KEYBOARD_SEAT);
    renderSeats();
  }
  if (!activeSeats().length) return startSolo();
  return startSong();
}

// iPhone Safari starts a page's audio only from inside a tap. Song Road decodes and starts its song after a download,
// too late for that tap, and the ride sat there silent with no notes. So a tap makes its context, and any tap wakes it.
for (const type of ["touchend", "pointerup", "click", "keydown"]) document.addEventListener(type, () => {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || app.paused) return;
  app.roadCtx = app.roadCtx || new AC();
  for (const c of [app.roadCtx, app.running && app.audio && app.audio.context]) {
    if (c && c.state !== "running" && c.state !== "closed") c.resume().catch(() => {});
  }
}, true);

// ---------------------------------------------------------------- Song Road
// A song file chosen or dropped: decoded by the browser, charted and turned into a road
// (js/songfile.js), then ridden. The file never leaves the device.
async function loadRoadFile(file, { title = null, artist = "Your music", loadNo: given = 0 } = {}) {
  if (!file || app.running) return;
  const loadNo = given || rules.beginRoadLoad(app);   // two loads can overlap (song A, then B); only the latest may become the track
  selectMenu(MENU.findIndex((m) => m.id === "road"));
  const name = title || file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim() || "Your song";
  els.roadnote.textContent = `Listening to "${name}"...`;
  els.roadprog.hidden = false;
  els.roadprog.firstElementChild.style.width = "0%";
  els.maction.disabled = true;
  try {
    app.roadCtx = app.roadCtx || new (window.AudioContext || window.webkitAudioContext)();
    const buffer = await app.roadCtx.decodeAudioData(await file.arrayBuffer());
    const { song, road } = await chartFile(buffer, {
      title: name,
      onProgress: (p) => { els.roadprog.firstElementChild.style.width = `${Math.round(p * 100)}%`; },
    });
    if (!rules.roadLoadCurrent(app, loadNo)) return;   // a later load, or a song already running, took over
    song.artist = artist;
    if (app.pendingLyrics) { song.lyrics = app.pendingLyrics; app.pendingLyrics = null; }
    app.track = { song, road, buffer, ctx: app.roadCtx, name, active: false };
    els.roadnote.textContent = `"${name}": ${Math.floor(song.duration / 60)}:${String(Math.floor(song.duration % 60)).padStart(2, "0")}, ${song.bpm} bpm, ${song.guitar.length} notes.`;
    els.roadagain.hidden = false;
    els.roadagain.textContent = `Ride "${name}" again`;
    renderMenu();
    startRoad();
  } catch (e) {
    els.roadnote.textContent = `That song could not be read: ${e.message}`;
    console.error(e);
  } finally {
    if (loadNo === app.roadLoad) els.roadprog.hidden = true;   // an older load must not hide the newer one's progress bar
    renderMenu();
  }
}

function startRoad() {
  if (!app.track || !app.backend || app.running || app.duetOpen) return;
  app.demo = false;
  app.track.active = true;
  app.keyboardIn = true;
  app.roles.set(KEYBOARD_SEAT, app.part === "vocals" ? "vocals" : "guitar");
  noticeSeat(KEYBOARD_SEAT);
  renderSeats();
  return startSong();
}

async function loadLyricsFile(file) {
  try {
    const lines = parseLrc(await file.text());
    if (!lines.length) throw new Error("no timed lines in it (an .lrc file has [mm:ss.xx] stamps)");
    if (app.track) app.track.song.lyrics = lines; else app.pendingLyrics = lines;
    const wordStamped = lines.some((l) => l.words);
    els.roadnote.textContent = `Lyrics: ${lines.length} lines${wordStamped ? ", timed word by word" : ""}${app.track ? ` for "${app.track.name}"` : ", for the next song you ride"}.`;
  } catch (e) {
    els.roadnote.textContent = `Those lyrics could not be read: ${e.message}`;
  }
}

// The altitude strip: the whole song's road as a line, the part ridden bright, a dot
// for where you are. Audiosurf keeps this in a corner; here it sits under the score.
function drawRoadMap(t) {
  const c = els.roadmap, road = app.track.road;
  const w = c.clientWidth * devicePixelRatio, h = c.clientHeight * devicePixelRatio;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; app.track.mapPath = null; }
  const g = c.getContext("2d");
  if (!app.track.mapPath) {
    let lo = Infinity, hi = -Infinity;
    for (const v of road.y) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const pts = [];
    for (let i = 0; i <= 200; i++) {
      const k = Math.min(road.y.length - 1, Math.round((i / 200) * (road.y.length - 1)));
      pts.push([(i / 200) * w, h - 4 - ((road.y[k] - lo) / Math.max(1e-6, hi - lo)) * (h - 8)]);
    }
    app.track.mapPath = pts;
  }
  const pts = app.track.mapPath, k = Math.max(0, Math.min(1, t / road.duration));
  g.clearRect(0, 0, w, h);
  g.lineWidth = 2 * devicePixelRatio;
  g.strokeStyle = "rgba(255,143,36,0.3)";
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  g.strokeStyle = "#ff8f24"; g.shadowColor = "#ff8f24"; g.shadowBlur = 8;
  g.beginPath();
  for (const [x, y] of pts) { if (x > k * w) break; x ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  const i = Math.min(pts.length - 1, Math.round(k * (pts.length - 1)));
  g.fillStyle = "#fff"; g.beginPath(); g.arc(pts[i][0], pts[i][1], 4 * devicePixelRatio, 0, Math.PI * 2); g.fill();
  g.shadowBlur = 0;
}

// ---------------------------------------------------------------- parts
// Guitar, bass, drums or vocals (js/parts.js). The part picks which chart comes down
// the lanes and which character on stage is you; vocals is the singing mode.
function songForPart(song) {
  const p = app.part === "vocals" ? "guitar" : app.part;
  return song.parts && song.parts[p] ? { ...song, guitar: song.parts[p], partKind: p } : song;
}

function setPart(part) {
  if (!PART_LIST.includes(part)) part = "guitar";
  app.part = part;
  try { localStorage.setItem("jukebox.part", part); } catch {}
  for (const b of els.parts.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.part === part));
  if (app.written) setLevel(app.level || "medium");
}

// On drums the circles are pads: their names sit under them.
function placePads() {
  const on = app.part === "drums" && app.running && !app.singOnly && app.lastView;
  els.pads.hidden = !on;
  if (!on) return;
  if (els.pads.children.length !== DRUM_PADS.length) {
    els.pads.replaceChildren(...DRUM_PADS.map((name) => { const s = document.createElement("span"); s.textContent = name; return s; }));
  }
  const v = app.lastView, r = els.stage.getBoundingClientRect();
  const vp = viewProjection(v.cam.eye, v.cam.target, v.cam.up, v.cam.fov, v.w / v.h, v.cam.near, v.cam.far, false);
  [...els.pads.children].forEach((el, lane) => {
    const p = transform(vp, [laneX(lane, app.song.lanes), -0.18, 0.15]);
    const left = (p[0] / p[3] * 0.5 + 0.5) * r.width;
    el.style.left = `${left}px`;
    el.style.top = `${(-p[1] / p[3] * 0.5 + 0.5) * r.height}px`;
  });
}

// ---------------------------------------------------------------- difficulty
// The level picker: the song file is thinned for Easy and Medium (js/difficulty.js).
function setLevel(level) {
  app.level = level;
  try { localStorage.setItem("jukebox.level", level); } catch {}
  app.song = forLevel(songForPart(app.written), level);
  app.gems = buildGems(app.song);
  app.builtin = { song: app.song, gems: app.gems };
  els.songline.textContent = `${app.song.title} - ${app.song.artist} - ${app.song.bpm} bpm, ${app.gems.length} notes`;
  for (const b of els.levels.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.level === level));
}

// ---------------------------------------------------------------- boot
// Songs whose recording is here. An entry with "waiting": true is listed for later (USE_CASES.md, "Adding a recording",
// says how to drop its file in); it is not offered, so no button leads to silence.
function availableSongs(list) { return list.filter((m) => !m.waiting); }

// The chosen recording: its chart (tools/chart_recordings.py) and its sound.
async function loadBundle(id) {
  const entry = app.music.find((m) => m.id === id) || app.music[0];
  const token = (app.loadToken = (app.loadToken || 0) + 1);
  document.getElementById("songfail")?.remove();
  abandonStart();   // a start still waiting (stage, microphone question) must not play the old song
  app.bundle = null;
  renderSeats();
  els.songsel.value = entry.id;
  els.songline.textContent = `Loading ${entry.title}...`;
  try {
  // A song dropped in without a written chart is charted from its own sound, on this device.
  const ctx = app.bundleCtx || (app.bundleCtx = new (window.AudioContext || window.webkitAudioContext)());
  const bytes = await (await fetch(`songs/music/${entry.file}`)).arrayBuffer();
  const buffer = await ctx.decodeAudioData(bytes);
  let chart;
  if (entry.charted === false) {
    chart = (await chartFile(buffer, { title: entry.title })).song;
    chart.artist = entry.author;
  } else chart = await (await fetch(`songs/charts/${entry.id}.json`)).json();
  if (token !== app.loadToken) return; // another song was picked meanwhile
  app.written = { ...parseSong(chart), parts: chart.parts };
  setLevel(app.level || "medium");
  if (app.stage) app.stage.setDrums(drumHits());
  app.bundle = app.goodBundle = { id: entry.id, ctx, buffer };
  try { localStorage.setItem("jukebox.song", entry.id); } catch {}
  renderSeats();
  } catch (e) {
    if (token !== app.loadToken) return;
    if (!app.goodBundle) throw e;
    // the song before this one is still here and still plays
    console.warn(e);
    app.bundle = app.goodBundle;
    els.songsel.value = app.bundle.id;
    renderSeats();
    const kept = app.music.find((m) => m.id === app.bundle.id);
    els.songline.textContent = `${entry.title} could not be loaded, so ${kept.title} is still on.`;
  }
}

function songFailed() {
  // the song pill is hidden below 1400 px, so this says it on its own
  document.getElementById("songfail")?.remove();
  const box = document.createElement("div"), b = document.createElement("button");
  box.id = "songfail";
  box.setAttribute("role", "alert");
  box.style.cssText = "position:fixed;left:50%;bottom:max(8px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:40;display:flex;gap:12px;align-items:center;width:max-content;max-width:94vw;padding:8px 12px;border-radius:12px;background:#2a0f1e;border:1px solid #ff4fd8;color:#fff;font:15px Chakra Petch,sans-serif;pointer-events:auto";
  b.textContent = "Try again";
  b.style.cssText = "min-height:40px;padding:0 14px;border-radius:10px";
  b.onclick = () => location.reload();
  box.append("The song did not download. Check your connection.", b);
  document.body.append(box);
}

async function boot() {
  show("join");
  // the Duet screen first: it needs neither the recordings nor the 3D stage.
  try {
    app.duet = await createDuet(els.duet, { onExit: closeDuet });
    if (new URLSearchParams(location.search).get("mode") === "duet") openDuet();
  } catch (e) {
    console.error("duet:", e);
  }
  // The songs.
  try {
    app.music = availableSongs(await (await fetch("songs/music/credits.json")).json());
    try { const lv = await (await fetch("songs/music/level.json")).json(); app.roadTrim = lv.songRoadPageLevel / lv.pageLevel; } catch { /* 1: the page level */ }
    els.songsel.replaceChildren(...app.music.map((m) => new Option(m.title, m.id)));
    let savedPart = null, saved = null, song = null;
    try {
      savedPart = localStorage.getItem("jukebox.part");
      saved = localStorage.getItem("jukebox.level");
      song = localStorage.getItem("jukebox.song");
    } catch {}
    app.part = PART_LIST.includes(savedPart) ? savedPart : "guitar";
    for (const b of els.parts.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.part === app.part));
    app.level = LEVELS[saved] ? saved : "medium";
    await loadBundle(song || "rock-city-ransom");   // first visit: the lightest song (0.9 MB), so PLAY is ready on a slow line
  } catch (e) {
    console.error("song:", e);
    songFailed();
    return;
  }


  // The renderer.
  try {
    const picked = await pickBackend(els.stage, new URLSearchParams(location.search).get("backend") || "auto");
    app.backend = picked.backend;
    els.rendernote.textContent = `Drawing with ${picked.backend.name}.`; if (picked.why) console.info(picked.why);   // the driver's own words are for the console
    els.pillrender.textContent = picked.backend.name;
    renderSeats();
  } catch (e) {
    els.rendernote.textContent = `Nothing can draw the highway here: ${e.message}`;
    els.play.disabled = true;
    return;
  }

  // The band, loaded alongside the phones; the game does not wait on it.
  app.cpuMs = Math.min(cpuProbe(), cpuProbe());   // how fast this device thinks (about 20 ms on a desktop); a slow one never builds the 3D stage, its build would freeze the song
  app.stageMarks = { boot: Math.round(performance.now()) };   // debug: where the seconds before the 3D stage go
  app.bandReady = loadMusic().then(() => { app.stageMarks.music = Math.round(performance.now()); return loadBand(); }).finally(() => { app.bandDone = true; });

  // The phones.
  try {
    const { PhonePad } = await import(/* webpackIgnore: true */ `${RELAY}/phonepad-host.js`);
    // Each phone's buttons carry their fret's colour name (js/input.js PAD_LABELS).
    // The phone guitar (the relay's guitar.html) where the relay has it; a relay without it gets the plain pad,
    // which plays the same game (the same buttons). The room is kept: if this page is refreshed it takes the same
    // room back, and the phones already in it carry on in their seats.
    const openRoom = async (layout) => {
      const options = { relay: RELAY, layout, seats: SEATS, labels: PAD_LABELS, keep: true };
      let saved = null;
      try { saved = JSON.parse(sessionStorage.getItem("jukebox.room")); } catch { /* no storage: a fresh room */ }
      let pads = null;
      if (saved && saved.code && saved.key) {
        try { pads = await PhonePad.start({ ...options, resume: saved }); } catch (e) { console.info("the last room is gone, opening a new one:", e.message); }
      }
      pads ||= await PhonePad.start(options);
      try { if (pads.key) sessionStorage.setItem("jukebox.room", JSON.stringify({ code: pads.code, key: pads.key })); } catch { /* a refresh will ask for a new scan */ }
      return pads;
    };
    try {
      app.pads = latchPresses(await openRoom("guitar"));
      app.padLayout = "guitar";
    } catch (e) {
      if (!/layout/.test(e.message)) throw e;
      if (navigator.__phonepad) delete navigator.__phonepad;
      app.pads = latchPresses(await openRoom("pad"));
      app.padLayout = "pad";
    }
    app.pads.drawQR(els.qr, 8);
    els.code.textContent = app.pads.code;
    els.joinhost.textContent = 'rj45thompson.github.io/anchor-demo/join';      // our own join page, never the relay's host name
    els.joinhere.href = new URL('../join/#' + app.pads.code, location.href).href;
    window.addEventListener("pagehide", () => app.pads.close());
  } catch (e) {
    // Phones cannot join right now: say so plainly and put the keyboard and touch
    // play first, instead of an empty QR code. The reason stays in the console.
    console.warn("PhonePad relay:", e.message);
    els.joinbox.classList.add("offline");
    els.joinbox.prepend(els.padserr);
    els.padserr.hidden = false;
    els.padserr.textContent = "Phone controllers are offline right now. Play solo on the keyboard or by tapping the circles, or watch a demo.";
  }
  // Seats: a phone is in as soon as it joins; a gamepad on this computer once a button on it is pressed (so one
  // left plugged in does not take a highway nobody plays).
  setInterval(() => {
    const nowMs = performance.now(), here = readPads(() => navigator.getGamepads());
    for (const [seat, snap] of here) {
      app.lastSeen.set(seat, nowMs);
      if (seat < GAMEPAD_SEAT_BASE || app.known.has(seat) || snap.down.size || snap.starDown || snap.pauseDown) noticeSeat(seat);
    }
    // A phone or pad that has been gone for good no longer keeps a highway and a results row (review JUKEBOX-6): after a
    // grace time (the relay holds a seat 30 s) its seat is dropped; its role stays for a return.
    if (!app.running) for (const seat of [...app.known]) {
      if (seat === KEYBOARD_SEAT || here.has(seat)) continue;
      if (nowMs - (app.lastSeen.get(seat) ?? (app.lastSeen.set(seat, nowMs), nowMs)) > 35000) { app.known.delete(seat); app.lastSeen.delete(seat); renderSeats(); }
    }
    if (!els.join.hidden) renderSeats();
    if (app.wizard) app.wizard.refresh();
    // someone joined during a song: they are in from the next one, and the TV says how to bring them in now
    const late = app.running && app.play ? activeSeats().filter((s) => !app.play.seats.has(s.id)).map((s) => s.name) : [];
    els.latejoin.hidden = !late.length;
    if (late.length) els.latejoin.textContent = `${late.join(" and ")} joined. Pause (Start on a phone) and Restart to play together.`;
  }, 300);
  renderSeats();
}

// Keys: the desk player, and K to take a seat.
// Feed the keyboard seat's current keys in at `t`. Called from the key handlers, so a
// press is judged at the moment it happened, and once more each frame as a safety net
// for a key held across frames (which produces no edge and so costs nothing).
// Watch a demo: the keyboard seat plays itself (js/demo.js decides the presses).
function pumpDemo(t) {
  if (!app.running || !(app.demo || app.testAuto)) return;
  if (app.testRates && app.testRates.size && !app.demo) {                // ?test=1 with players: each seat plays itself at its own hit rate
    const keep = DEMO.dropRate;
    for (const [seatId, rate] of app.testRates) {
      const seat = app.play.seats.get(seatId); if (!seat) continue;
      const st = app.testStates.get(seatId) || app.testStates.set(seatId, createDemo()).get(seatId);
      DEMO.dropRate = 1 - rate;
      const mine = app.testGems.get(seatId) || app.testGems.set(seatId, app.gems.map((g) => ({ ...g, id: g.id + seatId * 1000 }))).get(seatId);
      const ready = !!(starReady(seat) && seat.starUntil <= t);
      for (const ev of demoStep(st, mine, t, ready)) handle({ seat: seatId, ...ev }, t);
    }
    DEMO.dropRate = keep;
    return;
  }
  const seat = app.play.seats.get(KEYBOARD_SEAT);
  const ready = !!(seat && starReady(seat) && seat.starUntil <= t);
  for (const ev of demoStep(app.demoState, app.gems, t, ready)) handle({ seat: KEYBOARD_SEAT, ...ev }, t);
}

function startDemo() {
  if (!app.backend || app.running) return;
  leaveRoad();
  app.demo = true;
  app.demoState = createDemo();
  app.keyboardIn = true;
  app.roles.set(KEYBOARD_SEAT, "guitar");
  noticeSeat(KEYBOARD_SEAT);
  renderSeats();
  return startSong();
}

// Touch frets: on a phone or tablet the five circles are the buttons. A touch goes to
// the lane whose circle is nearest on screen, and stays there until it lifts.
app.touches = new Map();
function laneAt(clientX, clientY) {
  const v = app.lastView;
  if (!v || !app.song) return null;
  const r = els.stage.getBoundingClientRect();
  const sx = v.w / r.width, sy = v.h / r.height;
  const vp = viewProjection(v.cam.eye, v.cam.target, v.cam.up, v.cam.fov, v.w / v.h, v.cam.near, v.cam.far, false);
  let best = null, bestD = Infinity;
  for (let lane = 0; lane < app.song.lanes; lane++) {
    const p = transform(vp, [laneX(lane, app.song.lanes), 0.3, 0]);
    const x = (p[0] / p[3] * 0.5 + 0.5) * v.w, y = (-p[1] / p[3] * 0.5 + 0.5) * v.h;
    const d = Math.hypot((clientX - r.left) * sx - x, ((clientY - r.top) * sy - y) * 0.35);
    if (d < bestD) { bestD = d; best = lane; }
  }
  return (clientY - r.top) / r.height > 0.45 ? best : null;   // the lower half only
}
function touchFret(e) {
  if (!app.running || app.paused || e.pointerType === "mouse" || (e.target.closest && e.target.closest("button, a"))) return;
  if (e.type === "pointerdown") {
    const lane = laneAt(e.clientX, e.clientY);
    if (lane === null) return;
    e.preventDefault();
    app.keyboardIn = true;
    app.touches.set(e.pointerId, lane);
  } else if (!app.touches.delete(e.pointerId)) {
    return;
  }
  // judged now, like a key: a quick tap can be down and up again before the next frame
  if (app.audio.now() >= 0) pumpKeyboard(judgeTime(app.audio.now()));
}
for (const type of ["pointerdown", "pointerup", "pointercancel"]) {
  document.addEventListener(type, touchFret, { passive: false });
}

function pumpKeyboard(t) {
  if (app.demo || app.testAuto) return pumpDemo(Math.max(0, t));
  if (!app.running || !app.keyboardIn || app.roles.get(KEYBOARD_SEAT) !== "guitar") return;
  const down = lanesDownFromKeys(app.keys);
  for (const lane of app.touches.values()) down.add(lane);
  handle(update(app.tracker, KEYBOARD_SEAT, down, {
    starDown: STAR_KEYS.some((k) => app.keys.has(k)),
  }), Math.max(0, t));
}

window.addEventListener("keydown", (e) => {
  if (app.duetOpen) return; // the Duet screen has its own controls
  if (e.code === "KeyK" && !els.join.hidden) {
    app.keyboardIn = !app.keyboardIn;
    if (app.keyboardIn) noticeSeat(KEYBOARD_SEAT); else { app.known.delete(KEYBOARD_SEAT); renderSeats(); }
    return;
  }
  if (LANE_KEYS.flat().includes(e.code) || STAR_KEYS.includes(e.code)) {
    if (e.code === "Space") e.preventDefault();
    if (e.repeat) return;                       // auto-repeat is not a new strum
    app.keys.add(e.code);
    if (app.running && !app.paused) pumpKeyboard(judgeTime(app.audio.now()));
  }
  if ((e.code === "Escape" || e.code === "KeyP") && app.running) { e.preventDefault(); if (!e.repeat) togglePause(); }
});
window.addEventListener("keyup", (e) => {
  if (!app.keys.delete(e.code)) return;
  if (app.running && !app.paused) pumpKeyboard(judgeTime(app.audio.now()));
});
window.addEventListener("blur", () => {
  app.keys.clear();
  if (app.running && !app.paused) pumpKeyboard(judgeTime(app.audio.now()));
});

els.play.addEventListener("click", () => {
  app.demo = false;
  if (!activeSeats().length) {
    app.keyboardIn = true;
    app.roles.set(KEYBOARD_SEAT, "guitar");
    noticeSeat(KEYBOARD_SEAT);
  }
  startSong();
});
els.demo.addEventListener("click", () => startDemo());
// On a phone held sideways the help card waits behind this button, so the stage is what you see (style.css).
// Once a song has been played here, the menu's help waits behind its button instead of standing over the band.
function markVeteran(save) {
  document.body.classList.add("veteran");
  if (save) try { localStorage.setItem("jukebox.played", "1"); } catch (e) { console.warn("could not remember that a song was played:", e.message); }
}
try { if (localStorage.getItem("jukebox.played")) markVeteran(false); } catch { /* storage is off: the help just stays open */ }
document.getElementById("helpbtn").addEventListener("click", () => {
  const open = document.body.classList.toggle("helpopen");
  document.getElementById("helpbtn").textContent = open ? "Close" : "How to play";
});
els.tvdelay.addEventListener("change", () => setTvDelay(els.tvdelay.value));
renderTvDelay();
els.roadfile.addEventListener("change", () => { loadRoadFile(els.roadfile.files[0]); els.roadfile.value = ""; });
els.roadagain.addEventListener("click", () => startRoad());
els.roadown.addEventListener("click", () => els.roadfile.click());
els.roadlrc.addEventListener("click", () => els.lrcfile.click());
els.lrcfile.addEventListener("change", () => { if (els.lrcfile.files[0]) loadLyricsFile(els.lrcfile.files[0]); els.lrcfile.value = ""; });
// A song file dropped anywhere on the page goes straight onto the road.
document.addEventListener("dragover", (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) { e.preventDefault(); document.body.classList.add("dropping"); } });
document.addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("dropping"); });
document.addEventListener("drop", (e) => {
  document.body.classList.remove("dropping");
  const files = e.dataTransfer ? [...e.dataTransfer.files] : [];
  const lrc = files.find((f) => /\.lrc$/i.test(f.name));
  const file = files.find((f) => f.type.startsWith("audio/") || /\.(mp3|m4a|aac|wav|ogg|oga|flac|opus|webm)$/i.test(f.name));
  if (!file && !lrc) return;
  e.preventDefault();
  // Lyrics first, so a song and its .lrc dropped together ride with their words.
  (lrc ? loadLyricsFile(lrc) : Promise.resolve()).then(() => { if (file) loadRoadFile(file); });
});
els.mprev.addEventListener("click", () => selectMenu(app.menuIndex - 1));
els.mnext.addEventListener("click", () => selectMenu(app.menuIndex + 1));
els.maction.addEventListener("click", () => { if (TOUCH) pressMode(app.menuIndex); else if (!els.maction.disabled) MENU[app.menuIndex].run(); });
// Arrow keys step through the modes, Enter starts; a swipe over the stage steps too.
window.addEventListener("keydown", (e) => {
  if (els.join.hidden || app.wizard?.isOpen || e.target.closest?.("input, textarea")) return;
  if (e.code === "ArrowLeft") { e.preventDefault(); selectMenu(app.menuIndex - 1); }
  else if (e.code === "ArrowRight") { e.preventDefault(); selectMenu(app.menuIndex + 1); }
  else if (e.code === "Enter" && !e.target.closest?.("button, a")) { e.preventDefault(); els.maction.click(); }
});
let swipe = null;
document.addEventListener("pointerdown", (e) => {
  if (els.join.hidden || e.target.closest("button, a, input, label, summary, aside, nav, header, footer, canvas#qr")) return;
  swipe = { x: e.clientX, y: e.clientY };
});
document.addEventListener("pointerup", (e) => {
  if (!swipe || els.join.hidden) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) selectMenu(app.menuIndex + (dx < 0 ? 1 : -1));
});
els.parts.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-part]");
  if (b && !app.running) setPart(b.dataset.part);
});
els.songsel.addEventListener("change", () => { if (!app.running) loadBundle(els.songsel.value).catch((e) => { console.error("song:", e); songFailed(); }); });
els.levels.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-level]");
  if (b && !app.running) setLevel(b.dataset.level);
});
// Stop sits beside Pause and ends the song for everyone, so it asks first: the button reads "End song?" (or "End for
// both?") for three seconds, and a second press does it. A demo has nothing to lose and stops at once.
let stopAsk = 0;
function disarmStop() { clearTimeout(stopAsk); stopAsk = 0; els.quit.textContent = "Stop"; }
els.quit.addEventListener("click", () => {
  const players = app.play ? app.play.seats.size : 1;
  if (!app.demo && !stopAsk) {
    els.quit.textContent = players < 2 ? "End song?" : players === 2 ? "End for both?" : "End for all?";
    stopAsk = setTimeout(disarmStop, 3000);
    return;
  }
  disarmStop();
  finishSong();
});
// A song that ran to its end puts the results under thumbs still playing it: their first taps are not answers.
els.results.addEventListener("click", (e) => {
  if (performance.now() - (app.resultsAt || -1e9) < 900) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
// Sound on/off: in the Options and in the pause dialog (a phone has no M key).
for (const b of [document.getElementById("soundbtn"), document.getElementById("soundpause")]) b.addEventListener("click", () => setSoundMuted(!soundMuted()));
onSoundMute((off) => { for (const id of ["soundbtn", "soundpause"]) { const b = document.getElementById(id); b.textContent = off ? "Sound: off" : "Sound: on"; b.setAttribute("aria-pressed", off ? "false" : "true"); } });
// A second finger gets no click from the browser, and the first is often holding a fret.
for (const b of [els.pausebtn, els.quit, els.resume, els.restart, els.quit2, document.getElementById("soundpause")]) {
  b.addEventListener("pointerup", (e) => { if (e.pointerType === "touch" && !e.isPrimary) b.click(); });
}
// Past the first fifteen seconds, Restart and Quit ask first, as Stop does.
const leaveAsk = new Map();
function askFirst(b, run) {
  const label = b.textContent;
  b.addEventListener("click", () => {
    if (!leaveAsk.has(b) && !app.demo && !app.live && app.audio && app.audio.now() > 15) {
      b.textContent = "Lose this song?";
      leaveAsk.set(b, setTimeout(() => { leaveAsk.delete(b); b.textContent = label; }, 3000));
      return;
    }
    clearTimeout(leaveAsk.get(b)); leaveAsk.delete(b); b.textContent = label;
    run();
  });
}
els.pausebtn.addEventListener("click", () => setPaused(true));
els.resume.addEventListener("click", () => setPaused(false));
askFirst(els.quit2, () => { setPaused(false, { silent: true }); finishSong(); });
askFirst(els.restart, async () => {
  await setPaused(false, { silent: true });
  abortSong();
  if (app.demo) startDemo(); else startSong();
});
// Leaving the tab pauses the song rather than letting it play on to a string of misses.
document.addEventListener("visibilitychange", () => { if (document.hidden && app.running) setPaused(true); });
els.again.addEventListener("click", () => {
  // the phone seats time out 35 s after they were last seen; with none left the song would return silently, so play alone
  const what = rules.againAction(app, activeSeats().length);
  if (what === "demo") startDemo(); else if (what === "song") startSong(); else startSolo();
});
els.ytopen.addEventListener("click", openYouTube);
els.ytplay.addEventListener("click", playYouTube);
els.back.addEventListener("click", () => { abandonStart(); app.demo = false; show("join"); renderSeats(); });
$("creditclose").addEventListener("click", () => { document.querySelector("details.credits").open = false; });
els.usemic.addEventListener("change", () => { if (els.usemic.checked) openMic(); });

// The live game, for the browser test in tests/game.browser.mjs and for poking at a
// running song from the console. Nothing in the game reads it back.
// ---------------------------------------------------------------- menus by pad
// Any phone (or a gamepad on this computer) drives every menu: the stick or d-pad moves a
// ring between the buttons, A presses, B goes back, Start pauses and resumes. While a song
// plays, A and B are frets, so only Start does anything then. A tag on the ring says
// whose pad moved it last.
const nav = { pads: new Map(), focus: null, owner: "", ring: null, tag: null, padA: new Set() };
function navTargets() {
  const root = app.running && app.paused ? els.pause : app.wizard && app.wizard.isOpen ? els.wizard : document.body;
  return [...root.querySelectorAll("button, select, summary, a[href], input[type=checkbox]")].filter((el) => {
    if (el.disabled || el.closest("[hidden], .stash, #arcGame")) return false;
    const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== "hidden";
  });
}
function navShow() {
  if (!nav.ring) {
    nav.ring = Object.assign(document.createElement("div"), { className: "padring" });
    nav.tag = Object.assign(document.createElement("span"), { className: "padtag" });
    nav.ring.append(nav.tag);
    document.body.append(nav.ring);
  }
  const el = nav.focus, on = !!(el && el.isConnected && (!app.running || app.paused));
  nav.ring.hidden = !on;
  if (!on) return;
  const r = el.getBoundingClientRect();
  Object.assign(nav.ring.style, { left: `${r.left - 5}px`, top: `${r.top - 5}px`, width: `${r.width + 10}px`, height: `${r.height + 10}px` });
  nav.tag.textContent = nav.owner;
}
function navPress(el) {
  if (el.tagName === "SELECT") {
    el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  } else el.click();
}
function navBack() {
  if (app.wizard && app.wizard.isOpen) { [...els.wizard.querySelectorAll("button")].find((b) => /^(Back|Skip)/.test(b.textContent))?.click(); return; }
  const credits = document.querySelector("details.credits[open]");
  if (credits) { credits.open = false; return; }
  if (app.running && app.paused) { setPaused(false); return; }
  if (!els.results.hidden) { els.back.click(); return; }
  if (app.duetOpen) document.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true }));
}
function navPoll() {
  requestAnimationFrame(navPoll);
  const now = performance.now() / 1000;
  let pads;
  try { pads = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch { pads = []; }
  for (const pad of pads) {
    if (!pad || !pad.connected) continue;
    const seat = seatFromPadId(pad.id);
    const who = seat ? `Player ${seat}` : "Pad";
    const latched = pad.latched || 0;
    const down = (i) => { const b = pad.buttons[i]; return !!((b && (b.pressed || b.value > 0.5)) || (latched >> i) & 1); };
    let st = nav.pads.get(pad.index);
    if (!st) nav.pads.set(pad.index, (st = { rep: createRepeater(), a: true, b: true, x: true, y: true, start: true }));
    const a = down(PAD_A), b = down(PAD_B), x = down(PAD_X), y = down(PAD_Y), start = down(PAD_START);
    const menus = !app.running || app.paused;
    if (start && !st.start && app.running) { nav.owner = who; togglePause(); }
    if (menus) {
      if (seat) pad.latched = 0;             // in a song the frame reads these; here they are this loop's
      const step = stepDirection(st.rep, padDirection(pad.axes, pad.buttons), now);
      const order = x && !st.x ? 1 : y && !st.y ? -1 : 0;    // blue / yellow: next / previous (the phone guitar has no stick)
      if (step || order || (a && !st.a) || (b && !st.b)) nav.owner = who;
      const targets = navTargets();
      // the page's own focus (a mouse click, a screen that just changed) is where the ring is
      if (targets.includes(document.activeElement)) nav.focus = document.activeElement;
      // while the setup waits for players, the ones already in are trying their frets: no menu moves at all
      const hold = app.wizard && app.wizard.waiting;
      const settling = app.wizard && app.wizard.settling;
      // the screen changed under the ring: it moves to what the page highlighted, so the next A presses that
      if (!targets.includes(nav.focus)) nav.focus = nav.focus && targets.includes(document.activeElement) ? document.activeElement : null;
      if (step && !hold) {
        if (!nav.focus) nav.focus = [document.activeElement, els.maction, els.resume, els.again].find((el) => targets.includes(el)) || targets[0] || null;
        else {
          const i = nextInDirection(targets.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }),
            (() => { const r = nav.focus.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })(), step);
          if (i >= 0) nav.focus = targets[i];
        }
        nav.focus?.focus({ preventScroll: false });
      }
      if (order && !hold && !(app.wizard && app.wizard.capturing)) {
        const i = stepOrder(nav.focus ? targets.indexOf(nav.focus) : targets.indexOf(document.activeElement), targets.length, order);
        if (i >= 0) { nav.focus = targets[i]; nav.focus.focus({ preventScroll: false }); }
      }
      if (hold) { /* waiting for players */ } else if (app.wizard && app.wizard.capturing) {
        if (a && !st.a) for (const cb of nav.padA) cb();
      } else if (a && !st.a && !settling) {
        // the first press only shows where the ring is; the next one presses it
        if (!nav.focus) { nav.focus = [document.activeElement, els.maction, els.resume, els.again].find((el) => targets.includes(el) && !el.classList.contains("short")) || targets.find((el) => !el.classList.contains("short")) || null; nav.focus?.focus(); }
        else navPress(nav.focus);
      }
      // red is a fret too: in the setup it does not go back (the Back buttons do)
      if (b && !st.b && !hold && !(app.wizard && app.wizard.isOpen)) navBack();
    } else st.rep.dir = null;
    st.a = a; st.b = b; st.x = x; st.y = y; st.start = start;
  }
  navShow();
}
requestAnimationFrame(navPoll);

// ---------------------------------------------------------------- the setup wizard
// The first screen (js/wizard.js). ?wizard=off, or a browser run by a test tool, goes
// straight to the menu; "Set up" in the top bar opens it again.
function seatKind(seat) { return seat === KEYBOARD_SEAT ? "keyboard" : seat >= GAMEPAD_SEAT_BASE ? "gamepad" : "phone"; }
app.wizard = createWizard(els.wizard, {
  seats: () => [...app.known].sort((a, b) => a - b).filter((s) => app.roles.get(s) !== "out").map((id) => ({ id, name: seatName(id), kind: seatKind(id) })),
  joinbox: els.joinbox,
  keyboard(on) {
    app.keyboardIn = on;
    if (on) { app.roles.set(KEYBOARD_SEAT, "guitar"); noticeSeat(KEYBOARD_SEAT); } else { app.known.delete(KEYBOARD_SEAT); renderSeats(); }
  },
  setDelay: (ms) => setTvDelay(ms),
  delayMs: () => Math.round(app.tvDelay * 1000),
  audioContext: () => app.bundle?.ctx || null,
  padA(cb) { nav.padA.add(cb); return () => nav.padA.delete(cb); },
  onClose() { document.querySelector(".stash").append(els.joinbox); renderMenu(); },
  async start(who) {
    // the song may still be loading on a slow connection
    // (no time limit: giving up after 20 s closed the wizard and started nothing; it leaves when the player went elsewhere)
    while (!canPlay()) {
      if (!rules.wizardMayStart(app, document.body.dataset.screen)) return;
      await new Promise((r) => setTimeout(r, 200));
    }
    if (!rules.wizardMayStart(app, document.body.dataset.screen)) return;
    leaveRoad();
    app.demo = false;
    selectMenu(MENU.findIndex((m) => m.id === "party"));
    if (!activeSeats().length) return startSolo();
    return startSong();
  },
});
els.setup.addEventListener("click", () => { if (!app.running) app.wizard.open(); });
if (new URLSearchParams(location.search).get("wizard") !== "off" && !navigator.webdriver && new URLSearchParams(location.search).get("mode") !== "duet") app.wizard.open();

app.pic = createStagePic(document.getElementById("pic"));   // the flat look's stage: pictures of the 3D one behind the highway canvas
app.pic.menu();   // the picture of the stage is up at once, before the songs and the 3D stage load (a phone showed a black screen for 5-6 s)
// While the menu stands (the song decoded), the band's model files are fetched one by one at low priority, so the full stage does not wait for the download on a cold visit.
{
  const files = ["fret_catcher", "band_guitar", "band_drums", "band_bass", "band_keys", "band_singer", "venue_stage", "venue_drumkit", "venue_amp", "player_guitar", "player_drums", "player_bass", "player_keys", "venue_fan1", "venue_fan2", "venue_fan3"];
  const wait = setInterval(async () => {
    if (!app.bundle) return;
    clearInterval(wait);
    for (const f of files) { if (app.running) return; try { await (await fetch(`models/${f}.glb`, { priority: "low" })).arrayBuffer(); } catch { /* the stage loads it itself */ } }
  }, 300);
}
window.jukebox = app;

// ?test=1: a way for a grader (or a test) to see a whole song's end without playing it. NEVER active without ?test=1.
//   ?test=1&hit=0.8   the player plays itself on the keyboard seat and hits that share of the notes (default 0.85); the run is a real run
//                     (results, personal best, "played" flag), unlike Watch a demo
//   ?test=1&end=1     the song jumps to 10 s before its end as soon as it starts (the skipped notes are played at the same hit rate)
//   window.jukebox.test.state()  what can be read after a song: screen, results, personal best, the "played" flag, the arcade's Close bar
//   window.jukebox.test.jumpToEnd(s = 10)   the same jump, by hand.   Juke Box has no locked songs: nothing to unlock besides the "played" flag
//   and the personal best, which state() reports.
if (/[?&]test=1(&|$)/.test(location.search)) {
  const q = new URLSearchParams(location.search), hit = Math.min(1, Math.max(0, Number(q.get("hit") ?? 0.85)));
  setTimeout(() => { const n = Number(q.get("players") || 0); if (n > 0 && app.test) app.test.players(Math.min(4, n)); }, 600);
  DEMO.dropRate = 1 - hit;
  const state = () => {
    let bar = null; try { const b = window.frameElement?.ownerDocument.getElementById("arcBar"); bar = b ? getComputedStyle(b).visibility !== "hidden" : null; } catch { /* another page */ }
    const part = app.song && app.song.partKind && app.song.partKind !== "guitar" ? `.${app.song.partKind}` : "";
    const key = app.song ? `jukebox.best.${app.song.title}.${app.song.level || "hard"}${part}` : null;
    const best = key ? (() => { try { const v = localStorage.getItem(key); return v === null ? [] : [[key, v]]; } catch { return []; } })() : [];
    return { screen: document.body.dataset.screen, running: app.running, paused: app.paused, song: app.song && app.song.title, time: app.audio ? +app.audio.now().toFixed(2) : null,
      duration: app.song ? app.song.duration : null, resultsShown: !els.results.hidden, verdict: els.results.textContent.replace(/\s+/g, " ").trim().slice(0, 200),
      playedFlag: (() => { try { return localStorage.getItem("jukebox.played"); } catch { return null; } })(), veteran: document.body.classList.contains("veteran"), personalBests: best, arcadeCloseVisible: bar, hitRate: hit };
  };
  const jumpToEnd = async (left = 10) => {
    if (!app.running || !app.audio || !app.song) return false;
    const target = Math.max(0, app.song.duration - left), t0 = Math.max(0, app.audio.now());
    if (!(target > t0)) return true;
    app.testAuto = app.testAuto || !app.demo;
    app.demoState = app.demoState || createDemo();
    for (let tt = t0; tt < target; tt += 1 / 30) {                   // the skipped part is played at the same hit rates, so the results are an honest run
      pumpDemo(tt);
      advance(app.play, tt);
    }
    // a fresh audio object from the same buffer (an audio object that has been stopped cannot be started again: its pad oscillators start once)
    const riding = !!(app.track && app.track.active && !app.live), old = app.audio;
    const fresh = riding ? createFileAudio(app.track.ctx, app.track.buffer, app.roadTrim) : createFileAudio(app.bundle.ctx, app.bundle.buffer);
    old.stop(); app.audio = fresh;
    if (fresh.setBpm) fresh.setBpm(app.song.bpm);
    await fresh.start(target);
    if (app.stage) app.stage.setSound(fresh.levels ? () => fresh.levels() : null);
    return true;
  };
  // players(4): seats 1..4 take part, each playing itself at its own hit rate (default 0.95, 0.8, 0.6, 0.4), for a many-player end screen
  const players = (n, rates = [0.95, 0.8, 0.6, 0.4]) => {
    app.testRates = new Map(); app.testStates = new Map(); app.testGems = new Map();
    app.known.delete(KEYBOARD_SEAT);
    for (let i = 1; i <= n; i++) { app.known.add(i); app.roles.set(i, "guitar"); app.testRates.set(i, rates[(i - 1) % rates.length]); }
    app.testAuto = true; renderSeats();
  };
  app.test = { state, jumpToEnd, hit, players };
  // a solo run plays itself, and ?end=1 jumps as soon as the song runs
  const arm = () => {
    if (!app.running) { setTimeout(arm, 250); return; }
    if (app.testRates && app.testRates.size) { app.testStates = new Map(); app.testGems = new Map(); app.testAuto = true; }
    else if (!app.demo && app.roles.get(KEYBOARD_SEAT) === "guitar") { app.testAuto = true; app.demoState = createDemo(); } else app.testAuto = false;
    if (q.get("end") === "1") setTimeout(() => jumpToEnd(10), 1500);
    const wait = () => { if (app.running) setTimeout(wait, 500); else setTimeout(arm, 500); };
    wait();
  };
  arm();
}

// ?clean=1: for filming. Hides the score plates, buttons and hint panels, takes the keyboard seat and starts the autoplay demo by itself.
if (new URLSearchParams(location.search).get("clean") === "1") {
  const css = document.createElement("style");
  css.textContent = "#hudseats, .hudbtns, #titlecard, #callout, #latejoin, #soundgate, #lyric, #countdown, #pads, #judge { display: none !important; }";
  document.head.append(css);
  const go = setInterval(() => {
    if (!app.backend || !app.bundle || els.demo.disabled) return;
    clearInterval(go);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyK", key: "k", bubbles: true }));
    setTimeout(() => els.demo.click(), 400);
  }, 250);
}

boot().catch((e) => { els.songline.textContent = `The page could not start: ${e.message}`; });

// ?short=1: straight into the first song and ends it after 28 s, for finishing tests (emu session)
window.__jb = app;   // for the browser tests
// the browser's sound lock (fileaudio.js says "jb-sound"): the ask for a tap in large type, then small in a corner once the song runs silent; any input unlocks
{
  let gate = null, ctxs = new Set(), on = false;
  const wake = () => { for (const c of ctxs) { try { c.resume(); } catch { /* ok */ } } };
  addEventListener("jb-sound", (e) => {
    const { state, ctx } = e.detail;
    if (!gate) { gate = document.getElementById("soundgate") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "soundgate", className: "soundgate" })); document.body.appendChild(gate); }
    gate.hidden = state === "on"; gate.classList.toggle("corner", state === "silent");
    gate.textContent = state === "silent" ? "TAP OR PRESS A KEY FOR SOUND" : "TAP THE SCREEN OR PRESS A KEY TO TURN ON THE SOUND";
    if (state === "on") { ctxs.delete(ctx); if (!ctxs.size && on) { on = false; for (const ev of ["pointerdown", "keydown", "touchend", "click"]) removeEventListener(ev, wake, true); } }
    else { ctxs.add(ctx); if (!on) { on = true; for (const ev of ["pointerdown", "keydown", "touchend", "click"]) addEventListener(ev, wake, true); } }
  });
}
var SHORT = /[?&]short=1/.test(location.search);
if (SHORT) { const w = setInterval(() => { if (!els.maction.disabled && app.backend && !app.running && !app.starting) { clearInterval(w);
  setTimeout(() => els.maction.click(), 3000); } }, 300); }
