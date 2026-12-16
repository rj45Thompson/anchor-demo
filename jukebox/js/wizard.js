// The setup wizard: the game's first screen. Who's playing, then everyone's controller in, then where the picture
// goes (with a tap-along check of how late a TV shows it), then the song. Every button works by mouse, touch, the
// keyboard and a phone or gamepad (app.js drives the menus by pad). The rules it uses live in input.js and
// tvdelay.js; this is the DOM.
import { calibrate } from "./tvdelay.js";

const BEAT = 1.0, BEATS = 10, LEAD = 1.2;   // the tap check: a flash a second, ten of them, after a short wait

export function createWizard(root, api) {
  // api: { seats() -> [{ id, name, kind }], joinbox, keyboard(on), setDelay(ms), delayMs(), audioContext(),
  //        start(who), onClose(), padA(cb) -> unsubscribe }
  const st = { step: "who", who: null, cal: null };
  const h = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };
  const btn = (text, cls, onClick, sub) => {
    const b = h("button", cls || "wbtn");
    b.type = "button";
    b.append(h("b", null, text));
    if (sub) b.append(h("span", null, sub));
    b.addEventListener("click", onClick);
    return b;
  };
  const need = () => ({ me: 1, two: 2, band: 3 })[st.who] || 1;

  function render() {
    const card = h("div", "wcard");
    const steps = ["who", "players", "screen"];
    const dots = h("div", "wdots");
    steps.forEach((s, i) => { const d = h("i"); if (steps.indexOf(st.step === "check" || st.step === "done" ? "screen" : st.step) >= i) d.className = "on"; dots.append(d); });
    card.append(h("p", "wbrand", "JUKE BOX LEGEND"), dots);

    if (st.step === "who") {
      card.append(h("h1", null, "Who's playing?"));
      const row = h("div", "wchoices");
      row.append(
        btn("Just me", "wbtn pick", () => go("players", "me"), "One highway"),
        btn("Two of us", "wbtn pick", () => go("players", "two"), "A highway each, side by side"),
        btn("The whole band", "wbtn pick", () => go("players", "band"), "Three or four, one can sing"));
      card.append(row, btn("Skip to the menu", "wlink", close));
    } else if (st.step === "players") {
      const n = need();
      card.append(h("h1", null, n === 1 ? "What are you playing with?" : "Everyone grab a controller"));
      card.append(h("p", "wsub", "Phones: scan the code, hold the phone sideways. A gamepad on this computer: press any button on it. The keyboard: 1 to 5."));
      const body = h("div", "wplayers");
      const slot = h("div", "wslot");
      slot.append(api.joinbox);
      const list = h("ol", "wseats");
      const seats = api.seats();
      for (let i = 0; i < Math.max(n, seats.length); i++) {
        const s = seats[i];
        const li = h("li", s ? "in" : "");
        li.append(h("b", null, s ? s.name : `Player ${i + 1}`), h("span", null, s ? `joined: ${s.kind}` : "waiting..."));
        list.append(li);
      }
      const kb = seats.some((s) => s.kind === "keyboard");
      body.append(slot, h("div", "wright"));
      body.lastChild.append(list, btn(kb ? "Stop using the keyboard" : "Play on this keyboard", "wlink", () => { api.keyboard(!kb); render(); }));
      card.append(body);
      const nav = h("div", "wnav");
      // Next only once everyone the choice needs is in: a player trying their buttons must not start without the rest.
      // Starting short-handed is a separate, deliberate link the ring never lands on by itself.
      const ready = seats.length >= n;
      nav.append(btn("Back", "wbtn", () => go("who")),
        btn(ready ? "Next" : `Waiting for ${n - seats.length} more`, "wbtn go", () => go("screen"), null));
      nav.lastChild.disabled = !ready;
      card.append(nav);
      if (!ready && seats.length) card.append(btn(`Start with just ${seats.length}`, "wlink short", () => go("screen")));
    } else if (st.step === "screen") {
      card.append(h("h1", null, "Where's the picture?"));
      const row = h("div", "wchoices");
      row.append(
        btn("On this screen", "wbtn pick", () => { api.setDelay(0); finish(); }, "No delay"),
        btn("Cast or mirrored to a TV", "wbtn pick", () => go("check"), "A quick check of how late the TV is"));
      card.append(row);
      if (api.delayMs()) card.append(btn(`Keep the TV delay I set before (${api.delayMs()} ms)`, "wlink", finish));
      card.append(btn("Back", "wlink", () => go("players")));
    } else if (st.step === "check") {
      card.append(h("h1", null, "Watch the TV"));
      card.append(h("p", "wsub", "Press A on your phone (or the space bar) each time the ring flashes. Both of you can."));
      const ring = h("div", "wring");
      card.append(ring, h("p", "wcount"));
      const nav = h("div", "wnav");
      nav.append(btn("Skip the check", "wlink", () => { stopCheck(); finish(); }));
      card.append(nav);
      root.replaceChildren(card);
      startCheck(ring, card.querySelector(".wcount"));
      return;
    } else if (st.step === "done") {
      const c = st.cal;
      card.append(h("h1", null, c ? `Your TV is ${c.ms} ms late` : "That didn't catch enough presses"));
      card.append(h("p", "wsub", c ? `The game now judges every press ${c.ms} ms earlier, so it lands on the note you see. You can change it any time in the top bar.`
        : "No change made. After a song the results will offer a TV delay from how your presses landed."));
      const nav = h("div", "wnav");
      nav.append(btn("Check again", "wbtn", () => go("check")), btn("Let's play", "wbtn go", finish));
      card.append(nav);
    }
    root.replaceChildren(card);
  }

  function go(step, who) {
    st.changedAt = performance.now();
    if (who) st.who = who;
    st.step = step;
    render();
    const first = root.querySelector(".wbtn.go:not(:disabled), .wbtn.pick") || root.querySelector("button");
    if (first) first.focus({ preventScroll: true });
  }

  // The tap check: clicks on this computer's speakers and a flashing ring, a beat a second.
  function startCheck(ring, count) {
    stopCheck();
    const ctx = api.audioContext();
    const t0 = performance.now() / 1000 + LEAD;
    const beats = Array.from({ length: BEATS }, (_, i) => t0 + i * BEAT);
    const taps = [];
    const press = () => { taps.push(performance.now() / 1000); ring.classList.remove("hit"); void ring.offsetWidth; ring.classList.add("hit"); };
    const key = (e) => { if (e.code === "Space" || e.code === "Enter") { e.preventDefault(); if (!e.repeat) press(); } };
    addEventListener("keydown", key, true);
    const unpad = api.padA(press);
    ring.addEventListener("pointerdown", press);
    if (ctx) {
      ctx.resume?.();
      const base = ctx.currentTime - performance.now() / 1000;
      for (const b of beats) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 1320; o.connect(g); g.connect(ctx.destination);
        const at = b + base;
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.35, at + 0.004); g.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
        o.start(at); o.stop(at + 0.1);
      }
    }
    let raf = 0, flashed = -1;
    const tick = () => {
      const now = performance.now() / 1000;
      const i = Math.floor((now - t0) / BEAT);
      if (i >= 0 && i < BEATS && i !== flashed) { flashed = i; ring.classList.remove("flash"); void ring.offsetWidth; ring.classList.add("flash"); }
      count.textContent = now < t0 ? "Get ready..." : i < BEATS ? `${BEATS - i} to go` : "";
      if (now > t0 + BEATS * BEAT + 0.7) {
        stopCheck();
        st.cal = calibrate(taps, beats);
        if (st.cal) api.setDelay(st.cal.ms);
        st.step = "done"; st.lastTaps = taps.length;
        render();
        root.querySelector(".wbtn.go")?.focus({ preventScroll: true });
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    st.check = { stop() { cancelAnimationFrame(raf); removeEventListener("keydown", key, true); unpad(); }, beats, taps };
  }
  function stopCheck() { if (st.check) { st.check.stop(); st.check = null; } }

  function finish() { stopCheck(); close(); api.start(st.who || "me"); }
  function close() { stopCheck(); root.hidden = true; api.onClose(); }

  return {
    open() { root.hidden = false; st.step = "who"; st.who = null; render(); root.querySelector(".wbtn.pick")?.focus({ preventScroll: true }); },
    close,
    get isOpen() { return !root.hidden; },
    get capturing() { return !root.hidden && !!st.check; },
    // on the players step until everyone the choice needs has joined: pads do nothing to the menus then
    // a screen that has just changed takes no press for a moment, so one double tap cannot skip a screen
    get settling() { return !root.hidden && performance.now() - (st.changedAt || 0) < 600; },
    get waiting() { return !root.hidden && st.step === "players" && api.seats().length < need(); },
    get state() { return { step: st.step, who: st.who, cal: st.cal, taps: st.check ? st.check.taps.length : st.lastTaps, beats: st.check ? st.check.beats : null }; },
    // Called a few times a second: redraws the players step only when who has joined changed.
    refresh() {
      if (root.hidden || st.step !== "players") return;
      const sig = JSON.stringify(api.seats());
      if (sig === st.sig) return;
      st.sig = sig;
      const all = [...root.querySelectorAll("button")], f = all.indexOf(document.activeElement);
      const label = f >= 0 ? all[f].textContent : null;
      const wasReady = !!root.querySelector(".wbtn.go:not(:disabled)");
      render();
      const again = [...root.querySelectorAll("button")], next = root.querySelector(".wbtn.go:not(:disabled)");
      // Next just came alive (a player joined): that is where the ring goes; otherwise it stays where it was
      (next && !wasReady ? next : again.find((b) => b.textContent === label) || again[f] || next)?.focus({ preventScroll: true });
    },
  };
}
