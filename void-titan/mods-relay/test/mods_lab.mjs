// The mod builder in a browser, on this machine, with no Claude key: the stand-in Messages API (:8832), the real relay under
// `wrangler dev` (:8831), and the game page served from ../.. on :8840. Open
//     http://127.0.0.1:8840/?relay=http://127.0.0.1:8831
// then COMMUNITY BUILDER. The chat's replies come from the stand-in (test/lab_parts.mjs), so they say "Stand-in reply". Ctrl+C stops all.
// Run: node test/mods_lab.mjs
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DUMMY, startStandin, startHook, startRelay, COMMON_VARS} from './lab_parts.mjs';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.woff2': 'font/woff2', '.ktx2': 'image/ktx2', '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream', '.mp4': 'video/mp4', '.webm': 'video/webm'};
const page = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = resolve(ROOT, '.' + (path.endsWith('/') ? path + 'index.html' : path));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403); res.end('outside the game folder'); return; }
  try { const body = await readFile(file); res.writeHead(200, {'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store'}); res.end(body); }
  catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500); res.end(e.code + ' ' + path); }
});
await new Promise((r) => page.listen(8840, '127.0.0.1', r));
const seen = [];
const up = await startStandin(seen);
const posts = [], hook = await startHook(posts);   // the stand-in Discord webhooks (#review, #deployments)
const relay = startRelay({...COMMON_VARS, MAKE_PER_VISITOR_PER_MINUTE: '30', ANTHROPIC_API_KEY: DUMMY});
await relay.ready;
console.log('mods lab ready: http://127.0.0.1:8840/?relay=http://127.0.0.1:8831');
const stop = async () => { await relay.stop(); up.close(); hook.close(); page.close(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
setInterval(() => { if (seen.length) { console.log('stand-in API calls so far: ' + seen.length); seen.length = 0; } for (const p of posts.splice(0)) console.log('discord ' + p.path + ': ' + p.body.content); }, 2000);
