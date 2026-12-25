// Saltwater Slam's shipped main.js in node (see page.mjs). world.js, sound, the loading screen and the end sign are stubs.
import fs from 'node:fs'; import {loadPage, data, AD} from './rv_page.mjs';
export * from './rv_page.mjs';
const world = data(`export const project = (x, y, z) => [640 + x * 40, 400 - y * 40 + z * 10]; export const init = async () => {}; export const render = () => {}, effect = () => {}, punch = () => {}, push = () => {}, resize = () => {}; export const teamPicture = () => ({}); export const heldProbe = () => 0, fxProbe = () => 0, lensInfo = () => 0;`);
const audio = data(`const n = () => {}; export const stinger = n, play = n, wake = n, setTune = n; let a = true, b = true; export const soundOn = () => a, setSound = (v) => { a = v; }, musicIsOn = () => b, setMusic = (v) => { b = v; };`);
const loading = data(`export const Loading = {show: () => ({progress() {}, done() {}, ready() {}, fail(m) { console.log('LOAD FAIL', m); }})};`);
const end = data(`export const endSign = () => {}, clearEnd = () => {};`);
const net = data(`export const newCode = () => 'ABCD', encode = () => ({}), decode = () => {}, ease = () => {}; export async function openRoom(code, host, seats, h) { return globalThis.__room = {h, sendInput() {}, sendSnap() {}, leave() {}}; }`);
const font = JSON.parse(fs.readFileSync(AD + '/volley/ui/font.json', 'utf8'));
export async function loadVolley(o = {}) {
  const P = await loadPage('volley', {imports: {'./world.js': world, './audio.js': audio, '../core/loading/loading.js': loading, '../puzzle/shared/endscene.js': end, './net.js': net}, ...o,
    extra: {fetch: async () => ({ok: true, json: async () => font}), ...(o.extra || {})}});
  const I = globalThis.Image; void I;
  for (let i = 0; i < 40 && __slam.screen === 'loading'; i++) { await P.flush(); await P.frame(16); }
  P.menu = async (label) => { if (__slam.screen === 'over') await P.frame(16, 70);   /* the result sign takes taps only after a second */ const it = __slam.buttons().find((b) => b.label === label); if (!it) throw new Error('no button ' + label + ' on ' + __slam.screen + ': ' + __slam.buttons().map((b) => b.label)); const cv = P.$('#view'); const e = {clientX: it.x + it.w / 2, clientY: it.y + it.h / 2, pointerId: 5, pointerType: 'mouse', button: 0}; cv.dispatch('pointerdown', e); await P.frame(16); cv.dispatch('pointerup', e); await P.frame(16); };
  return P;
}
