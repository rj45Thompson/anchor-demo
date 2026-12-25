// kit/serve.mjs: serve a worktree for somebody else to look at, safely.
//   node kit/serve.mjs [dir=.] [minutes=30]      prints the address (a free port chosen by the system) and stops itself after `minutes`
// The page /BUILD.txt (made on the fly, not written into the folder) says which branch, commit and start time is being served, so the person who opens it can compare
// before looking at the first picture. Node only, no dependencies. As a module: startServe({ dir, minutes }) -> { url, port, build, stop() }.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, extname, resolve, normalize } from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.txt': 'text/plain' };
const git = (dir, ...a) => { try { return execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return '(not a git folder)'; } };
export function startServe({ dir = '.', minutes = 30, host = '127.0.0.1' } = {}) {
  const root = resolve(dir), started = new Date().toISOString();
  const build = `folder: ${root}\nbranch: ${git(root, 'rev-parse', '--abbrev-ref', 'HEAD')}\ncommit: ${git(root, 'rev-parse', '--short', 'HEAD')} ${git(root, 'log', '-1', '--format=%s')}\nuncommitted files: ${git(root, 'status', '--porcelain').split('\n').filter(Boolean).length}\nstarted: ${started}\nstops after: ${minutes} minutes\n`;
  const srv = createServer(async (q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/BUILD.txt') { r.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }); return r.end(build); }
    if (u.endsWith('/')) u += 'index.html';
    const f = normalize(join(root, u)); if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }   // never outside the folder
    try { const b = await readFile(f); r.writeHead(200, { 'content-type': T[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); }
  });
  return new Promise((ok) => srv.listen(0, host, () => {
    const port = srv.address().port, timer = setTimeout(() => srv.close(), minutes * 60000); timer.unref?.();
    ok({ url: `http://${host}:${port}/`, port, build, stop: () => { clearTimeout(timer); srv.closeAllConnections?.(); return new Promise((d) => srv.close(d)); } });
  }));
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir = '.', minutes = '30'] = process.argv.slice(2); const s = await startServe({ dir, minutes: Number(minutes) });
  console.log(s.url); console.log('build page: ' + s.url + 'BUILD.txt'); console.log('stops itself after ' + minutes + ' minutes');
  const t = setTimeout(() => process.exit(0), Number(minutes) * 60000 + 500); t.unref?.();
}
