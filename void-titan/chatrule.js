/* chatrule.js - lobby chat rules (RJ 12-13 "make the chat box in the lobby so users can talk"): what a line may say and how fast a
   player may send. The server enforces it; the page only draws what the server passes on. No imports: node tests it. */
export const CHAT_MAX = 140, CHAT_BURST = 4, CHAT_WINDOW = 8;   // at most 4 lines in any 8 seconds
const BAD = /\b(fuck\w*|shit\w*|bitch\w*|cunt\w*|nigg\w*|fag\w*|retard\w*|whore\w*|slut\w*)/gi;
export function cleanChat(text) {
  const t = String(text == null ? '' : text).replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
  return t.replace(BAD, w => w[0] + '*'.repeat(w.length - 1));
}
// times = this player's recent send times (kept here); returns true and records it, or false when they are too fast
export function mayChat(times, now) {
  while (times.length && now - times[0] >= CHAT_WINDOW) times.shift();
  if (times.length >= CHAT_BURST) return false;
  times.push(now); return true;
}
