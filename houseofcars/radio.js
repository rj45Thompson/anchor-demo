// radio.js - the car radio (UC-27): stations that play recorded music already in the repo (jukebox/songs/music/, each track CC0 or
// CC BY 4.0; title, author and licence go across the banner as the track starts, and data/sfx/CREDITS.json keeps them). The sound goes
// through the page's own master (audio.js), so the sound switch silences the radio with the engine. The talk station speaks with the
// browser's own voice (speechSynthesis) and says so when the device has none (UC-27.3a).
import { bestVoice } from './voices.js';                               // UC-27.3b never a novelty voice (an iPhone lists them first)
const DIR = new URL('../jukebox/songs/music/', import.meta.url);
const track = (file, title, author, licence) => ({ file, title, author, licence });
export const STATIONS = [
  { id: 'hocfm', name: 'HOC FM 104.7', tag: 'Rock for the night shift', style: 'music', tracks: [
    track('01_-_rock_city_ransom.mp3', 'Rock City Ransom', 'Ragnar Random', 'CC0'), track('rock4_0.mp3', 'Electric Rock', 'Pro Sensory', 'CC0'), track('black-rock.mp3', 'Black Rock', 'Marcelo Fernandez', 'CC BY 4.0')] },
  { id: 'redline', name: 'Redline 99', tag: 'Metal at the limiter', style: 'music', tracks: [
    track('megasong.mp3', 'Megasong', 'Emma_MA', 'CC0'), track('03_-_hammer_of_the_berserker.mp3', 'Hammer of the Berserker', 'Ragnar Random', 'CC0'), track('steel_commander_0.mp3', 'Steel Commander', 'vitalezzz', 'CC0')] },
  { id: 'garage', name: 'Garage 88', tag: 'Fuzz to browse cars to', style: 'music', tracks: [
    track('classic-fuzz-rock.mp3', 'Classic Fuzz Rock', 'Bogart VGM', 'CC BY 4.0'), track('04_-_artificial_devil.mp3', 'Artificial Devil', 'Ragnar Random', 'CC0'), track('02_-_poison_the_sultan_with_saltpeter.mp3', 'Poison the Sultan with Saltpeter', 'Ragnar Random', 'CC0')] },
  { id: 'talk', name: 'Torque Talk 1310', tag: 'All talk, no test drive', style: 'talk' },
];
// the talk station's lines: the page's own parody of dealership radio (no real person, business or advert)
export const TALK = [
  'You are listening to Torque Talk, thirteen ten. Today’s topic: is the extended warranty a lifestyle?',
  'Our caller says his trade-in has character. Sir, character is not a resale value.',
  'A reminder from the newsroom: the doc fee is not a doctor. Nobody knows what it is.',
  'Traffic on the Whitemud: a Valmont Sovereign is doing the speed limit and everyone is filming it.',
  'This hour is brought to you by undercoating. Undercoating: because your car has an under.',
  'Up next: shift on the light, or shift by feel? Our panel says whatever beats R.J. Thompson.',
  'Breaking: a sales manager has gone to talk to his manager. He has been gone for three days.',
  'Weather: clear skies, with a ninety percent chance of a four-year finance plan.',
];

export class Radio {
  constructor(audio, onChange) {
    this.audio = audio; this.onChange = onChange || (() => {});
    this.index = -1;                                        // -1: off
    this.talkTimer = 0; this.el = null; this.at = {};
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden && this.station && this.station.style === 'talk' && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); });
  }
  get station() { return this.index < 0 ? null : STATIONS[this.index]; }
  next() { this.tune(this.index + 1 >= STATIONS.length ? -1 : this.index + 1); }
  back() { this.tune(this.index - 1 < -1 ? STATIONS.length - 1 : this.index - 1); }
  /** tune to station i (-1: off) */
  tune(i) {
    this.stopPlaying();
    this.index = i;
    this.audio.start();
    const A = this.audio;
    if (!A.ctx || !A.nodes) { this.onChange(this.station, 'no sound'); return; }   // UC-27.1a
    if (i < 0) { this.onChange(null, ''); return; }
    const st = STATIONS[i];
    if (st.style === 'talk') { this.onChange(st, this.talk()); return; }
    if (!this.el) {                                         // one element for every station, made inside the first press (iOS)
      this.el = new Audio();
      const g = A.ctx.createGain(); g.gain.value = 0.28;
      A.ctx.createMediaElementSource(this.el).connect(g).connect(A.nodes.master);
      this.el.addEventListener('ended', () => { const s = this.station; if (s && s.tracks) { this.at[s.id] = (this.at[s.id] || 0) + 1; this.onChange(s, this.playTrack(s)); } });
    }
    this.onChange(st, this.playTrack(st));
  }
  /** start the station's current track; returns its credit line */
  playTrack(st) {
    const t = st.tracks[(this.at[st.id] || 0) % st.tracks.length];
    this.el.src = new URL(t.file, DIR).href;
    this.el.play().catch((e) => { if (e.name !== 'AbortError') this.onChange(st, 'This station could not start: ' + e.name); });
    return t.title + ' \u00b7 ' + t.author + ' (' + t.licence + ')';
  }
  stopPlaying() {
    if (this.el) this.el.pause();
    clearTimeout(this.talkTimer); this.talkTimer = 0;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }
  /** the talk station: the next line, spoken, every few seconds; or why it cannot speak */
  talk() {
    if (typeof speechSynthesis === 'undefined' || !speechSynthesis.getVoices) return 'This device has no speech voice for the talk station.';
    let n = 0;
    const say = () => {
      if (this.station && this.station.style === 'talk' && !this.audio.muted && !document.hidden) {
        const u = new SpeechSynthesisUtterance(TALK[n % TALK.length]); n++;
        const v = bestVoice(speechSynthesis.getVoices());
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-CA';   // none yet (Chrome fills the list late): the device's default English
        u.rate = 1.05; u.pitch = 0.9; u.volume = 0.9;
        u.onend = u.onerror = () => { clearTimeout(this.talkTimer);
          if (!this.station || this.station.style !== 'talk') return; this.talkTimer = setTimeout(say, 1800); };
        speechSynthesis.speak(u);
      } else this.talkTimer = setTimeout(say, 1500);
    };
    this.talkTimer = setTimeout(say, 600);
    return '';
  }
}
