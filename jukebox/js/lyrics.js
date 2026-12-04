// Synced lyrics: every word gets its own moment, so the singer sees each word light up
// as it is due and sings it on its own note. Pure (tests/lyrics.test.mjs).
//
// parseLrc(text)            -> lines from an .lrc file: [{ t, text, words? }]. Reads the
//                              line stamps [mm:ss.xx] (several on one line repeat it), the
//                              word stamps of "enhanced" LRC <mm:ss.xx>, and [offset:ms].
// timeWords(lines, vocals, duration) -> [{ t, end, text, line }]: a word's own time if the
//                              file gave one; otherwise the line's time is shared out
//                              over its words, on the singer's notes where they line up
//                              one to one, by word length where they do not.
// wordNotes(words, vocals)  -> one note per word to sing: the pitch of the singer's note
//                              under it, moved a step or two between words when one long
//                              note covers a whole line, so a line is a tune, not a drone.
// karaokeAt(words, t)       -> what to show at t: the line being sung (each word sung,
//                              being sung with how far through, or still to come) and
//                              the next line.

const STAMP = /\[(\d+):(\d+(?:\.\d+)?)\]/g;
const WORD = /<(\d+):(\d+(?:\.\d+)?)>/g;
const secs = (m, s) => Number(m) * 60 + Number(s);

export function parseLrc(text) {
  let offset = 0;
  const lines = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const off = raw.match(/^\s*\[offset:\s*([+-]?\d+)\s*\]/i);
    if (off) { offset = Number(off[1]) / 1000; continue; }
    const stamps = [...raw.matchAll(STAMP)];
    if (!stamps.length) continue;
    const body = raw.replace(STAMP, "");
    const wordStamps = [...body.matchAll(WORD)];
    const plain = body.replace(WORD, "").replace(/\s+/g, " ").trim();
    let words = null;
    if (wordStamps.length) {
      words = [];
      const parts = body.split(WORD);   // text, m, s, text, m, s, text...
      for (let i = 1; i + 2 < parts.length + 1; i += 3) {
        const t = secs(parts[i], parts[i + 1]);
        const w = (parts[i + 2] || "").trim();
        if (w) words.push({ t, text: w });
      }
    }
    for (const st of stamps) {
      const t = secs(st[1], st[2]);
      lines.push({ t, text: plain, words: words && stamps.length === 1 ? words : null });
    }
  }
  // [offset:ms]: a positive offset makes every line come sooner (the LRC convention).
  return lines.filter((l) => l.text).sort((a, b) => a.t - b.t)
    .map((l) => ({ t: l.t - offset, text: l.text, words: l.words ? l.words.map((w) => ({ t: w.t - offset, text: w.text })) : null }));
}

export function timeWords(lines, vocals = [], duration = Infinity) {
  const out = [];
  lines.forEach((line, li) => {
    const texts = line.text.split(/\s+/).filter(Boolean);
    if (!texts.length) return;
    const next = lines[li + 1];
    const end = Math.min(next ? next.t : line.t + 5, duration, line.t + 8);
    if (line.words && line.words.length) {
      line.words.forEach((w, i) => {
        const wEnd = i + 1 < line.words.length ? line.words[i + 1].t : Math.min(end, w.t + 1.2);
        out.push({ t: w.t, end: Math.max(w.t + 0.08, wEnd), text: w.text, line: li });
      });
      return;
    }
    const notes = vocals.filter((n) => n.t >= line.t - 0.15 && n.t < end);
    if (notes.length === texts.length) {
      texts.forEach((text, i) => out.push({ t: notes[i].t, end: notes[i].end, text, line: li }));
      return;
    }
    // Share the line out by word length (a long word takes longer to sing), over the
    // time the singer is singing it: from the first note under the line to the end of
    // the last, or the whole line if there is none.
    const from = notes.length ? notes[0].t : line.t;
    const to = notes.length ? Math.min(end, notes[notes.length - 1].end) : end - 0.15;
    const weight = texts.map((w) => 1 + w.replace(/[^\p{L}\p{N}]/gu, "").length);
    const total = weight.reduce((a, b) => a + b, 0);
    let t = from;
    texts.forEach((text, i) => {
      const len = ((to - from) * weight[i]) / total;
      out.push({ t, end: t + len * 0.92, text, line: li });
      t += len;
    });
  });
  return out;
}

// A small tune for a line sung on one held note: up and back, ending where it began.
const STEPS = [0, 2, 4, 2, 0, -1, 0, 2, 0];

export function wordNotes(words, vocals) {
  const out = [];
  let lastNote = null, step = 0;
  for (const w of words) {
    const under = vocals.find((n) => n.t <= w.t + 0.05 && n.end > w.t) || vocals.find((n) => n.t >= w.t && n.t < w.end);
    if (!under) continue;
    if (under !== lastNote) { step = 0; lastNote = under; }
    const shared = under.end - under.t > (w.end - w.t) * 1.8;   // one long note under several words
    const midi = shared ? under.midi + STEPS[step % STEPS.length] : under.midi;
    step++;
    out.push({ t: w.t, end: w.end, midi, word: w.text });
  }
  return out;
}

export function karaokeAt(words, t) {
  if (!words.length) return null;
  let line = -1;
  for (const w of words) { if (w.t <= t + 0.6) line = w.line; else break; }
  if (line < 0) {
    if (words[0].t - t > 4) return null;     // the first line shows four seconds ahead
    line = words[0].line;
  }
  const lineWords = words.filter((w) => w.line === line);
  const last = lineWords[lineWords.length - 1];
  if (t > last.end + 1.5) {
    const nextLine = words.find((w) => w.line > line);
    if (!nextLine || nextLine.t - t > 4) return null;
  }
  const nextWords = words.filter((w) => w.line === line + 1);
  return {
    line,
    words: lineWords.map((w) => ({ text: w.text, state: t >= w.end ? "sung" : t >= w.t ? "now" : "ahead",
      progress: Math.max(0, Math.min(1, (t - w.t) / Math.max(0.05, w.end - w.t))) })),
    next: nextWords.map((w) => w.text).join(" "),
  };
}
