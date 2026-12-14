/* detail.js - Low or High graphics, picked on the title screen and remembered (RJ 12-13 "we might need lower poly version for phone.
   Maybe when you start the game you select low or high ?"). Low loads the light models in low/ and draws with no shadows and no light
   shafts. A device with no pick yet: touch -> low, else high. No imports: the node test reads it as it is. */
export const KEY = 'sbf-detail';
export function pickDetail(saved, coarse) { return saved === 'low' || saved === 'high' ? saved : coarse ? 'low' : 'high'; }
export function detailUrl(detail, path) { return detail === 'low' ? 'low/' + path : path; }
const store = () => { try { const s = globalThis.localStorage; return s && typeof s.getItem === 'function' ? s : null; } catch (_) { return null; } };   // blocked storage: the pick lasts this visit only
export const DETAIL = pickDetail(store() && store().getItem(KEY), !!(globalThis.matchMedia && matchMedia('(pointer:coarse)').matches));
export const modelUrl = path => detailUrl(DETAIL, path);
export function chooseDetail(d) { if (store()) store().setItem(KEY, d); if (d !== DETAIL) location.reload(); }
