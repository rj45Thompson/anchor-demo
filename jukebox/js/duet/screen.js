// Duet: one or two singers on public-domain songs. A note lane, each singer's voice drawn against the note they are
// meant to sing, a team score and a results card. Serves: P1 to P7 and C1 to C9 (USE_CASES.md, UC-D).
// A song plays over its recording when its chart names one. Until then it is sung unaccompanied, with a count-in.
import { detectPitch, foldSemitones, hzToMidi, noteName } from "../pitch.js";
import { createFileAudio } from "../fileaudio.js";
import { lineAt, loadChart, noteAt } from "./chart.js";
import { Team, isOnPitch, lineWord, linePart, micFor, singers } from "./coop.js";

export const SONGS = ["amazing-grace", "oh-susanna", "saints", "auld-lang-syne"];
// The singer's detector. A phone held at arm's length is quiet, so the floor is low.
export const PITCH = { pitchMinHz: 80, pitchMaxHz: 1000, yinThreshold: 0.15, minRms: 0.003, window: 1024 };
const TOLERANCE = 0.75; // semitones
const SMOOTHING = 5;
const COLOR = { 1: "#ff4fa3", 2: "#3fc8ff", both: "#ffd23f" };
const GOOD = "#6dffa8";
const AHEAD = 4; // seconds of notes shown ahead of the now line
const BEHIND = 1.4; // seconds of trail behind it
const DEAF_AFTER = 3000; // ms without a voice before the page says it cannot hear one

const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
// How loud a mic is on its meter, 0 to 100: -60 dB is empty, -10 dB is full.
const meterWidth = (rms) => `${Math.max(0, Math.min(100, (20 * Math.log10(rms + 1e-9) + 60) * 2))}%`;
// Where "now" is across the lane; the room to its left holds the voice's trail and its name tag.
const nowAt = (w) => Math.max(104, w * 0.24);
// The sung pitch in the octave nearest the target, so it sits on the lane.
const foldNear = (midi, target) => midi + 12 * Math.round((target - midi) / 12);

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

const MARKUP = `
<div class="d-head"><button type="button" class="ghost" data-id="back">&#9664; Band</button><h1>Duet <b>Night</b></h1>
  <p>Songs everybody knows. Take turns or sing together, and score as a team.</p></div>
<section class="d-setup" aria-label="Song and players">
  <label>Song <select data-id="song"></select></label>
  <label>Mode <select data-id="mode">
    <option value="duet" selected>Duet: take turns</option><option value="together">Together: both sing every line</option><option value="solo">Solo</option>
  </select></label>
  <label class="p1">Player 1 <input data-id="name1" value="Player 1" maxlength="16" autocomplete="off"></label>
  <label class="p2">Player 2 <input data-id="name2" value="Player 2" maxlength="16" autocomplete="off"></label>
  <button type="button" class="ghost" data-id="find">Find mics</button>
  <p class="micprivacy" style="margin:0;font-size:12px;opacity:.8">Your microphone is heard only on this device. Nothing is recorded or sent.</p>
  <label>Player 1's mic <select data-id="mic1"><option value="">Default mic</option></select></label>
  <label class="p2">Player 2's mic <select data-id="mic2"><option value="">Share Player 1's mic</option></select></label>
  <label class="check"><input type="checkbox" data-id="phones"> Headphones on</label>
</section>
<section class="d-actions">
  <button type="button" class="primary" data-id="start">Start singing</button>
  <button type="button" data-id="stop" disabled>Stop</button>
  <button type="button" data-id="restart">Restart</button>
  <button type="button" data-id="demo">Watch a demo</button>
  <button type="button" data-id="tap" hidden>Tap: line starts now</button>
</section>
<section class="d-hud" aria-label="Team">
  <p><span>Score</span><strong data-id="score">0</strong></p>
  <p><span>Combo</span><strong data-id="combo">0</strong><em data-id="mult">x1</em></p>
  <div class="d-hype"><span>Hype</span><i><b data-id="hype"></b></i></div>
</section>
<section class="d-stage">
  <canvas data-id="lane" aria-label="Note lane: notes scroll toward the line on the left; your voice draws a trail"></canvas>
  <p class="d-banner" data-id="banner" aria-live="polite"></p>
  <p class="d-pill"><span data-id="mic-state">MIC STARTS WITH THE SONG</span><span class="d-bar" aria-hidden="true"><i data-id="mic-fill"></i></span></p>
  <p class="d-warn" data-id="mic-warn" role="alert" hidden></p>
</section>
<section class="d-lyrics" aria-live="polite"><p class="d-now" data-id="lyric-now">Press Start</p><p class="d-next" data-id="lyric-next"></p></section>
<p class="d-status" data-id="status" role="status"></p>
<section class="d-results" data-id="results" hidden aria-live="polite">
  <h2 data-id="res-title">Song complete</h2>
  <p class="d-stars" data-id="res-stars"></p>
  <div class="d-grid"><p><span>Score</span><strong data-id="res-score"></strong></p><p><span>Notes hit</span><strong data-id="res-hits"></strong></p>
    <p><span>Best combo</span><strong data-id="res-combo"></strong></p><p><span>On pitch</span><strong data-id="res-share"></strong></p></div>
  <ul data-id="res-players"></ul>
  <p data-id="res-note"></p>
  <div class="d-row"><button type="button" class="primary" data-id="again">Sing it again</button><button type="button" data-id="swap">Swap parts</button></div>
</section>
<p class="d-credit" data-id="credit"></p>
<textarea class="d-sync" data-id="sync" hidden readonly aria-label="Timing anchors"></textarea>`;

