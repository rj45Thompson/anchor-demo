// save.js: migration from each old key, wallet maths and overspend, rev / newer-wins between tabs, export/import round trip, bad codes refused, storage errors shown.
import {Save, newSave, migrate, validate, encodeCode, decodeCode, fastestStore, SAVE_KEY, OLD_KEYS} from './save.js';
import {recordKill, fastestToday} from './records.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL save:',m)}};
const throws=(f)=>{try{f()}catch(e){return e.message}return null};
// a fake localStorage that two "tabs" can share
const mem=(init={})=>{const m=new Map(Object.entries(init));return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
const mk=(st,t=1000)=>{let now=t;const s=new Save(st,()=>++now);s.load();return s};
const prof={v:1,level:7,xp:120,total:2500,wins:9,fights:14,team:20,beaten:['champion','knight']};

// 1. first visit: a fresh save, nothing to continue, nothing written
{const st=mem(),s=mk(st);ok(s.isFresh(),'first visit is fresh');ok(!st.m.has(SAVE_KEY),'a fresh visit writes nothing');ok(s.data.profile.level===1&&s.wallet.get()===0,'fresh values')}

// 2. migration: each old key lands in its field; old keys are left in place; the new key is written once
for(const [name,old,check] of [
 ['profile',{[OLD_KEYS.profile]:JSON.stringify(prof)},s=>s.data.profile.level===7&&s.data.profile.beaten.join()==='champion,knight'],
 ['settings',{[OLD_KEYS.settings]:'{"blood":"normal","sound":false}'},s=>s.data.settings.gore===.5&&s.data.settings.blood===undefined&&s.data.settings.sound===false],
 ['settings (old blood extra / off)',{[OLD_KEYS.settings]:'{"blood":"extra"}'},s=>s.data.settings.gore===1],
 ['settings (a gore record)',{[OLD_KEYS.settings]:'{"gore":0.25,"sound":true}'},s=>s.data.settings.gore===.25],
 ['profile with the interim coins field',{[OLD_KEYS.profile]:JSON.stringify({...prof,coins:120})},s=>s.wallet.get()===120&&s.data.wallet.earned===120&&s.data.profile.coins===undefined],
 ['unlock',{[OLD_KEYS.unlock]:'1'},s=>s.data.unlocks.heroes===true],
 ['learn',{[OLD_KEYS.learn]:'{"tut":1}'},s=>s.data.learn.tut===1],
 ['name',{[OLD_KEYS.name]:'Hunter123'},s=>s.data.name==='Hunter123'],
 ['fastest',{[OLD_KEYS.fastest]:'{"day":"2026-12-10","rows":[{"boss":"Knight","s":55.2}]}'},s=>s.data.records.fastest.rows[0].s===55.2],
 ['seen flags',{[OLD_KEYS.seenBoss]:'champion,knight',[OLD_KEYS.seenTitle]:'1'},s=>s.data.story.flags[OLD_KEYS.seenBoss]==='champion,knight'&&s.data.story.flags[OLD_KEYS.seenTitle]==='1']]){
 const st=mem(old),s=mk(st);ok(check(s),'migrate '+name);ok(st.m.has(SAVE_KEY),'migrate '+name+': new key written');
 for(const k of Object.keys(old))ok(st.m.get(k)===old[k],'migrate '+name+': old key '+k+' left untouched');
 ok(s.data.rev===1,'migrate '+name+': rev 1, got '+s.data.rev);ok(!s.broken&&!s.error,'migrate '+name+': no error');
 const s2=mk(st);ok(s2.data.rev===1,'a second load does not migrate again (rev '+s2.data.rev+')')}
// a level is never lost: everything at once
{const st=mem({[OLD_KEYS.profile]:JSON.stringify(prof),[OLD_KEYS.unlock]:'1',[OLD_KEYS.name]:'RJ'}),s=mk(st);ok(s.data.profile.level===7&&s.data.unlocks.heroes&&s.data.name==='RJ'&&!s.isFresh(),'all old keys migrate together');
 // once migrated, the old key is not read again
 st.m.set(OLD_KEYS.profile,JSON.stringify({...prof,level:30}));ok(mk(st).data.profile.level===7,'after migration the new save wins over a changed old key')}
// a broken old key is an error shown, nothing is overwritten
{const st=mem({[OLD_KEYS.profile]:'{"level":-1}'}),s=mk(st),e=[];s.on('error',x=>e.push(x));ok(s.broken&&/brp-profile/.test(s.broken),'broken old profile -> broken: '+s.broken);
 ok(s.save('x')===false&&!st.m.has(SAVE_KEY),'a broken load never writes the new key');ok(st.m.get(OLD_KEYS.profile)==='{"level":-1}','the broken old key stays');ok(e.length===1,'the failed save emitted an error')}
{const st=mem({[SAVE_KEY]:'{not json'}),s=mk(st);ok(s.broken&&s.error,'a garbled stored save is broken and reported');ok(!s.save('x')&&st.m.get(SAVE_KEY)==='{not json','the garbled save is kept, not overwritten')}
ok(/newer version/.test(throws(()=>validate({...newSave(),v:9}))||''),'a save from a newer game is refused by name');

// 3. wallet maths
{const st=mem(),s=mk(st),w=s.wallet,ev=[];s.on('wallet',e=>ev.push(e));
 ok(w.add(50,'drops')===50&&w.get()===50,'add 50');ok(w.spend(20,'shop')===true&&w.get()===30,'spend 20 -> 30');
 ok(w.spend(31,'too much')===false&&w.get()===30,'overspend refused and nothing changed');ok(w.spend(30,'all')===true&&w.get()===0,'spend exactly the balance');
 ok(s.data.wallet.earned===50&&s.data.wallet.spent===50,'lifetime earned/spent');ok(ev.length===3&&ev[0].d===50&&ev[1].d===-20,'wallet events: '+ev.length);
 ok(JSON.parse(st.m.get(SAVE_KEY)).wallet.coins===0,'every wallet change is stored');
 for(const bad of [0,-5,1.5,NaN,'3'])ok(throws(()=>w.add(bad,'x')),'add rejects '+bad),ok(throws(()=>w.spend(bad,'x')),'spend rejects '+bad);
 ok(throws(()=>w.add(1)),'add without a reason is an error');
 for(let i=0;i<30;i++)w.add(1,'n'+i);ok(s.data.wallet.log.length===20,'the wallet log keeps the last 20')}
// coins survive a reload
{const st=mem(),a=mk(st);a.wallet.add(340,'results');a.profileMark=1;const b=mk(st);ok(b.wallet.get()===340,'coins after reload')}

// 4. save(): unchanged data writes nothing; rev counts writes; the tick event names why
{const st=mem(),s=mk(st),ev=[];s.on('saved',e=>ev.push(e.why));s.data.picks.hero=3;ok(s.save('pick')&&ev.length===1&&s.data.rev===1,'first write rev 1');ok(s.save('again')&&ev.length===1&&s.data.rev===1,'unchanged -> no write, no event');
 s.data.picks.boss='knight';s.save('boss');ok(s.data.rev===2&&JSON.parse(st.m.get(SAVE_KEY)).rev===2,'second write rev 2')}

// 5. two tabs: the older tab does not overwrite; it warns
{const st=mem(),a=mk(st),b=mk(st);a.data.picks.hero=1;ok(a.save('a'),'tab A writes (rev 1)');
 const c=[];b.on('conflict',x=>c.push(x));b.data.picks.hero=9;ok(b.save('b')===false,'tab B (behind) does not write');ok(c.length===1&&c[0].theirs===1&&c[0].mine===0,'B warned: '+JSON.stringify(c[0]));ok(/another tab/.test(b.error),'B error text names the other tab');
 ok(JSON.parse(st.m.get(SAVE_KEY)).picks.hero===1,'A\'s save is intact');
 b.reload();ok(b.data.picks.hero===1&&b.data.rev===1,'after a reload B has A\'s save');b.data.picks.hero=2;ok(b.save('b2')&&b.data.rev===2,'B then writes newer (rev 2)')}

// 6. export / import round trip
{const st=mem(),s=mk(st);s.data.profile={...prof};s.data.name='Zoë ☠';s.data.unlocks.heroes=true;s.data.settings={gore:.4,sound:true};s.wallet.add(777,'test');s.save('x');
 const code=s.exportCode();ok(code.startsWith('BRP1.')&&code.split('.').length===3,'code shape');ok(code.length<2500,'code is short enough to copy ('+code.length+')');
 const st2=mem(),t=mk(st2),sum=t.importCode(code);ok(sum.level===7&&sum.coins===777&&sum.beaten===2&&sum.heroesUnlocked,'import summary '+JSON.stringify(sum));
 ok(t.data.name==='Zoë ☠'&&t.data.settings.gore===.4&&t.data.profile.xp===120,'every field survives the round trip');ok(JSON.parse(st2.m.get(SAVE_KEY)).wallet.coins===777,'the import is stored');
 ok(mk(st2).wallet.get()===777,'and survives a reload');
 // importing over a newer local save: rev still moves forward
 const r0=s.data.rev;s.importCode(code);ok(s.data.rev>r0,'import rev is newer than the one it replaced')}
// bad codes: clear error, nothing overwritten
{const st=mem(),s=mk(st);s.wallet.add(5,'t');const before=st.m.get(SAVE_KEY),good=s.exportCode(),[h,b,c]=good.split('.');
 const bads={'empty':'','garbage':'hello','wrong prefix':'XYZ1.'+b+'.'+c,'checksum edited':h+'.'+b+'.00000000','body edited':h+'.'+b.slice(0,-4)+'AAAA.'+c,'truncated':good.slice(0,good.length-12),'not base64':'BRP1.@@@@.'+c,
  'valid checksum, wrong shape':encodeCode({v:1,hello:1}),'newer version':encodeCode({...newSave(),v:99}),'negative coins':encodeCode({...newSave(),wallet:{coins:-1,earned:0,spent:0,log:[]}}),'fractional coins':encodeCode({...newSave(),wallet:{coins:1.5,earned:0,spent:0,log:[]}})};
 for(const [k,v] of Object.entries(bads)){const m=throws(()=>s.importCode(v));ok(m&&m.length>15,'bad code refused with a message: '+k+' -> '+m);ok(st.m.get(SAVE_KEY)===before&&s.wallet.get()===5,'bad code left the save alone: '+k)}}
ok(decodeCode(encodeCode(newSave())).v===1,'decodeCode of a good code');

// 7. storage blocked / full: an error is shown (emitted and kept), the game still works in memory
{const dead={getItem(){throw new Error('SecurityError')},setItem(){throw new Error('x')}},s=new Save(dead),e=[];s.on('error',x=>e.push(x.message));s.load();ok(s.error&&/blocks saved data|cannot be saved/.test(s.error),'blocked storage: error kept: '+s.error);
 ok(s.wallet.add(5,'t')===5&&s.wallet.get()===5,'blocked: play continues in memory');ok(e.length>=2,'blocked: every failed save emitted an error ('+e.length+')')}
{const full=mem();full.setItem=()=>{throw new Error('QuotaExceededError')};const s=mk(full),e=[];s.on('error',x=>e.push(x.message));s.data.picks.hero=2;ok(s.save('p')===false&&/QuotaExceeded/.test(s.error)&&e.length===1,'full storage: save returns false, error shown');ok(s.data.picks.hero===2,'full: the value stays in memory')}
{const s=new Save(null);s.load();ok(s.save('x')===false&&/no storage/.test(s.error),'null storage is reported')}

// 8. the fastest-kill board keeps working through the adapter (records.js speaks getItem/setItem)
{const st=mem(),s=mk(st),fs=fastestStore(s),d=new Date(2026,11,10);recordKill(fs,'Knight',61.23,d);recordKill(fs,'Champion',44.5,d);s.save('results');
 const rows=fastestToday(fs,d);ok(rows.length===2&&rows[0].boss==='Champion','board through the adapter');ok(JSON.parse(st.m.get(SAVE_KEY)).records.fastest.rows.length===2,'board is in the save');ok(mk(st).data.records.fastest.rows[0].s===44.5,'board survives reload')}
// 9. toJSON is a copy (the sync seam): changing it does not change the save, fromJSON takes it back
{const s=mk(mem()),j=s.toJSON();j.wallet.coins=99;ok(s.wallet.get()===0,'toJSON is a copy');s.fromJSON(j);ok(s.wallet.get()===99,'fromJSON restores it');ok(throws(()=>s.fromJSON({...j,wallet:{}})),'fromJSON checks the object')}
console.log(fails?fails+' save checks FAILED':'PASS save: migrate x7, wallet, rev/two tabs, round trip, bad codes, blocked storage');
