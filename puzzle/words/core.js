// Word Wheel core: engine-free crossword + letter-wheel rules. Word list: Princeton WordNet 3.0 (permissive licence).
(function (root) {
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const canMake = (w, letters) => { const c = {}; for (const l of letters) c[l] = (c[l] || 0) + 1; for (const ch of w) { if (!c[ch]) return false; c[ch]--; } return true; };
  // the same test as canMake, without building a table per word: the full list holds about 50,000 words and is checked once per level
  const letterCounts = (letters) => { const c = new Int8Array(26); for (const l of letters) c[l.charCodeAt(0) - 97]++; return c; };
  const fits = (w, cnt, n) => { if (w.length < 3 || w.length > n) return false; const t = cnt.slice(); for (let i = 0; i < w.length; i++) { const k = w.charCodeAt(i) - 97; if (k < 0 || k > 25 || --t[k] < 0) return false; } return true; };
  // every accepted word the letters can lay that is not in the crossword: these score 5 as bonus words
  const commonSets = new WeakMap();
  function bonusWords(list, letters, placed) { let cset = commonSets.get(list); if (!cset) commonSets.set(list, cset = new Set(list.common)); const cnt = letterCounts(letters);
    return list.valid.filter(w => fits(w, cnt, letters.length) && !placed.some(p => p.w === w) && (cset.has(w) || (/[aeiouy]/.test(w) && !/^[^aeiouy]{3}/.test(w)))); }
  function makeLevel(seed, list, size, maxWords) { size = size || 6; maxWords = maxWords || 10; const rnd = rng(Math.imul(seed + 1, 2654435761) >>> 0), common = list.common, valid = new Set(list.valid);
    const srcs = common.filter(w => w.length === size); let tries = 0;
    while (tries++ < 400) { const src = srcs[Math.floor(rnd() * srcs.length)], letters = src.split('');
      const subs = common.filter(w => w.length >= 3 && canMake(w, letters)); if (subs.length < 10) continue;
      const placed = layout(src, subs, rnd, maxWords); if (placed.length < Math.min(6, maxWords)) continue;
      const bonus = bonusWords(list, letters, placed);
      for (let i = letters.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [letters[i], letters[j]] = [letters[j], letters[i]]; }
      const W = Math.max(...placed.map(p => p.x + (p.dir === 'h' ? p.w.length : 1))), H = Math.max(...placed.map(p => p.y + (p.dir === 'v' ? p.w.length : 1)));
      return { letters, words: placed, bonus, w: W, h: H, seed }; }
    throw new Error('no level'); }
  function layout(src, subs, rnd, maxWords) { const pool = [...new Set(subs)].sort((a, b) => b.length - a.length || (rnd() - .5)); const cells = new Map(), out = [], K = (x, y) => x + ',' + y;
    const put = (w, x, y, dir) => { out.push({ w, x, y, dir }); for (let i = 0; i < w.length; i++) cells.set(K(dir === 'h' ? x + i : x, dir === 'h' ? y : y + i), w[i]); };
    const ok = (w, x, y, dir) => { let touch = 0; const dx = dir === 'h' ? 1 : 0, dy = dir === 'h' ? 0 : 1;
      if (cells.has(K(x - dx, y - dy)) || cells.has(K(x + dx * w.length, y + dy * w.length))) return false;
      for (let i = 0; i < w.length; i++) { const cx = x + dx * i, cy = y + dy * i, c = cells.get(K(cx, cy));
        if (c) { if (c !== w[i]) return false; touch++; } else if (cells.has(K(cx + dy, cy + dx)) || cells.has(K(cx - dy, cy - dx))) return false; }
      return touch === 1 || (touch === 0 && false); };
    put(src, 0, 0, 'h');
    for (const w of pool) { if (out.length >= maxWords) break; if (out.some(p => p.w === w) || w === src) continue; let done = false;
      for (const p of [...out]) { if (done) break; for (let i = 0; i < p.w.length && !done; i++) for (let j = 0; j < w.length && !done; j++) if (p.w[i] === w[j]) {
        const dir = p.dir === 'h' ? 'v' : 'h', x = p.dir === 'h' ? p.x + i : p.x - j, y = p.dir === 'h' ? p.y - j : p.y + i; if (x < 0 || y < 0) continue;
        if (ok(w, x, y, dir)) { put(w, x, y, dir); done = true; } } } }
    return out; }
  function newGame(n, seed, list, size, maxWords) { const lv = makeLevel(seed, list, size, maxWords); const g = { lv, n, scores: new Array(n).fill(0), found: {}, bonusFound: {}, revealed: {}, over: false, winner: -1, log: [], valid: new Set(list.valid), tick: 0 };
    return g; }
  function submit(g, pi, word) { word = word.toLowerCase(); if (g.over) return { kind: 'over' }; if (word.length < 3) return { kind: 'short' }; if (!canMake(word, g.lv.letters)) return { kind: 'bad' };
    const slot = g.lv.words.find(p => p.w === word);
    if (slot) { if (g.found[word] !== undefined) return { kind: 'dup', by: g.found[word] }; g.found[word] = pi; const pts = word.length * 10; g.scores[pi] += pts; g.log.push({ pi, word, pts });
      if (g.lv.words.every(p => g.found[p.w] !== undefined)) { g.over = true; const m = Math.max(...g.scores); g.winner = g.scores.filter(s => s === m).length > 1 ? -1 : g.scores.indexOf(m); } return { kind: 'word', pts, slot }; }
    if (g.lv.bonus.includes(word)) { if (g.bonusFound[word] !== undefined) return { kind: 'dup', by: g.bonusFound[word] }; g.bonusFound[word] = pi; g.scores[pi] += 5; return { kind: 'bonus', pts: 5 }; }
    return { kind: 'bad' }; }
  // reveals the next letter that is not on the board yet: letters a crossing word already shows are passed over for free, the last letter of a word is never given, and a hint that would show nothing costs nothing
  function hint(g, pi) { const cells = cellsOf(g);
    for (const slot of g.lv.words) { if (g.found[slot.w] !== undefined) continue;
      for (let k = g.revealed[slot.w] || 0; k < slot.w.length - 1; k++) { const x = slot.dir === 'h' ? slot.x + k : slot.x, y = slot.dir === 'h' ? slot.y : slot.y + k; if (cells[x + ',' + y].shown) continue;
        g.revealed[slot.w] = k + 1; g.scores[pi] = Math.max(0, g.scores[pi] - 5); return { slot, count: k + 1 }; } }
    return null; }
  function cellsOf(g) { const m = {}; for (const p of g.lv.words) for (let i = 0; i < p.w.length; i++) { const x = p.dir === 'h' ? p.x + i : p.x, y = p.dir === 'h' ? p.y : p.y + i, k = x + ',' + y; m[k] = m[k] || { x, y, ch: p.w[i], shown: false }; if (g.found[p.w] !== undefined || i < (g.revealed[p.w] || 0)) m[k].shown = true; } return m; }
  // AI: every `delay` ticks finds a random unfound word (never bonus); level 1..5
  function aiAct(g, pi, level, rnd) { const delay = [0, 1100, 800, 560, 380, 240][Math.max(1, Math.min(5, level))]; if (g.tick % delay) return null; const left = g.lv.words.filter(p => g.found[p.w] === undefined); if (!left.length) return null; const w = left[Math.floor(rnd() * left.length)].w; return submit(g, pi, w); }
  function spec(n) { n = Math.max(1, n | 0); return n <= 2 ? { size: 5, max: 6 } : n <= 5 ? { size: 5, max: 8 } : n <= 9 ? { size: 6, max: 8 } : { size: n % 2 ? 7 : 6, max: 10 }; }
  const api = { bonusWords, spec, makeLevel, newGame, submit, hint, cellsOf, aiAct, canMake, rng };
  if (typeof module !== 'undefined') module.exports = api; else root.WordCore = api;
})(this);