// Builds the screen inside `root`. `onExit` is called by the back button; `onPlaying(bool)` lets the stage behind
// follow the song.
export async function createDuet(root, { onExit, onPlaying = () => {} }) {
  root.innerHTML = MARKUP;
  const els = Object.fromEntries([...root.querySelectorAll("[data-id]")].map((el) => [el.dataset.id, el]));
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const tapping = new URLSearchParams(location.search).has("tap");
  const app = {
    charts: [], song: null, parts: [], range: { min: 55, max: 79 }, mode: "duet", swap: false, team: null,
    playing: false, finished: false, demo: false, open: false, clockBase: 0, clockStart: 0,
    ctx: null, recording: null, buffers: new Map(), clicked: new Set(),
    mics: [], micKey: null, micError: null, opening: false, lastSound: 0, lastPitch: 0,
    trails: [[], []], sung: { 1: null, 2: null }, voice: { shown: false }, nextClose: 0, wordShown: new Set(),
    popups: [], sparks: [], lineIndex: -2, lastFrame: 0, raf: 0, taps: [],
  };
  const name = (p) => (p === 1 ? els.name1.value : els.name2.value).trim() || `Player ${p}`;
  const beat = () => 60 / app.song.bpm;
  const setStatus = (msg) => { els.status.textContent = msg; };
  const songTime = () => {
    if (app.playing && app.recording) return app.recording.now();
    return app.playing ? app.clockBase + (performance.now() - app.clockStart) / 1000 : app.clockBase;
  };
  const songEnd = () => app.song.notes[app.song.notes.length - 1].end + 2;

  // ---------- song, mode, parts ----------
  function applyParts() {
    app.mode = els.mode.value;
    app.parts = app.song.lines.map((line, i) => linePart(line, i, app.mode, app.swap));
    root.querySelectorAll(".p2").forEach((el) => { el.hidden = app.mode === "solo"; });
    els.swap.hidden = app.mode !== "duet";
    app.lineIndex = -2;
  }

  function choose(index) {
    app.song = app.charts[index];
    const midis = app.song.notes.map((n) => n.midi);
    // six semitones of room above and below the tune: a voice is drawn in the octave nearest its note, so it fits
    app.range = { min: Math.min(...midis) - 6, max: Math.max(...midis) + 6 };
    els.credit.textContent = app.song.credit;
    applyParts();
    restart();
    setStatus(app.song.recording ? "" : "No recording added for this song yet: sing it unaccompanied, after the count-in.");
  }

  // ---------- microphones ----------
  async function findMics() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("This browser has no microphone API.");
      return;
    }
    try {
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      const all = await navigator.mediaDevices.enumerateDevices();
      probe.getTracks().forEach((track) => track.stop());
      const found = all.filter((d) => d.kind === "audioinput" && d.deviceId !== "default" && d.deviceId !== "communications");
      for (const [sel, first] of [[els.mic1, "Default mic"], [els.mic2, "Share Player 1's mic"]]) {
        const keep = sel.value;
        sel.replaceChildren(new Option(first, ""));
        found.forEach((d, i) => sel.add(new Option(d.label || `Microphone ${i + 1}`, d.deviceId)));
        sel.value = [...sel.options].some((o) => o.value === keep) ? keep : "";
      }
      setStatus(found.length < 2 ? `Found ${found.length} microphone. Both players share it.` : `Found ${found.length} microphones: pick one each for separate scores.`);
    } catch (err) {
      setStatus(`Microphone not available (${err.name}).`);
    }
  }

  async function openOne(deviceId) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        // Echo cancelling keeps the music out of the mic, but phones then play it like a phone call; headphones need neither.
        echoCancellation: !els.phones.checked,
        noiseSuppression: false,
        autoGainControl: true,
      },
    });
    const analyser = app.ctx.createAnalyser();
    analyser.fftSize = app.ctx.sampleRate > 50000 ? 4096 : 2048;
    app.ctx.createMediaStreamSource(stream).connect(analyser);
    // some phone browsers only run a graph that ends at the speaker, so it ends there, silently
    const mute = app.ctx.createGain();
    mute.gain.value = 0;
    analyser.connect(mute).connect(app.ctx.destination);
    return { stream, analyser, buffer: new Float32Array(analyser.fftSize), recent: [] };
  }

  function closeMics() {
    app.mics.forEach((m) => m.stream.getTracks().forEach((t) => t.stop()));
    app.mics = [];
    app.micKey = null;
  }

  async function openMics() {
    const want = [els.mic1.value, app.mode !== "solo" && els.mic2.value && els.mic2.value !== els.mic1.value ? els.mic2.value : null];
    const key = [...want, els.phones.checked].join("|");
    if (app.micKey === key && app.mics.length && app.mics.every((m) => m.stream.getAudioTracks()[0]?.readyState === "live")) {
      return;
    }
    closeMics();
    app.micKey = key;
    app.micError = null;
    if (!navigator.mediaDevices?.getUserMedia) {
      app.micError = "no microphone API";
      return;
    }
    if (navigator.audioSession) {
      navigator.audioSession.type = "play-and-record"; // iOS Safari
    }
    try {
      app.mics.push(await openOne(want[0]));
    } catch (err) {
      app.micError = err.name;
      return;
    }
    if (want[1]) {
      try {
        app.mics.push(await openOne(want[1]));
      } catch (err) {
        setStatus(`Player 2's mic did not open (${err.name}), so Player 2 shares Player 1's mic.`);
      }
    }
  }

  // Each mic's pitch, smoothed, in MIDI, or null when silent.
  function readMics() {
    let loudest = 0;
    const out = app.mics.map((mic) => {
      mic.analyser.getFloatTimeDomainData(mic.buffer);
      let energy = 0;
      for (const v of mic.buffer) energy += v * v;
      const rms = Math.sqrt(energy / mic.buffer.length);
      loudest = Math.max(loudest, rms);
      if (rms >= PITCH.minRms) app.lastSound = performance.now();
      const hz = detectPitch(mic.buffer, app.ctx.sampleRate, PITCH);
      if (hz === null) {
        mic.recent = [];
        return null;
      }
      app.lastPitch = performance.now();
      mic.recent.push(hzToMidi(hz));
      if (mic.recent.length > SMOOTHING) mic.recent.shift();
      return median(mic.recent);
    });
    els["mic-fill"].style.width = meterWidth(loudest);
    return out;
  }

  // What the singer needs to be told about the mic, over the lane, in plain words.
  function micTrouble() {
    if (app.demo) return "";
    if (app.opening) return "Allow the microphone when your browser asks, so your voice shows here.";
    if (app.micError === "NotAllowedError" || app.micError === "SecurityError") {
      return "Microphone blocked. Tap the icon beside the web address, allow the microphone, then press Stop and Resume.";
    }
    if (app.micError === "NotFoundError") return "No microphone found, so your voice cannot be shown.";
    if (app.micError) return `The microphone did not open (${app.micError}). Close other apps using it, then press Stop and Resume.`;
    if (!app.playing || !app.mics.length) return "";
    if (app.ctx.state !== "running") return "Tap the screen to switch the sound and mic on.";
    if (app.mics.some((m) => m.stream.getAudioTracks()[0]?.muted)) return "The phone has muted the microphone.";
    const now = performance.now();
    if (now - app.lastSound > DEAF_AFTER) return "Can't hear you. Sing louder or bring the phone closer.";
    if (now - app.lastPitch > DEAF_AFTER) return "I hear sound but no clear note. Try a steady “ah”, away from other noise.";
    return "";
  }

  function showMic() {
    const warn = micTrouble();
    if (els["mic-warn"].textContent !== warn) els["mic-warn"].textContent = warn;
    els["mic-warn"].hidden = !warn;
    const heard = app.sung[1] ?? app.sung[2];
    const state = app.demo ? "DEMO VOICES" : app.micError ? "MIC OFF"
      : app.mics.length ? (heard === null ? "MIC ON" : `MIC ON · ${noteName(heard)}`)
      : app.opening ? "MIC…" : "MIC STARTS WITH THE SONG";
    if (els["mic-state"].textContent !== state) els["mic-state"].textContent = state;
    if (!app.mics.length) els["mic-fill"].style.width = "0";
  }

  // The demo draws both voices itself, through the same judge. Player 2 sings two semitones sharp on every fifth note.
  function demoVoice(player, t) {
    const i = app.song.notes.findIndex((n) => t >= n.start && t < n.end - 0.04);
    const note = app.song.notes[i];
    if (!note || !singers(app.parts[note.phrase]).includes(player)) return null;
    const off = player === 2 && i % 5 === 3 ? 2.2 : 0;
    return note.midi + off + 0.25 * Math.sin(t * 11 + player) - (player === 2 ? 12 : 0);
  }

  // ---------- sound: the recording when there is one, a count-in when there is not ----------
  function click(at, high) {
    const o = app.ctx.createOscillator();
    const g = app.ctx.createGain();
    o.frequency.value = high ? 1760 : 1320;
    g.gain.setValueAtTime(0.2, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
    o.connect(g).connect(app.ctx.destination);
    o.start(at);
    o.stop(at + 0.1);
  }

  // One bar of clicks before the first note, only when no recording leads the singer in.
  function countIn(t) {
    if (!app.ctx || app.recording) return;   // what is playing, not what the chart names: a recording that failed to load leaves the singer the clicks
    const first = app.song.notes[0].start;
    for (let k = app.song.beats; k >= 1; k--) {
      const at = first - k * beat();
      if (!app.clicked.has(k) && t >= at - 0.1 && t < at + 0.1) {
        app.clicked.add(k);
        click(app.ctx.currentTime + Math.max(0, at - t), k === app.song.beats);
      }
    }
  }

  async function loadRecording() {
    const file = app.song.recording?.file;
    if (!file) return null;
    if (!app.buffers.has(file)) {
      const bytes = await (await fetch(file)).arrayBuffer();
      app.buffers.set(file, await app.ctx.decodeAudioData(bytes));
    }
    return createFileAudio(app.ctx, app.buffers.get(file));
  }

  // ---------- run control ----------
  async function begin(demo) {
    if (app.finished || demo !== app.demo) restart();
    app.demo = demo;
    const run = app.run = (app.run || 0) + 1;       // restart() or a new song bumps this: a start that is still waiting then stands down (review JUKEBOX-3)
    els.results.hidden = true;
    if (AudioContextClass && !app.ctx) app.ctx = new AudioContextClass();
    els.start.disabled = els.demo.disabled = true;
    root.classList.add("playing");
    let recording = null;
    if (app.ctx) {
      await Promise.race([app.ctx.resume(), new Promise((r) => setTimeout(r, 400))]);   // a browser with no tap yet never answers: the sound gate (fileaudio.js) asks for it
      if (!demo) {
        app.opening = true;
        showMic();
        await openMics();
        app.opening = false;
        await Promise.race([app.ctx.resume(), new Promise((r) => setTimeout(r, 400))]); // opening a mic can interrupt the audio on phones
      }
      try {
        recording = await loadRecording();
      } catch (err) {
        setStatus(`The recording did not load (${err.message}), so this is unaccompanied.`);
      }
    }
    if (!app.open) { closeMics(); return; } // left while the mic was being asked for
    if (run !== app.run) return;            // Restart or another song while this was starting: the newer start owns the sound now
    app.lastSound = app.lastPitch = performance.now();
    if (!app.team) {
      app.team = new Team(app.song.notes, (phrase) => app.parts[phrase], demo ? 2 : Math.max(1, app.mics.length));
      app.clockBase = 0;
    }
    app.recording = recording;
    if (recording) await recording.start(app.clockBase);
    if (run !== app.run) { recording?.stop(); return; }
    app.clockStart = performance.now();
    app.playing = true;
    app.taps = app.clockBase === 0 ? [] : app.taps;
    onPlaying(true);
    setButtons();
  }

  function halt() {
    app.clockBase = songTime();
    app.playing = false;
    app.recording?.stop();
    app.recording = null;
    onPlaying(false);
  }

  function stop() {
    if (!app.playing) return;
    halt();
    setButtons();
  }

  function restart() {
    app.run = (app.run || 0) + 1;
    if (app.playing) halt();
    app.finished = false;
    app.clockBase = 0;
    app.team = null;
    app.nextClose = 0;
    app.clicked.clear();
    app.wordShown.clear();
    app.popups = [];
    app.sparks = [];
    app.trails = [[], []];
    app.voice = { shown: false };
    app.sung = { 1: null, 2: null };
    app.lineIndex = -2;
    els.results.hidden = true;
    setButtons();
    updateHud();
  }

  function setButtons() {
    els.start.disabled = app.playing;
    els.stop.disabled = !app.playing;
    els.demo.disabled = app.playing;
    els.tap.hidden = !tapping || !app.playing;
    els.start.textContent = !app.playing && app.clockBase > 0 && !app.finished ? "Resume" : "Start singing";
    // while a song is on, a short screen (a phone held sideways) shows only the song
    root.classList.toggle("playing", app.playing || (app.clockBase !== 0 && !app.finished));
  }

  // ---------- judging ----------
  function judge(t, dt) {
    const i = app.song.notes.findIndex((n) => t >= n.start && t < n.end);
    if (i < 0) return;
    const note = app.song.notes[i];
    for (const p of singers(app.parts[note.phrase])) {
      app.team.addFrame(i, p, dt, isOnPitch(note.midi, app.sung[p], TOLERANCE));
    }
  }

  function closeDue(t) {
    const notes = app.song.notes;
    while (app.nextClose < notes.length && notes[app.nextClose].end <= t) {
      for (const e of app.team.closeNote(app.nextClose, t)) effect(e, notes[app.nextClose]);
      app.nextClose += 1;
    }
    app.song.lines.forEach((line, i) => {
      const mine = notes.filter((n) => n.phrase === i);
      if (app.wordShown.has(i) || t < mine[mine.length - 1].end + 0.4) return;
      app.wordShown.add(i);
      const share = app.team.lineShare(i);
      const word = lineWord(share);
      if (word) popup(`${word}! ${Math.round(share * 100)}%`, COLOR[app.parts[i]], 0.5, 0.42, 1.6, 30);
    });
  }

  function effect(e, note) {
    const color = e.player ? COLOR[e.player] : COLOR.both;
    if (e.kind === "hit") {
      burst(note, color, 14);
    } else if (e.kind === "sync") {
      popup("SYNC! +50", COLOR.both, 0.5, 0.25, 1.2, 26);
      burst(note, COLOR.both, 26);
    } else if (e.kind === "harmony") {
      popup("HARMONY TIME! x2", COLOR.both, 0.5, 0.3, 2.2, 34);
    } else if (e.kind === "break" && e.combo >= 5) {
      popup(`Combo ${e.combo} ended`, "#a59cc8", 0.5, 0.6, 1.2, 18);
    }
  }

  function finish() {
    halt();
    app.finished = true;
    setButtons();
    closeMics();
    const r = app.team.results();
    els["res-title"].textContent = `${app.song.title}: ${["", "Keep practising", "Not bad", "Good team", "Great team", "Superstars"][r.stars] || "Song complete"}`;
    els["res-stars"].textContent = "★".repeat(r.stars) + "☆".repeat(5 - r.stars);
    els["res-score"].textContent = r.score.toLocaleString();
    els["res-hits"].textContent = `${r.notesHit} of ${r.notesJudged}`;
    els["res-combo"].textContent = String(r.bestCombo);
    els["res-share"].textContent = r.teamShare === null ? "-" : `${Math.round(r.teamShare * 100)}%`;
    els["res-players"].replaceChildren(...[1, 2].filter((p) => r.players[p].notes > 0).map((p) => {
      const s = r.players[p];
      return Object.assign(document.createElement("li"), { textContent: `${name(p)}: ${Math.round(s.share * 100)}% on pitch, ${s.hits} of ${s.notes} notes` });
    }));
    els["res-note"].textContent = app.demo ? "This was the demo: it sang both parts, and Player 2 missed every fifth note on purpose."
      : app.micError ? `No microphone (${app.micError}), so nothing could be judged as sung.` : "";
    els.results.hidden = false;
    els.results.scrollIntoView({ behavior: "smooth", block: "center" });
    if (tapping) showSync();
  }

  // ---------- fitting a chart to a recording, by ear (?tap) ----------
  function tapLine() {
    const t = songTime();
    const next = app.song.lines.findIndex((_, i) => i === app.taps.length);
    if (next < 0) return;
    app.taps.push([app.song.notes.find((n) => n.phrase === next).beat, Math.round(t * 100) / 100]);
    showSync();
  }
  function showSync() {
    els.sync.hidden = false;
    els.sync.value = `"sync": ${JSON.stringify(app.taps)}`;
  }

  // ---------- drawing ----------
  function popup(text, color, x, y, life, size) {
    app.popups.push({ text, color, x, y, born: performance.now(), life, size });
  }
  function laneY(midi) {
    const top = 40;
    const bottom = els.lane.clientHeight - 18;
    return bottom - ((midi - app.range.min) / (app.range.max - app.range.min)) * (bottom - top);
  }
  const inLane = (midi) => Math.max(app.range.min, Math.min(app.range.max, midi));
  function burst(note, color, count) {
    const x = nowAt(els.lane.clientWidth);
    const y = laneY(note.midi);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 160;
      app.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, born: performance.now(), color });
    }
  }

  // The voices the lane shows: with one mic there is one voice, in the colour of whoever's turn it is.
  function voicesNow(t) {
    const note = noteAt(app.song.notes, t);
    const next = note || app.song.notes.find((n) => n.start > t);
    const part = next ? app.parts[next.phrase] : "both";
    if (!app.demo && app.mics.length === 1) return [{ midi: app.sung[1], color: COLOR[part], tag: "YOU", note, next }];
    if (!app.demo && !app.mics.length) return [];
    return [1, 2].filter((p) => app.mode !== "solo" || p === 1)
      .map((p) => ({ midi: app.sung[p], color: COLOR[p], tag: name(p), note: note && singers(part).includes(p) ? note : null, next }));
  }

  // Each voice: its trail behind the now line, and on the line a large dot at the pitch being sung, with its name,
  // the note, and which way to move. Green means on the target.
  function drawVoices(g, t, nowX, xAt) {
    const voices = app.playing ? voicesNow(t) : [];
    app.voice = { shown: false };
    g.save();
    g.lineCap = "round";
    g.lineWidth = 6;
    for (const trail of app.trails) {
      for (let i = 1; i < trail.length; i++) {
        const [a, b] = [trail[i - 1], trail[i]];
        if (a.m === null || b.m === null || Math.abs(a.m - b.m) > 3) continue;
        g.globalAlpha = Math.max(0.2, 1 - (t - b.t) / BEHIND);
        g.strokeStyle = b.on ? GOOD : b.color;
        g.beginPath();
        g.moveTo(xAt(a.t), laneY(a.m));
        g.lineTo(xAt(b.t), laneY(b.m));
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    voices.forEach((v, i) => {
      const target = v.note || v.next;
      if (v.midi === null || !target) return;
      const y = laneY(inLane(foldNear(v.midi, target.midi)));
      const off = v.note ? foldSemitones(v.note.midi - v.midi) : 0;
      const on = v.note !== null && Math.abs(off) <= TOLERANCE;
      const way = !v.note ? "" : on ? " ✓" : off > 0 ? " ▲ up" : " ▼ down";
      if (v.note && !on) { // the way to the target
        g.strokeStyle = "#f4f0ff";
        g.lineWidth = 2;
        g.setLineDash([3, 4]);
        g.beginPath();
        g.moveTo(nowX, y);
        g.lineTo(nowX, laneY(v.note.midi));
        g.stroke();
        g.setLineDash([]);
      }
      g.shadowColor = on ? GOOD : v.color;
      g.shadowBlur = 22;
      g.fillStyle = on ? GOOD : "#ffffff";
      g.strokeStyle = v.color;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(nowX, y, 11, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      // the tag sits left of the dot; a second voice's tag sits right of it
      const text = `${v.tag} ${noteName(v.midi)}${way}`;
      g.font = "bold 15px Chakra Petch,sans-serif";
      const width = Math.min(g.measureText(text).width + 14, nowX - 22);
      const x = i ? nowX + 18 : nowX - 18 - width;
      g.fillStyle = "#06040fee";
      roundRect(g, x, y - 12, width, 24, 12);
      g.fill();
      g.strokeStyle = on ? GOOD : v.color;
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = on ? GOOD : "#f4f0ff";
      g.textAlign = "left";
      g.fillText(text, x + 7, y + 5, width - 14);
      if (!app.voice.shown) app.voice = { shown: true, x: nowX, y, midi: v.midi, note: noteName(v.midi), on };
    });
    // nothing heard while a note is due: an empty ring waits on it
    const due = voices.find((v) => v.note);
    if (due && voices.every((v) => v.midi === null)) {
      g.strokeStyle = due.color;
      g.lineWidth = 3;
      g.setLineDash([4, 4]);
      g.beginPath();
      g.arc(nowX, laneY(due.note.midi), 12, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
  }

  function addTrail(t) {
    voicesNow(t).forEach((v, i) => {
      const target = v.note || v.next;
      const m = v.midi === null || !target ? null : inLane(foldNear(v.midi, target.midi));
      const on = m !== null && v.note !== null && isOnPitch(v.note.midi, v.midi, TOLERANCE);
      app.trails[i].push({ t, m, color: v.color, on });
      while (app.trails[i].length && t - app.trails[i][0].t > BEHIND) app.trails[i].shift();
    });
  }

  function draw(t) {
    const c = els.lane;
    const g = c.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h); // the stage shows through
    const nowX = nowAt(w);
    const xAt = (time) => nowX + (time - t) * ((w - nowX) / AHEAD);
    const harmony = app.playing && app.team?.inHarmony(t);
    g.fillStyle = harmony ? "rgba(43,33,8,.82)" : "rgba(10,7,26,.78)";
    g.fillRect(0, 0, w, h);

    g.font = "11px Chakra Petch,sans-serif";
    for (let m = Math.ceil(app.range.min); m <= app.range.max; m++) {
      const y = laneY(m);
      g.strokeStyle = m % 12 === 0 ? "#4a3d7d" : "#241c44";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
      if (m % 12 === 0) {
        g.fillStyle = "#8d82b8";
        g.fillText(noteName(m), 4, y - 3);
      }
    }
    const live = noteAt(app.song.notes, t);
    g.textAlign = "left";
    app.song.notes.forEach((n, i) => {
      const x0 = xAt(n.start);
      const x1 = xAt(n.end);
      if (x1 < 0 || x0 > w) return;
      const color = COLOR[app.parts[n.phrase]];
      const y = laneY(n.midi);
      const out = app.team?.outcome[i];
      const hit = out && Object.values(out).some(Boolean);
      const missed = out && !hit;
      g.save();
      if (hit || n === live) {
        g.shadowColor = color;
        g.shadowBlur = hit ? 18 : 10;
      }
      roundRect(g, x0 + 1, y - 7, Math.max(4, x1 - x0 - 2), 14, 7);
      g.globalAlpha = missed ? 0.25 : hit ? 1 : n === live ? 0.9 : 0.55;
      g.fillStyle = missed ? "#5a5375" : color;
      g.fill();
      g.globalAlpha = missed ? 0.4 : 1;
      g.strokeStyle = color;
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();
      if (n.syl && x1 - x0 > 10) {
        g.fillStyle = missed ? "#7d7499" : "#f4f0ff";
        g.font = "bold 13px Chakra Petch,sans-serif";
        g.fillText(n.syl, x0 + 3, y - 11);
      }
    });
    g.strokeStyle = harmony ? COLOR.both : "#f4f0ffcc";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(nowX, 32);
    g.lineTo(nowX, h);
    g.stroke();
    drawVoices(g, t, nowX, xAt);
    const now = performance.now();
    app.sparks = app.sparks.filter((s) => now - s.born < 700);
    for (const s of app.sparks) {
      const age = (now - s.born) / 1000;
      g.globalAlpha = 1 - age / 0.7;
      g.fillStyle = s.color;
      g.fillRect(s.x + s.vx * age - 2, s.y + s.vy * age + 180 * age * age - 2, 4, 4);
    }
    g.globalAlpha = 1;
    g.textAlign = "center";
    app.popups = app.popups.filter((p) => now - p.born < p.life * 1000);
    for (const p of app.popups) {
      const age = (now - p.born) / 1000;
      g.globalAlpha = Math.min(1, 3 * (1 - age / p.life));
      g.fillStyle = p.color;
      g.shadowColor = p.color;
      g.shadowBlur = 16;
      g.font = `800 ${p.size}px Chakra Petch,sans-serif`;
      g.fillText(p.text, p.x * w, p.y * h - age * 24);
    }
    g.shadowBlur = 0;
    g.globalAlpha = 1;
    // the last bar before the first note counts down
    const toFirst = (app.song.notes[0].start - t) / beat();
    if (app.playing && toFirst > 0 && toFirst <= app.song.beats) {
      g.fillStyle = "#f4f0ff";
      g.font = `800 ${Math.min(110, h * 0.4)}px Chakra Petch,sans-serif`;
      g.fillText(String(Math.ceil(toFirst)), w * 0.62, h * 0.36);
    }
    g.textAlign = "left";
  }

  // ---------- the words ----------
  function showLyrics(t) {
    const idx = lineAt(app.song.lines, t);
    const started = app.playing || app.clockBase !== 0;
    const now = els["lyric-now"];
    if (idx !== app.lineIndex || (idx < 0 && now.textContent !== (started ? "Get ready" : "Press Start"))) {
      app.lineIndex = idx;
      now.replaceChildren();
      if (idx >= 0) {
        let span = null;
        for (const n of app.song.notes.filter((note) => note.phrase === idx)) {
          if (n.syl === "") {
            span.dataset.end = n.end; // the syllable before is held on this note
            continue;
          }
          span = document.createElement("span");
          span.className = "syl";
          span.dataset.start = n.start;
          span.dataset.end = n.end;
          span.textContent = n.syl.endsWith("-") ? n.syl.slice(0, -1) : `${n.syl} `;
          now.appendChild(span);
        }
      } else {
        now.textContent = started ? "Get ready" : "Press Start";
      }
      const next = app.song.lines[idx + 1];
      const part = next && app.parts[idx + 1];
      els["lyric-next"].textContent = next ? `${part === "both" ? "Both" : name(part)}: ${next.text}` : "";
      els["lyric-next"].style.color = next ? COLOR[part] : "";
    }
    if (idx >= 0) {
      for (const span of now.querySelectorAll(".syl")) {
        const [start, end] = [Number(span.dataset.start), Number(span.dataset.end)];
        span.className = `syl${t >= end ? " done" : t >= start ? " singing" : ""}`;
        span.style.color = t >= start ? COLOR[app.parts[idx]] : "";
      }
    }
  }

  function showBanner(t) {
    let text = "";
    const next = app.song.notes.find((n) => n.end > t);
    if (next && app.mode !== "solo") {
      const part = app.parts[next.phrase];
      const lead = app.song.notes.find((n) => n.phrase === next.phrase).start - t;
      if (lead > 0 && lead < 4 * beat()) text = part === "both" ? "Both together, get ready!" : `${name(part)}, get ready!`;
      else if (lead <= 0) text = part === "both" ? "Both!" : name(part);
      els.banner.style.color = COLOR[part];
    }
    if (els.banner.textContent !== text) els.banner.textContent = text;
  }

  function updateHud() {
    const team = app.team;
    els.score.textContent = (team ? team.score : 0).toLocaleString();
    els.combo.textContent = String(team ? team.combo : 0);
    els.mult.textContent = `x${team ? team.multiplier() : 1}`;
    els.hype.style.width = `${app.playing && team?.inHarmony(songTime()) ? 100 : team ? team.hype : 0}%`;
  }

  function frame(now) {
    if (!app.open) return;
    app.raf = requestAnimationFrame(frame);
    const dt = app.lastFrame ? Math.min(0.1, (now - app.lastFrame) / 1000) : 0;
    app.lastFrame = now;
    if (!app.song) return;
    const t = songTime();
    const heard = app.mics.length ? readMics() : [];
    for (const p of [1, 2]) {
      app.sung[p] = app.demo && app.playing ? demoVoice(p, t) : heard.length ? heard[micFor(p, heard.length)] : null;
    }
    if (app.playing) {
      countIn(t);
      addTrail(t);
      judge(t, dt);
      closeDue(t);
      if (t >= songEnd()) finish();
    }
    // before the first Start, the lane shows the song's first notes coming up
    const idle = !app.playing && app.clockBase === 0 && !app.finished;
    draw(idle ? app.song.notes[0].start - AHEAD * 0.6 : t);
    showLyrics(t);
    showBanner(t);
    showMic();
    updateHud();
  }

  // ---------- wiring ----------
  // short screens in play mode start at the top, where the whole song fits; others bring the lane up
  const toStage = () => setTimeout(() => (matchMedia("(max-height: 540px) and (min-width: 560px)").matches
    ? root.scrollTo(0, 0) : els.lane.scrollIntoView({ block: "start", behavior: "smooth" })), 250);
  els.start.addEventListener("click", () => { begin(false); toStage(); });
  els.demo.addEventListener("click", () => { begin(true); toStage(); });
  els.stop.addEventListener("click", stop);
  els.restart.addEventListener("click", restart);
  els.again.addEventListener("click", () => { restart(); begin(app.demo); });
  els.swap.addEventListener("click", () => { app.swap = !app.swap; applyParts(); restart(); begin(app.demo); });
  els.find.addEventListener("click", findMics);
  els.mode.addEventListener("change", () => { app.swap = false; applyParts(); restart(); });
  els.song.addEventListener("change", () => choose(Number(els.song.value)));
  els.tap.addEventListener("click", tapLine);
  for (const id of ["name1", "name2"]) els[id].addEventListener("input", () => { app.lineIndex = -2; });
  // a phone may hold the audio until a tap
  root.addEventListener("pointerdown", () => { if (app.playing && app.ctx && app.ctx.state !== "running") app.ctx.resume(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && app.open) stop(); });

  const api = {
    open() {
      app.open = true;
      root.hidden = false;
      app.lastFrame = 0;
      app.raf = requestAnimationFrame(frame);
    },
    close() {
      app.open = false;
      cancelAnimationFrame(app.raf);
      restart();
      closeMics();
      root.hidden = true;
    },
    // read-only, for tests/duet_check.py
    state: () => ({
      open: app.open, title: app.song?.title, mode: app.mode, playing: app.playing, finished: app.finished, demo: app.demo,
      t: app.song ? songTime() : 0, mics: app.mics.length, micError: app.micError, voice: app.voice,
      score: app.team ? app.team.score : 0, results: app.team ? app.team.results() : null, songs: app.charts.map((c) => c.title),
    }),
  };
  els.back.addEventListener("click", () => { api.close(); onExit(); });

  for (const id of SONGS) {
    const json = await (await fetch(`songs/duet/${id}.json`)).json();
    // ?tap plays a dropped-in recording that has no sync points yet, so they can be tapped out.
    if (tapping && json.recording?.file && !json.recording.sync?.length) json.recording.sync = [[0, 0]];
    const chart = loadChart(json);
    app.charts.push(chart);
    els.song.add(new Option(chart.recording ? chart.title : `${chart.title} (no recording yet)`, String(app.charts.length - 1)));
  }
  choose(0);
  return api;
}
