// Every sound a rule names has a bank entry, every bank file exists with the size the bank says and fits its budget. node tidewall/tests/sounds.test.mjs
import fs from 'node:fs';
const m = await import('../app/soundbank.js'); let bad = 0; const fail = (w) => { bad++; console.log('FAIL', w); };
for (const r of m.EVENT_SOUNDS) if (r.sound && !m.SOUNDS[r.sound]) fail('rule names a sound with no bank entry: ' + r.sound);
for (const [k, v] of Object.entries(m.SOUNDS)) for (const f of v.files) {
  const p = new URL('../' + f.file, import.meta.url);
  if (!fs.existsSync(p)) fail('missing file ' + f.file); else if (fs.statSync(p).size !== f.bytes) fail('size differs from the bank: ' + f.file);
  if (f.bytes > f.budget) fail('over budget: ' + k);
}
console.log(bad ? bad + ' FAILED' : 'all ok: every named sound exists');
process.exit(bad ? 1 : 0);
