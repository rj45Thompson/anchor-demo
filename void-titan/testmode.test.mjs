// the grader's test entrance: nothing without ?test=1; with it the boss/seed/hero parse, a seed repeats, the probe counts hits and warnings
import fs from 'fs';import {testParams,seedRandom} from './testmode.js';import {makeProbe,WARN_MIN} from './testprobe.js';
import {ROSTER,MOB,newState,addHero,step,pickBoss,cpuInput} from './sim.js';
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}};
ok(testParams('?play')===null&&testParams('')===null&&testParams('?play&test=0&boss=colossus')===null,'no flag: nothing');
const p=testParams('?play&test=1&boss=colossus&seed=7&hero=storm');ok(p&&p.boss==='colossus'&&p.seed===7&&ROSTER[p.ch].n==='Storm','params parse');
ok(testParams('?test=1&boss=nope').boss==='champion'&&testParams('?test=1').seed===1,'bad boss and missing seed fall back');
const main=fs.readFileSync(new URL('./main.js',import.meta.url),'utf8');
ok((main.match(/import\('.\/testmode\.js'\)/g)||[]).length===1&&/q\.get\('test'\)==='1'[^\n]*testmode\.js/.test(main),'main.js loads testmode.js only behind ?test=1');
ok(!/__hitProbe/.test(main),'main.js has no probe');
const src=fs.readFileSync(new URL('./sim.js',import.meta.url),'utf8'),real=Math.random;
const run=seed=>{seedRandom(seed);const S=newState({});const h=addHero(S,{ch:p.ch,cpu:true});S.done=['champion','knight','seraph','sovereign','vharaxis'];pickBoss(S,'colossus');const P=makeProbe(src,MOB);globalThis.__hitProbe=P.onHit;
 for(let i=0;i<60*40&&S.phase==='play';i++){P.tick(S);const I={};I[h.id]=cpuInput(S,h,1/60);step(S,1/60,I);S.fx.length=0}globalThis.__hitProbe=null;return P};
const a=run(7),b=run(7);ok(a.hits.length>0,'the probe saw hits (40 s colossus)');ok(JSON.stringify(a.hits)===JSON.stringify(b.hits),'the same seed gives the same hits');
ok(a.hits.every(x=>x.warned===(x.lead>=WARN_MIN)&&typeof x.kind==='string'),'every hit has kind, lead, warned');
Math.random=real;console.log(bad?'testmode: FAILED':'PASS testmode: no flag no change, params, seed repeats, probe counts hits');process.exit(bad?1:0);
