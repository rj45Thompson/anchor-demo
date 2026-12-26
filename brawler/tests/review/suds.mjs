import {loadPage, url, data} from './page.mjs';
export * from './page.mjs';
const view = data(`export const VP = {w: 1280, h: 720}; export class View { constructor() { this.calls = 0; } portrait(k) { return k; } resize() {} events() {} draw() { this.calls++; } screen() { return {x: 600, y: 300}; } } export const loadCast = async () => ({}); export const upgradeCast = () => {};`);
const audio = data(`const n = () => {}; export const unlock = n, click = n, sfx = n, prop = n, music = n, weather = n, lowHp = n, context = n; let m = false; export const isMuted = () => m; export const toggleMute = () => (m = !m);`);
const anim = data(`export const loadClips = async () => ({}); export const clipUrl = (x) => x;`);
const net = data(`export {encode, decode, ease, newCode} from '${url('brawler/net.js')}'; export async function openRoom(code, host, h) { const r = globalThis.__room = {code, host, h, joined: false, sent: [], relayOk: () => true, sendInput(d) { r.sent.push(['inp', d]); }, ask(d) { r.sent.push(['ask', d]); }, sendSnap(d) { r.sent.push(['snap', d]); }, leave() { r.left = true; }}; return r; }`);
const exp = "globalThis.__m = {readPlayer: (i) => readPlayer(i), get held() { return held; }, get inputs() { return g; }, set phones(v) { phones = v; }, STEPS, KEYS, ARCADE, chainNames, couch};";
export const loadSuds = (o = {}) => loadPage('brawler', {imports: {'./view.js': view, './audio.js': audio, '../anim/anim.js': anim, './net.js': net}, patchTail: exp, ...o});
