// The flat look's stage: pictures of the real 3D stage (rendered once on a graphics card by tools/stagepics.py, no band and no highway)
// sit behind the transparent highway canvas. Three moods (calm, mid, hype) are crossfaded with the streak; the whole picture breathes
// with the beat (a little scale and brightness). The highway, notes and light pulses are drawn over it by the flat renderer.
const MOODS = ["calm", "mid", "hype"];
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export function createStagePic(host) {
  const imgs = MOODS.map(() => {
    const img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.className = "stagepic";
    host.append(img);
    return img;
  });
  let kind = null, failed = false, lastAt = 0, inMenu = false;
  const still = () => { lastAt = 0; api.update(0, 0, 0, innerWidth, innerHeight); };
  const api = {
    // The menu stands on this picture while the 3D stage builds (seconds on a first load), instead of a black screen; the 3D fades in over it.
    menu() {
      if (inMenu) return;
      inMenu = true; host.hidden = false; host.style.opacity = "1"; still();
      addEventListener("resize", () => { if (inMenu) still(); });
    },
    fade() {
      if (!inMenu) return;
      inMenu = false; host.style.transition = "opacity .8s"; host.style.opacity = "0";
      setTimeout(() => { host.hidden = true; host.style.transition = ""; host.style.opacity = ""; }, 850);
    },
    get ok() { return !failed; },
    show(on) { host.hidden = !on; },
    // `now` is song time, `hype` 0..1 is the streak, `w`/`h` the canvas size (a tall screen gets the tall pictures)
    update(now, bpm, hype, w, h) {
      const k = innerHeight > innerWidth * 1.1 ? "tall" : "wide";   // the picture follows how the screen is held, not the canvas the highway happens to have
      if (k !== kind) {
        kind = k; failed = false;
        MOODS.forEach((m, i) => { imgs[i].onerror = () => { failed = true; host.hidden = true; }; imgs[i].src = `art/stage-${k}-${m}.webp`; });
      }
      const nowMs = performance.now();
      if (nowMs - lastAt < 33) return;   // the picture breathes at 30 Hz: it is only a backdrop, and a slow device has the frames to spare for the notes
      lastAt = nowMs;
      const beat = bpm > 0 ? 60 / bpm : 0.5;
      const phase = (((now % beat) + beat) % beat) / beat;
      const pulse = Math.exp(-phase * 6);
      imgs[0].style.opacity = "1";
      imgs[1].style.opacity = String(clamp01((hype - 0.2) / 0.35));
      imgs[2].style.opacity = String(clamp01((hype - 0.6) / 0.4));
      host.style.transform = `scale(${(1 + 0.014 * pulse * (0.4 + hype)).toFixed(4)})`;
      host.style.filter = `brightness(${(0.78 + 0.2 * hype + 0.22 * pulse * (0.5 + hype)).toFixed(3)})`;
    },
  };
  return api;
}
