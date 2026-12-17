// The gunsights, as fitted. Top and ball turrets: the Sperry K-4, whose reticle is a horizontal line and two vertical stadia bars that
// the gunner closes on a fighter's wings (here the sight ranges the fighter nearest the axis). Tail: the N-8 reflector sight, a ring and dot.
// Both are light thrown on angled glass and focused at infinity, so they sit on the line of the guns whatever the head does.
import {dirOf} from './rules.js';

const SPAN = {bf109: 9.9, fw190: 10.5};
const KIND = {top: 'k4', ball: 'k4', tail: 'n8'};
const NS = 'http://www.w3.org/2000/svg';

function markup(kind) {
  const reticle = kind === 'n8'
    ? '<circle r="50" fill="none"/><circle class="dot" r="2.1"/>'
    : '<path d="M-118 0H-9M9 0H118"/><path class="barL" d="M0 -62V62"/><path class="barR" d="M0 -62V62"/><circle class="dot" r="1.7"/>';
  return `<defs>
      <radialGradient id="glassShade" cx="38%" cy="22%" r="95%"><stop offset="0" stop-color="#cfe2dc" stop-opacity=".10"/><stop offset=".55" stop-color="#8fa8a2" stop-opacity=".035"/><stop offset="1" stop-color="#0c1110" stop-opacity=".13"/></radialGradient>
      <filter id="bloom" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.6"/></filter>
    </defs>
    <path class="glass" d="M-138 -122H138L152 132H-152Z" fill="url(#glassShade)"/>
    <path d="M-138 -122H138L152 132H-152Z" fill="none" stroke="#0b0d0b" stroke-opacity=".72" stroke-width="5" stroke-linejoin="round"/>
    <path d="M-132 -117H132" fill="none" stroke="#dfeae4" stroke-opacity=".16" stroke-width="1.2"/>
    <g class="halo" stroke="#ff8a1c" stroke-width="4.2" stroke-linecap="round" fill="none" opacity=".5" filter="url(#bloom)">${reticle}</g>
    <g class="lamp" stroke="#ffb452" stroke-width="1.55" stroke-linecap="round" fill="none">${reticle}</g>`;
}

export function makeSight(svg, camera) {
  svg.setAttribute('viewBox', '-160 -140 320 290');
  let kind = null, gap = 120;
  return {
    get kind() { return kind; },
    get gap() { return gap; },
    update(station, battle, aim, dt, t) {
      const want = KIND[station];
      if (want !== kind) { kind = want; svg.innerHTML = markup(kind); svg.dataset.sight = kind; }
      // a filament lamp on a running bomber's supply is never quite steady
      svg.style.setProperty('--lamp', (0.9 + 0.06 * Math.sin(t * 47) + 0.04 * Math.sin(t * 13.7)).toFixed(3));
      if (kind !== 'k4') return;
      const d = dirOf(aim.az, aim.el);
      let best = null, off = 0.16;
      for (const e of battle.enemies) {
        if (e.state === 'down') continue;
        const l = Math.hypot(...e.p) || 1, a = Math.acos(Math.min(1, (e.p[0] * d[0] + e.p[1] * d[1] + e.p[2] * d[2]) / l));
        if (a < off) { off = a; best = e; }
      }
      // screen pixels per radian, over the reticle's own units per pixel
      const px = innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360)), unit = svg.clientWidth / 320 || 1;
      const to = best ? Math.min(230, Math.max(14, SPAN[best.kind] / Math.hypot(...best.p) * px / unit)) : 120;
      gap += (to - gap) * (1 - Math.exp(-7 * dt));
      for (const [sel, s] of [['.barL', -1], ['.barR', 1]]) for (const n of svg.querySelectorAll(sel)) n.setAttribute('transform', `translate(${(s * gap / 2).toFixed(1)} 0)`);
    },
  };
}
