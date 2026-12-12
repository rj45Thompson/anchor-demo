// Checks the story bible (story.json) against the game's own data: every hero and boss has a full entry, captions fit.
import {readFileSync} from 'node:fs';
import {ROSTER,BOSSES} from './sim.js';
const story=JSON.parse(readFileSync(new URL('./story.json',import.meta.url),'utf8'));

const CAPTION=90,TAGLINE_WORDS=8,TIPS=20;
const words=s=>s.trim().split(/\s+/).length;
const sentences=s=>(s.match(/[^.!?]+[.!?]+(\s|$)/g)||[]).length;
const str=v=>typeof v==='string'&&v.trim().length>0;

// story-pronouns: a hero's own lines use one set of pronouns, the set most of them use (voices.test reads the same majority for the
// voice gender); a sentence that names another hero or a boss may be talking about them, so it is not judged
const HE=/\b(he|him|his|himself)\b/i,SHE=/\b(she|her|hers|herself)\b/i;
export function pronounSlips(name,h){
 const lines=[h.backstory,h.teamHook,h.unlockLine].filter(str),all=lines.join(' ');
 const cnt=re=>(all.match(new RegExp(re.source,'gi'))||[]).length,wrong=cnt(HE)>cnt(SHE)?SHE:HE;
 const others=[...ROSTER.map(r=>r.n).filter(n=>n!==name),...BOSSES.map(b=>b.n)];
 return lines.flatMap(l=>l.match(/[^.!?]+[.!?]*/g)||[]).filter(s=>wrong.test(s)&&!others.some(o=>s.includes(o)))
  .map(s=>'pronoun '+s.match(wrong)[0]+' against the rest of its lines: "'+s.trim()+'"')}

// returns a list of problems; empty = the story is complete
export function validate(st){
 const bad=[],need=(c,m)=>{if(!c)bad.push(m)};
 need(str(st.title),'title');
 need(str(st.premise)&&sentences(st.premise)>=4&&sentences(st.premise)<=6,'premise must be 4-6 sentences');
 for(const r of ROSTER){const h=st.heroes&&st.heroes[r.n],t='hero '+r.n;
  if(!h){bad.push(t+': missing');continue}
  need(str(h.tagline)&&words(h.tagline)<=TAGLINE_WORDS,t+': tagline missing or over '+TAGLINE_WORDS+' words');
  need(str(h.backstory)&&sentences(h.backstory)>=2&&sentences(h.backstory)<=3,t+': backstory must be 2-3 sentences');
  need(str(h.teamHook)&&sentences(h.teamHook)===1,t+': teamHook must be exactly 1 sentence');
  if(r.lock)need(str(h.unlockLine),t+': locked hero needs an unlockLine');
  else need(h.unlockLine===undefined,t+': only locked heroes have an unlockLine');
  bad.push(...pronounSlips(r.n,h).map(s=>t+': '+s))}
 for(const n of Object.keys(st.heroes||{}))need(ROSTER.some(r=>r.n===n),'hero '+n+': not in ROSTER');
 for(const b of BOSSES){const e=st.bosses&&st.bosses[b.id],t='boss '+b.id;
  if(!e){bad.push(t+': missing');continue}
  need(str(e.title),t+': title');
  need(str(e.backstory)&&sentences(e.backstory)>=2&&sentences(e.backstory)<=3,t+': backstory must be 2-3 sentences');
  need(Array.isArray(e.intro)&&e.intro.length===3&&e.intro.every(str),t+': intro must be 3 non-empty lines');
  for(const k of['phaseLine','defeatLine','winLine'])need(str(e[k]),t+': '+k);
  for(const l of [...(e.intro||[]),e.phaseLine,e.defeatLine,e.winLine])if(str(l))need(l.length<=CAPTION,t+': caption over '+CAPTION+' chars ('+l.length+'): '+l)}
 for(const id of Object.keys(st.bosses||{}))need(BOSSES.some(b=>b.id===id),'boss '+id+': not in BOSSES');
 need(Array.isArray(st.titleIntro)&&st.titleIntro.length===5&&st.titleIntro.every(l=>str(l)&&l.length<=CAPTION),'titleIntro must be 5 caption lines of at most '+CAPTION+' chars');
 need(Array.isArray(st.loadingTips)&&st.loadingTips.length===TIPS&&st.loadingTips.every(str),'loadingTips must be '+TIPS+' non-empty strings');
 const u=st.ui||{};
 for(const k of['titleSubtitle','quickPlay','createRoom','join','solo','couch','victory','defeat','newRun','chooseNextBoss'])need(str(u[k]),'ui.'+k);
 for(const k of['off','normal','extra'])need(u.blood&&str(u.blood[k]),'ui.blood.'+k);
 return bad}

