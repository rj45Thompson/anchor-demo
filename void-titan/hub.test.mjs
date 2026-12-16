// Boss Ripper's menu (hub.js) and the online rule, without a browser. Run by sim.test.mjs.
import {readFileSync} from 'node:fs';
import {STATIONS, byId} from './hubstations.js';
import {netMode} from './records.js';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL hub:', m); } };
const ids = STATIONS.map((s) => s.id), page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
ok(new Set(ids).size === ids.length, 'screen ids are unique');
for (const want of ['gate', 'armory', 'party', 'pit', 'training', 'mirror', 'notice', 'theatre', 'workshop', 'shrine', 'versus']) ok(byId[want], 'UC-HUB 2 lists the ' + want + ' screen');
const menu = [...page.slice(page.indexOf('id="gamemenu"'), page.indexOf('id="hubsheet"')).matchAll(/data-st="(\w+)"/g)].map((m) => m[1]);
ok(ids.every((id) => menu.includes(id)) && menu.every((id) => byId[id]), 'the game menu has one entry for every screen: ' + menu);
for (const s of STATIONS) ok(['sheet', 'direct'].includes(s.open) && s.label && (s.open !== 'sheet' || s.text), s.id + ': has a label, an open kind and, for a sheet, its words');
// rj-menu-3 step 2: every entry of the menu says what it does, in one short line
for (const id of menu) ok(typeof byId[id]?.hint === 'string' && byId[id].hint.length > 10 && byId[id].hint.length <= 60, id + ': the menu has a hint line for it, 60 characters at most');
ok(page.includes('id="gmHint"'), 'the menu has the line the hint is written into');
// UC-HUB 1a-test: automation never dials the production lobby
ok(netMode('', true) === 'off', 'automation with no ?server stays offline');
ok(netMode('?server=wss://sbf-rooms.tami-play.workers.dev', true) === 'off', 'automation with a non-local ?server stays offline');
ok(netMode('?server=ws://127.0.0.1:8787', true) === 'try', 'automation with a localhost ?server dials it');
ok(netMode('', false) === 'try', 'a real player dials the lobby');
ok(netMode('?offline', false) === 'off', '?offline keeps a real player offline');
// the game holds none of the arcade: no cabinet, hall or walking-lobby file is read by its page
for (const f of ['main.js', 'hub.js', 'index.html']) ok(!/from '\.\.\/arcade\/|cabinet\.js|lobby\.js|arcadehall|hubcabs/.test(readFileSync(new URL('./' + f, import.meta.url), 'utf8').replace(/server\/lobby\.js/g, '')), f + ': no arcade code in the game');
if (!fails) console.log('PASS hub: ' + STATIONS.length + ' screens, the menu, the offline rule');
