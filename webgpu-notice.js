/* webgpu-notice.js — one place that answers "why is this page blank?"
 *
 * Pages on this site draw with WebGPU. Most of them fall back to WebGL 2 on their
 * own. The few that cannot (they read real GPU buffers back and compare them to a
 * CPU result, so a WebGL stand-in would be a different measurement) used to print a
 * bare refusal string. That reads like the page is broken. It is not: the browser
 * turned WebGPU off, and it is usually two settings away from on.
 *
 * Use:
 *   import { probeWebGPU, showWebGpuNotice } from '/anchor-demo/webgpu-notice.js';
 *   const p = await probeWebGPU();
 *   if (!p.ok) { showWebGpuNotice(document.body, p); return; }
 *
 * It is an ES module (it uses export), so load it with import, not a plain script tag.
 * Once loaded it also puts the same two on window.WebGPUNotice.
 *
 * No dependencies, no network, no build step. Styles are scoped to .wgn-* and
 * inlined once, so it drops onto any page here without touching that page's CSS.
 */

const BASE = (function () {
  // the site root, whether this is served from /anchor-demo/ or a local server
  const m = /^(.*\/)webgpu-notice\.js(?:[?#]|$)/.exec(
    (document.currentScript && document.currentScript.src) || import.meta?.url || ''
  );
  return m ? m[1] : '/';
})();

/* ---------------------------------------------------------------- the probe
 * Walks the same four steps a page does and stops at the first one that fails,
 * so the notice can name the actual stage rather than guessing.
 */
export async function probeWebGPU() {
  const ua = navigator.userAgent;
  const chromium = /Chrome|Chromium|Edg/.test(ua) && !/OPR/.test(ua);
  const linux = /Linux/.test(ua) && !/Android/.test(ua);
  const ctx = { ua, chromium, linux };

  if (!window.isSecureContext) {
    return { ok: false, stage: 'insecure',
      reason: 'the page is not in a secure context, and browsers only expose WebGPU over https or on localhost',
      ...ctx };
  }
  if (!navigator.gpu) {
    return { ok: false, stage: 'no-api',
      reason: 'this browser build does not expose WebGPU at all (navigator.gpu is missing)',
      ...ctx };
  }
  let adapter = null;
  try {
    adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  } catch (e) {
    return { ok: false, stage: 'adapter-threw',
      reason: 'the browser refused the request for a GPU adapter (' + e.message + ')', ...ctx };
  }
  if (!adapter) {
    return { ok: false, stage: 'no-adapter',
      reason: 'the browser has WebGPU but handed this page no GPU adapter, which almost always means graphics acceleration is switched off or this GPU is on the browser’s blocklist',
      ...ctx };
  }
  let device = null;
  try {
    device = await adapter.requestDevice();
  } catch (e) {
    return { ok: false, stage: 'no-device',
      reason: 'the GPU adapter was found but would not open a device (' + e.message + ')', ...ctx };
  }
  const info = adapter.info || {};
  const fallback = adapter.isFallbackAdapter === true;
  return { ok: true, adapter, device, fallback,
    describe: [info.vendor, info.architecture].filter(Boolean).join(' ') || 'the default adapter', ...ctx };
}

/* ------------------------------------------------------- what to do about it
 * Chrome will not let a web page link to a chrome:// address, so every one of
 * these is written to be copied into the address bar rather than clicked.
 */
function stepsFor(p) {
  const checkGpu = {
    t: 'Check what the browser thinks it has',
    d: 'Copy <code>chrome://gpu</code> into the address bar and press enter. The top block lists <b>WebGPU</b>. If it says <i>Disabled</i> or <i>Software only</i>, the next step is the one that matters.'
  };
  const accel = {
    t: 'Turn graphics acceleration back on',
    d: 'Copy <code>chrome://settings/system</code> into the address bar. Switch on <b>Use graphics acceleration when available</b>, then press <b>Relaunch</b>. This is off on a lot of work machines, and it is the single most common cause.'
  };
  const blocklist = {
    t: 'If the GPU is on the blocklist',
    d: 'Copy <code>chrome://flags/#ignore-gpu-blocklist</code> into the address bar, set it to <b>Enabled</b>, and relaunch. Chrome blocklists some older drivers that work fine in practice.'
  };
  const unsafe = {
    t: 'On Linux, WebGPU is still behind a flag',
    d: 'Copy <code>chrome://flags/#enable-unsafe-webgpu</code> into the address bar, set it to <b>Enabled</b>, and relaunch.'
  };
  const update = {
    t: 'Update the browser',
    d: 'WebGPU shipped in Chrome and Edge 113 and in Safari 18. Anything older than that will not have it. Firefox has it from 141 on Windows.'
  };
  const https = {
    t: 'Open the page over https',
    d: 'The published pages are all https. A local copy opened straight off the disk as a <code>file://</code> path will not get WebGPU; serve it instead.'
  };

  switch (p.stage) {
    case 'insecure':      return [https, checkGpu];
    case 'no-api':        return p.linux ? [unsafe, update, checkGpu] : [update, accel, checkGpu];
    case 'no-adapter':    return [accel, checkGpu, blocklist].concat(p.linux ? [unsafe] : []);
    case 'adapter-threw': return [accel, checkGpu, blocklist];
    case 'no-device':     return [checkGpu, accel, blocklist];
    default:              return [checkGpu, accel];
  }
}

/* Pages that need no WebGPU at all, so a visitor who cannot or will not change a
 * browser setting still has somewhere to go. Kept short on purpose. */
const ELSEWHERE = [
  ['u2ue/',                 'u2ue: Unity to Unreal',  'The porting toolkit and its whole manual. Text and diagrams, no GPU.'],
  ['shatterbelt/',          'Shatterbelt',            'A 3D belt shooter on plain WebGL, with its class diagram and tests.'],
  ['memsentinel/',          'Memory Sentinel',        'An Unreal C++ memory debugger, with its live report.'],
  ['blueprint/city/#pong',  'Blueprint games',        'Pong from a real Unreal Blueprint, running on the code converted from it.']
];

let stylesIn = false;
function styles() {
  if (stylesIn) return;
  stylesIn = true;
  const s = document.createElement('style');
  s.textContent = `
.wgn{--wgn-bg:#0B1219;--wgn-card:#131d27;--wgn-line:#24323f;--wgn-ink:#e8eef4;--wgn-dim:#9fb0c0;--wgn-acc:#F08A3C;
  background:var(--wgn-bg);color:var(--wgn-ink);border:1px solid var(--wgn-line);border-radius:14px;
  font:15px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  padding:clamp(18px,4vw,30px);margin:18px auto;max-width:720px;box-sizing:border-box}
.wgn *{box-sizing:border-box}
.wgn h2{margin:0 0 .5em;font-size:clamp(19px,4.4vw,25px);line-height:1.2;font-weight:650;letter-spacing:-.01em;
  text-transform:none;color:var(--wgn-ink)}
.wgn .wgn-why{margin:0 0 1.2em;color:var(--wgn-dim)}
.wgn .wgn-why b{color:var(--wgn-ink);font-weight:600}
.wgn h3{margin:1.6em 0 .6em;font-size:13px;letter-spacing:.09em;text-transform:uppercase;color:var(--wgn-acc);font-weight:650}
.wgn ol{margin:0;padding:0;list-style:none;counter-reset:wgn}
.wgn ol li{counter-increment:wgn;position:relative;padding:0 0 0 38px;margin:0 0 1.05em}
.wgn ol li::before{content:counter(wgn);position:absolute;left:0;top:1px;width:25px;height:25px;border-radius:50%;
  background:var(--wgn-card);border:1px solid var(--wgn-line);color:var(--wgn-acc);
  font-size:13px;font-weight:650;display:grid;place-items:center}
.wgn ol li>b{display:block;font-weight:600;margin-bottom:.15em;color:var(--wgn-ink)}
.wgn ol li span{color:var(--wgn-dim);font-size:14px}
.wgn ol li span b,.wgn ol li span i{display:inline;font-weight:600;color:var(--wgn-ink)}
.wgn ol li span i{font-style:italic;font-weight:500}
.wgn code{background:var(--wgn-card);border:1px solid var(--wgn-line);border-radius:5px;
  padding:1.5px 6px;font:13px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--wgn-ink);
  user-select:all;-webkit-user-select:all;word-break:break-all}
.wgn .wgn-alt{display:grid;gap:9px;margin:0;padding:0;list-style:none}
.wgn .wgn-alt a{display:block;text-decoration:none;color:inherit;background:var(--wgn-card);
  border:1px solid var(--wgn-line);border-radius:10px;padding:11px 13px}
.wgn .wgn-alt a:hover,.wgn .wgn-alt a:focus-visible{border-color:var(--wgn-acc);outline:none}
.wgn .wgn-alt b{display:block;font-weight:600;font-size:14.5px}
.wgn .wgn-alt span{color:var(--wgn-dim);font-size:13.5px}
.wgn .wgn-foot{margin:1.7em 0 0;padding-top:1.1em;border-top:1px solid var(--wgn-line);
  color:var(--wgn-dim);font-size:13px}
.wgn .wgn-foot a{color:var(--wgn-acc)}
.wgn details{margin-top:.7em}
.wgn summary{cursor:pointer;color:var(--wgn-dim);font-size:13px}
.wgn pre{margin:.6em 0 0;padding:9px 11px;background:var(--wgn-card);border:1px solid var(--wgn-line);
  border-radius:8px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--wgn-dim);
  white-space:pre-wrap;word-break:break-word}
@media (prefers-color-scheme:light){
.wgn{--wgn-bg:#fbfcfd;--wgn-card:#f1f4f7;--wgn-line:#d9e0e7;--wgn-ink:#16202a;--wgn-dim:#5a6b7b;--wgn-acc:#b45a0a}}
`;
  document.head.appendChild(s);
}

const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/**
 * Render the notice.
 * @param {Element} host      where to put it (it is appended)
 * @param {object}  p         the object probeWebGPU() returned
 * @param {object}  [opts]    {what: 'what this page draws', replace: true}
 */
export function showWebGpuNotice(host, p, opts) {
  styles();
  const o = opts || {};
  const what = o.what || 'This page';
  const el = document.createElement('div');
  el.className = 'wgn';
  el.setAttribute('role', 'status');

  el.innerHTML =
    '<h2>WebGPU is switched off in this browser</h2>' +
    '<p class="wgn-why">' + esc(what) + ' draws with WebGPU, and it will not stand in with WebGL here, ' +
      'because the picture is read back off the GPU and checked against the same arithmetic done on the CPU. ' +
      'A stand-in would quietly be a different measurement.<br><br>' +
      'Your browser reports: <b>' + esc(p.reason) + '</b>.</p>' +
    '<h3>Turning it on takes about a minute</h3>' +
    '<ol>' + stepsFor(p).map(s => '<li><b>' + s.t + '</b><span>' + s.d + '</span></li>').join('') + '</ol>' +
    '<h3>Or look at these instead, they need no WebGPU</h3>' +
    '<ul class="wgn-alt">' + ELSEWHERE.map(([h, t, d]) =>
      '<li><a href="' + BASE + h + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a></li>').join('') + '</ul>' +
    '<p class="wgn-foot">Everything else is on the ' +
      '<a href="' + BASE + 'proof/">proof of work page</a> and the ' +
      '<a href="' + BASE + '">main page</a>, which has a contact address at the foot of it. ' +
      'If it still will not run after those steps, I would rather hear about it than not.' +
      '<details><summary>What the page checked</summary><pre>stage: ' + esc(p.stage) + '\n' +
      esc(p.ua || navigator.userAgent) + '</pre></details></p>';

  if (o.replace && host) host.textContent = '';
  (host || document.body).appendChild(el);
  return el;
}

if (typeof window !== 'undefined') window.WebGPUNotice = { probeWebGPU, showWebGpuNotice };