let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
const problems=validate(story);
for(const p of problems)ok(false,p);
ok(ROSTER.length===22&&BOSSES.length===6,'expected 22 heroes and 6 bosses, game data changed: update the story');
ok(ROSTER.filter(r=>r.lock).length===6,'expected 6 locked heroes');

// the check itself must be able to fail: break the story each way and see it noticed
const clone=()=>JSON.parse(JSON.stringify(story));
const mut=(name,f)=>{const s=clone();f(s);ok(validate(s).length>0,'validator did not notice: '+name)};
mut('a hero removed',s=>{delete s.heroes[ROSTER[0].n]});
mut('a boss removed',s=>{delete s.bosses.colossus});
mut('an empty string',s=>{s.heroes.Storm.teamHook=''});
mut('a caption over 90 chars',s=>{s.bosses.knight.intro[0]='x'.repeat(91)});
mut('a missing unlockLine',s=>{delete s.heroes.Echo.unlockLine});
mut('19 loading tips',s=>{s.loadingTips.pop()});
mut('a missing ui label',s=>{delete s.ui.blood.extra});
mut('a hero pronoun switched',s=>{const b=s.heroes.Thorn.backstory;s.heroes.Thorn.backstory=b.replace('His Ancient','Her Ancient');ok(s.heroes.Thorn.backstory!==b,'pronoun mutation found no "His Ancient" to switch')});
// the title screen's CREDITS card (credits.json, polish/tools/build_credits.py): every hero and boss model is credited, an unrecorded
// author says why instead of carrying a made-up name, and the sound, VFX and font credits are there
{const cr=JSON.parse(readFileSync(new URL('./credits.json',import.meta.url),'utf8'));
 for(const r of ROSTER)ok(cr.heroes.some(h=>h.hero===r.n),'credits: hero '+r.n+' missing');
 for(const b of BOSSES)ok(cr.bosses.some(c=>c.boss===b.n),'credits: boss '+b.n+' missing');
 for(const e of [...cr.heroes,...cr.bosses])ok(e.author?typeof e.author==='string'&&e.author.trim().length>0:typeof e.why==='string'&&e.why.length>0,'credits: '+(e.hero||e.boss)+' has no author and no reason');
 ok(cr.shop.length===2&&cr.shop.every(s=>s.author),'credits: the shop and its keeper need their authors');
 ok(cr.sound&&/Sonniss/.test(cr.sound.bundle)&&cr.sound.publishers.length>0,'credits: Sonniss bundle and its publishers');
 ok(['Hovl Studio','Piloto Studio','Vefects'].every(p=>cr.vfx.some(v=>v.publisher===p)),'credits: the three VFX publishers');
 ok(['Cinzel','Chakra Petch'].every(f=>cr.fonts.some(x=>x.font===f&&/Open Font/.test(x.licence))),'credits: both OFL fonts')}
if(!fails)console.log('PASS story: '+ROSTER.length+' heroes, '+BOSSES.length+' bosses, '+story.loadingTips.length+' tips, captions <= '+CAPTION+' chars; 8 mutations all caught');
{const m=await import('./voices.test.mjs');fails+=m.fails}   // voices-mf
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0)
