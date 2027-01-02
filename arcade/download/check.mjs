// The check for the download page. Exit 1 when anything does not match.
//   node check.mjs                       versions.json and the page fit together
//   node check.mjs --file <item> <path>  this file on disk has the size and SHA-256 that versions.json names
//   node check.mjs --inspect <item> <path>   may this file go out as <item>? prints {file, bytes, sha256}
//   node check.mjs --live [item]         downloads every ready file from its public address and compares size and SHA-256
//   node check.mjs --set <item> <version> <date> <tag> <path>   writes the entry (publish-download.sh does this, after the live check)
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url'; import { inflateRawSync } from 'node:zlib';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VF = process.env.VERSIONS_JSON || HERE + '/versions.json', MAX = 2 * 1024 ** 3, bad = [];
const KIND = { 'arcade-pc': /^Arcade-Windows-[\d.]+\.zip$/, 'suds-pc': /^SudsAndThunder-Windows-[\d.]+\.zip$/, 'arcade-android': /^Arcade-Android-[\d.]+\.apk$/, 'dday-pc': /^DDay-Windows-[\d.]+\.zip$/, 'dday-android': /^DDay-Android-[\d.]+\.apk$/ };
const V = JSON.parse(fs.readFileSync(VF, 'utf8')), [cmd, item, ...rest] = process.argv.slice(2);
const urlOf = (i) => `https://github.com/${V.repo}/releases/download/${i.tag}/${i.file}`;
const shaOf = async (stream) => { const h = createHash('sha256'); let n = 0; for await (const b of stream) { h.update(b); n += b.length; } return { bytes: n, sha256: h.digest('hex') }; };
// the names inside a zip or apk, and one small file out of it
function zip(p) {
  const fd = fs.openSync(p, 'r'), size = fs.fstatSync(fd).size, at = (o, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, o); return b; };
  const tail = at(Math.max(0, size - 65557), Math.min(size, 65557)), e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); if (e < 0) throw new Error('not a zip: ' + p);
  const cd = tail.readUInt32LE(e + 16), cdN = tail.readUInt32LE(e + 12), d = at(cd, cdN), names = new Map();
  for (let o = 0; o < d.length;) { const nl = d.readUInt16LE(o + 28); names.set(d.toString('utf8', o + 46, o + 46 + nl), { m: d.readUInt16LE(o + 10), c: d.readUInt32LE(o + 20), at: d.readUInt32LE(o + 42) }); o += 46 + nl + d.readUInt16LE(o + 30) + d.readUInt16LE(o + 32); }
  const read = (n) => { const f = names.get(n); if (!f) return null; const h = at(f.at, 30), b = at(f.at + 30 + h.readUInt16LE(26) + h.readUInt16LE(28), f.c); return f.m ? inflateRawSync(b) : b; };
  return { names: [...names.keys()], read, before: at(Math.max(0, cd - 65536), Math.min(cd, 65536)) };   // before: an apk's signing block stands right before the list
}
async function inspect(id, p) {
  const f = path.basename(p); if (!KIND[id]) return bad.push('unknown item ' + id); if (!KIND[id].test(f)) bad.push(`${f}: the name for ${id} must look like ${KIND[id]}`);
  const st = fs.statSync(p); if (st.size >= MAX) bad.push(`${f}: ${st.size} bytes, GitHub takes files under 2 GiB`); if (st.size < 1e6) bad.push(f + ': far too small');
  const z = zip(p), odd = z.names.filter((n) => /\.(pdb|keystore|jks|p12|pfx)$|(^|\/)\.git\/|\/logs?\/.*\.log$/i.test(n)); if (odd.length) bad.push(f + ': must not go out: ' + odd.slice(0, 5).join(', '));
  if (/^arcade/.test(id)) { const old = z.names.filter((n) => /(^|\/)(games|quake)\/?(doom|doommods|quake|quakemods|openarena|tyrian|jazz|omf|dos)?\//i.test(n) && /(doom|quake|openarena|tyrian|jazz|\/omf|\/dos)\//i.test(n)); if (old.length) bad.push(f + ': holds shareware games: ' + old.slice(0, 3).join(', ')); }
  if (id === 'arcade-android') {
    const m = z.read('AndroidManifest.xml'), t = m ? m.toString('utf16le') + m.subarray(1).toString('utf16le') + m.toString('latin1') : '';
    if (!t.includes('games.arcade.open')) bad.push(f + ': not the public app (games.arcade.open)');
    if (z.before.includes(Buffer.from('Debug'))) bad.push(f + ': signed with the test key. Strangers need the release key.');
  } else if (id === 'dday-android') { if (z.before.includes(Buffer.from('Debug'))) bad.push(f + ': signed with the test key. Strangers need the release key.');
  } else for (const n of ['READ ME.txt', ...(id === 'arcade-pc' ? [] : ['CREDITS.txt'])]) if (!z.names.some((x) => x.endsWith('/' + n))) bad.push(`${f}: ${n} is missing`);
  if (/^dday/.test(id) && !z.names.some((n) => /(^|\/)PUBLIC_EDITION\.txt$/.test(n))) bad.push(f + ': no PUBLIC_EDITION.txt in it. Only the edition made for everybody may go out, never one of our own test builds.');
  return { file: f, ...(await shaOf(fs.createReadStream(p))) };
}
const same = (i, g, what) => { if (g.bytes !== i.bytes) bad.push(`${what}: ${g.bytes} bytes, versions.json says ${i.bytes}`); if (g.sha256 !== i.sha256) bad.push(`${what}: SHA-256 ${g.sha256}, versions.json says ${i.sha256}`); };
function base() {
  if (!/^[\w-]+\/[\w-]+$/.test(V.repo)) bad.push('repo: ' + V.repo); const page = fs.readFileSync(HERE + '/index.html', 'utf8'), cards = [...page.matchAll(/<section[^>]*data-item="([^"]+)"/g)].map((m) => m[1]);
  for (const c of cards) if (!V.items[c]) bad.push('the page has a card without an entry: ' + c);
  for (const m of page.matchAll(/(?:src|href)="((?:pic\/|\.\.\/ui\/|download)[^"]+)"/g)) if (!fs.existsSync(path.join(HERE, m[1]))) bad.push('the page asks for a missing file: ' + m[1]);
  for (const [k, i] of Object.entries(V.items)) {
    if (!['ready', 'coming', 'hidden'].includes(i.state)) bad.push(k + ': state ' + i.state); if (i.state !== 'hidden' && !cards.includes(k)) bad.push(k + ': no card on the page'); if (i.state !== 'ready') continue; if (k === 'dday-pc' && !(i.gpuGB > 0)) bad.push(k + ': gpuGB is missing, how many GB of graphics memory it needs (measured)');
    if (!KIND[k] || !KIND[k].test(i.file || '')) bad.push(k + ': file name ' + i.file); if (!(i.bytes > 1e6 && i.bytes < MAX)) bad.push(k + ': bytes ' + i.bytes); if (!/^[0-9a-f]{64}$/.test(i.sha256 || '')) bad.push(k + ': sha256'); if (!/^\d{4}-\d\d-\d\d$/.test(i.date || '')) bad.push(k + ': date'); if (!/^[\w.-]+$/.test(i.tag || '')) bad.push(k + ': tag'); if (!i.version || !(i.file || '').includes(i.version)) bad.push(k + ': version ' + i.version);
  }
}
if (cmd === '--file') { if (V.items[item]?.state !== 'ready') bad.push(item + ' is not ready in versions.json'); else same(V.items[item], await shaOf(fs.createReadStream(rest[0])), path.basename(rest[0])); }
else if (cmd === '--inspect') { const g = await inspect(item, rest[0]); if (!bad.length) console.log(JSON.stringify(g)); }
else if (cmd === '--set') { const [version, date, tag, p] = rest, g = await inspect(item, p); if (!bad.length) { V.items[item] = { state: 'ready', about: V.items[item]?.about, ...(V.items[item]?.gpuGB ? { gpuGB: V.items[item].gpuGB } : {}), version, date, tag, ...g }; base(); } if (!bad.length) { fs.writeFileSync(VF, JSON.stringify(V, null, 1) + '\n'); console.log('versions.json: ' + item + ' ' + version + ' ready'); } }
else { base(); if (cmd === '--live') { let n = 0; for (const [k, i] of Object.entries(V.items)) if (i.state === 'ready' && (!item || item === k)) { n++; const r = await fetch(urlOf(i)); if (!r.ok) { bad.push(`${k}: ${r.status} at ${urlOf(i)}`); continue; } same(i, await shaOf(r.body), k + ' live'); } console.log(n + ' live file(s) compared'); } }
if (bad.length) { console.error('FAIL\n' + bad.join('\n')); process.exit(1); } if (cmd !== '--inspect') console.log('download page: ok');
