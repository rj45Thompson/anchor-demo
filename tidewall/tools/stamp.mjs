// One version stamp for all modules: every module the game loads gets its own content hash as ?v= in index.html's import map, so a returning
// visitor's cache can never hold an old module beside a new one. Run `node tidewall/tools/stamp.mjs` before every push (the test fails when
// index.html is out of date). `--check` only compares. The rule for any game with modules: the import map maps each module URL to URL?v=<hash>;
// the entry <script src> carries its own ?v=; a test recomputes the hashes.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const entry = 'app/main.js', seen = new Map();
const rel = (f) => path.relative(root, f).split(path.sep).join('/');
function walk(f) {
  if (seen.has(f) || !fs.existsSync(f)) return; const src = fs.readFileSync(f, 'utf8'); seen.set(f, crypto.createHash('sha1').update(src).digest('hex').slice(0, 8));
  for (const m of src.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"?]+\.js)['"]/g)) walk(path.resolve(path.dirname(f), m[1]));
}
walk(path.join(root, entry));
const lines = [...seen].filter(([f]) => rel(f) !== entry).map(([f, h]) => { const r = rel(f); return `  "./${r}":"./${r}?v=${h}"`; }).sort();
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const cdn = html.match(/"three":[\s\S]*?rapier\.es\.js"/)[0];
const map = `<script type="importmap">\n{"imports":{\n  ${cdn.replace(/\n\s*/g, '\n  ')},\n${lines.join(',\n')}\n}}\n</script>`;
let out = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, map);
out = out.replace(/<script type="module" src="app\/main\.js[^"]*"/, `<script type="module" src="app/main.js?v=${seen.get(path.join(root, entry))}"`);
if (process.argv.includes('--check')) { if (out !== html) { console.log('FAIL index.html version stamps are out of date: run node tidewall/tools/stamp.mjs'); process.exit(1); } console.log('ok   every module stamp in index.html is current (' + seen.size + ' modules)'); }
else { fs.writeFileSync(path.join(root, 'index.html'), out); console.log('stamped ' + seen.size + ' modules'); }
