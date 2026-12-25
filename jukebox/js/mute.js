// One Sound on/off for the whole page, the same setting as the other games (localStorage au.muted, the old per-game "muted" too:
// audio/sound.js). Every audio context's output goes through a gain that is 0 while muted, so the song clock keeps running
// (a suspended context would stop the game) and a phone, which has no M key, can switch the sound off.
const outs = new Set();
// Output level of the whole page: -6.6 dB, so the song sits at the arcade house loudness (median about -28 dB, peaks under -3 dB).
const LEVEL = 0.47;
const isMuted = () => { try { return localStorage.getItem("au.muted") === "1" || localStorage.getItem("muted") === "1"; } catch { return false; } };
const apply = () => { const g = isMuted() ? 0 : LEVEL; for (const o of outs) o.gain.value = g; for (const f of listeners) f(!!g === false); };
const listeners = new Set();
const AU = globalThis.__auMute;   // 12-25: when audio/mute.js is on the page it owns the gain and the setting: this module only forwards to it (two layers would disagree)
const proto = globalThis.BaseAudioContext && BaseAudioContext.prototype;
const desc = proto && Object.getOwnPropertyDescriptor(proto, "destination");
if (desc && desc.get) {
  Object.defineProperty(proto, "destination", { configurable: true, get() {
    if (!this.__jbOut) {
      const out = this.createGain(); out.connect(desc.get.call(this)); out.gain.value = AU ? LEVEL : (isMuted() ? 0 : LEVEL);   // with audio/mute.js this node carries only the level; its own 0/1 node after ours does the muting
      this.__jbOut = out; outs.add(out);
    }
    return this.__jbOut;
  } });
}
export const soundMuted = AU ? () => AU.muted() : isMuted;
export function setSoundMuted(m) {
  if (AU) { AU.set(m); return; }
  try { localStorage.setItem("au.muted", m ? "1" : "0"); if (!m) localStorage.setItem("muted", "0"); } catch {}
  apply();
}
export function onSoundMute(f) { if (AU) { AU.on(f); return; } listeners.add(f); f(isMuted()); }
if (!AU) addEventListener("storage", apply);
