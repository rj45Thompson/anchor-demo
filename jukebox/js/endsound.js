// The sounds of the end screen: a bell for each star as it lands, then a crowd cheer, all recorded files that are already in the arcade
// (audio/town/shop_bell, audio/arcade/sfx/win, audio/party/cheer, audio/juice/cheer_small). Nothing is made by code.
const URLS = {
  bell: ["../../audio/town/shop_bell-1.mp3", "../../audio/town/shop_bell-2.mp3"],
  win: ["../../audio/arcade/sfx/win-1.mp3", "../../audio/arcade/sfx/win-2.mp3"],
  cheer: ["../../audio/party/cheer-1.mp3", "../../audio/party/cheer-2.mp3", "../../audio/party/cheer-3.mp3"],
  small: ["../../audio/juice/cheer_small-1.mp3", "../../audio/juice/cheer_small-2.mp3", "../../audio/juice/cheer_small-3.mp3"],
};
const raw = new Map();     // url -> Promise<ArrayBuffer>, fetched while the song plays
export function prefetchEndSounds() {
  for (const list of Object.values(URLS)) for (const u of list) if (!raw.has(u)) raw.set(u, fetch(new URL(u, import.meta.url)).then((r) => r.arrayBuffer()).catch(() => null));
}
const decoded = new WeakMap();   // ctx -> Map(url -> Promise<AudioBuffer|null>)
const buffer = (ctx, url) => {
  let m = decoded.get(ctx); if (!m) decoded.set(ctx, (m = new Map()));
  if (!m.has(url)) { prefetchEndSounds(); m.set(url, raw.get(url).then((b) => (b ? ctx.decodeAudioData(b.slice(0)) : null)).catch(() => null)); }
  return m.get(url);
};
const pick = (list, n) => list[n % list.length];
// How the end plays: a bell per star, 0.45 s apart starting at `first` seconds from now, the same note a hair higher each time; after the last
// one the crowd (big at 3 stars and up, the small cheer under that); a new best gets the win jingle with the last bell.
// Returns the time in seconds the whole thing takes.
export function playEnd(ctx, { stars, isBest, first = 0.6, step = 0.45, seed = 0 }) {
  if (!ctx || ctx.state === "closed") return 0;
  const at = (url, when, gain, rate = 1) => buffer(ctx, url).then((buf) => {
    if (!buf) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain; src.connect(g); g.connect(ctx.destination);
    src.start(Math.max(ctx.currentTime, when));
  });
  const t0 = ctx.currentTime;
  for (let i = 0; i < stars; i++) at(pick(URLS.bell, seed), t0 + first + i * step, 0.7, 1 + i * 0.02);
  const after = first + Math.max(stars, 1) * step;
  if (isBest) at(pick(URLS.win, seed), t0 + first + Math.max(stars - 1, 0) * step, 0.7);
  at(stars >= 3 ? pick(URLS.cheer, seed) : pick(URLS.small, seed), t0 + after, stars >= 3 ? 0.8 : 0.6);
  return after;
}
