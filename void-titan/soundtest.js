// The sound test (h-sound sound-test-page): every sound in sfx.js BANK, grouped by class, each a button that plays it and shows its name; plus every stage's
// music at three intensities. Reached from Settings > Sound test (in the pause menu) or by opening the game with ?soundtest. It exists so a person can
// finally listen to every sound in one place - nobody has yet.
export function createSoundTest({root,btn,now,sfx,BANK,classOf,CLASSES,music,STAGES}){
 let built=false,open=false,playing=null;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function build(){
  if(built)return;built=true;const by={};for(const k of Object.keys(BANK)){(by[classOf(k)]=by[classOf(k)]||[]).push(k)}
  let h='<div class="stnow" id="stNow" role="status">Pick a sound</div>';
  for(const c of CLASSES){
   if(c==='music'){h+=`<h4>MUSIC (${Object.keys(STAGES).length} bosses, recordings)</h4><div class="stb">`+Object.keys(STAGES).map(s=>[['low',.35],['mid',.65],['full',1]].map(([n,i])=>`<button data-m="${s}" data-i="${i}" title="the ${s} bed at ${n} intensity">${esc(s)} ${n}</button>`).join('')).join('')+'</div>';continue}
   if(!by[c])continue;h+=`<h4>${c.toUpperCase()} (${by[c].length})</h4><div class="stb">`+by[c].map(k=>`<button data-k="${k}">${esc(k)}</button>`).join('')+'</div>'}
  root.innerHTML=h}
 function say(t){const el=root.querySelector('#stNow');if(el)el.textContent=t}
 root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.k){const k=b.dataset.k,d=BANK[k];sfx.play(k);const src=BANK[d.from||k];say(`${k} - ${classOf(k)}, volume ${d.v}, ${(d.from?'plays '+d.from+' at pitch '+d.rate+', ':'')+sfx.takeCount(k)+' take'+(sfx.takeCount(k)>1?'s, shuffled':'')}${now.muted?' (SOUND IS OFF in settings)':''}`)}
  else if(b.dataset.m){const s=b.dataset.m,i=+b.dataset.i,key=s+'@'+i;
   if(playing===key){music.held=null;music.stop(.4);playing=null;say('music stopped');return}
   music.held=true;music.start(s,i);playing=key;say(`music: ${s} at intensity ${i}${now.muted?' (SOUND IS OFF in settings)':''}; click it again to stop`)}});
 function show(v){open=v;build();root.hidden=!v;btn.setAttribute('aria-pressed',String(v));btn.textContent=v?'HIDE':'LISTEN';if(!v&&playing){music.held=null;music.stop(.4);playing=null}}
 btn.addEventListener('click',()=>show(!open));
 return {show,get open(){return open},get keys(){build();return [...root.querySelectorAll('[data-k]')].map(b=>b.dataset.k)}}}
