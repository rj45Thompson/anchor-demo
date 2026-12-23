// every game script must at least PARSE (a stray inline // comment once swallowed Pop Stack's whole loop line)
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawnSync } from 'child_process';
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), files = ['panel/main.js', 'fight/main.js', 'words/main.js', 'words/world3d.js', 'shared/ui.js', 'shared/stage.js', '../gameui/challenge.js', '../games/2048/challenge-ui.js'];
let bad = 0; for (const f of files) { const tmp = path.join(os.tmpdir(), 'syn-' + process.pid + '.mjs'); fs.copyFileSync(path.join(here, f), tmp); const r = spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8' }); fs.unlinkSync(tmp); if (r.status) { bad++; console.error('SYNTAX', f, (r.stderr || '').split('\n').slice(0, 4).join(' ')); } }
if (bad) process.exit(1); console.log('syntax: ' + files.length + ' scripts parse');
