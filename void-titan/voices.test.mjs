// voices-mf: every hero has a voice, and its gender is the one story.json's pronouns give (re-read here, so the two cannot drift apart).
import {readFileSync} from 'node:fs';
import {ROSTER} from './sim.js';
import {VOICE,VOICE_KIND,voiceKey} from './voices.js';
import {BANK} from './sfx.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL voices:',m)}};
const story=JSON.parse(readFileSync(new URL('./story.json',import.meta.url),'utf8'));
const count=(t,re)=>(t.match(re)||[]).length;
for(const r of ROSTER){const v=VOICE[r.n];if(!v){ok(false,r.n+' has no voice');continue}
 const h=story.heroes[r.n],t=[h.backstory,h.teamHook,h.unlockLine||''].join(' ');
 const he=count(t,/\b(he|him|his|himself)\b/gi),she=count(t,/\b(she|her|hers|herself)\b/gi);
 ok(he!==she,r.n+': story.json pronouns do not settle a gender (he '+he+', she '+she+')');
 ok(v.g===(he>she?'m':'f'),r.n+': voice gender '+v.g+' but story.json says '+(he>she?'m':'f'));
 ok(v.p>=.8&&v.p<=1.35,r.n+': pitch '+v.p+' out of range')}
for(const n in VOICE)ok(ROSTER.some(r=>r.n===n),'voice for unknown hero '+n);
// both genders can attack, be hurt and go down; every key that exists is either a file set or plays from one that does
for(const g of ['m','f'])for(const k of ['attack','hurt','down','super','jump','land'])ok(BANK[voiceKey(g,k)],'no sound for '+voiceKey(g,k));
for(const g of ['m','f'])for(const k in VOICE_KIND){const b=BANK[voiceKey(g,k)];if(b&&b.from)ok(BANK[b.from]&&BANK[b.from].n>0,voiceKey(g,k)+' plays from '+b.from+' which has no files')}
if(!fails)console.log('PASS voices: 22 heroes voiced, genders match story.json, both genders attack/hurt/down/super/jump/land');
