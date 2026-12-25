// index.html's module version stamps must match the files: run node tidewall/tools/stamp.mjs after editing any module.
import { execFileSync } from 'node:child_process';
try { process.stdout.write(execFileSync(process.execPath, [new URL('../tools/stamp.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), '--check'], { encoding: 'utf8' })); }
catch (e) { process.stdout.write(String(e.stdout || e.message)); process.exit(1); }
