// Play as your arcade hero (look only): which arcade character the player chose, which volley seats may wear it, and the numbers that fit each one to the kids.
// Nothing here touches the rules: a hero is the same skeleton posed by the same code. Anything unknown or broken gives null and the player stays a kid.
import {CHARS, charOf} from '../arcade/chars.js';

// Heroes that carry the same mixamorig skeleton as the kids. Octopus, axolotl and miner (no skeleton) and every other character stay a kid.
export const SUPPORTED = ['teddy', 'bunny', 'foxcat', 'frog', 'finn', 'ruby', 'max', 'daisy', 'sprout-red', 'sprout-yellow', 'sprout-green', 'sprout-blue', 'usagi', 'neko', 'kitsune', 'tanuki', 'runner-red', 'runner-blue', 'runner-green', 'runner-yellow', 'mags', 'dez', 'wren', 'nana-bea', 'butcher', 'suit', 'show-host', 'show-hostess', 'show-red', 'show-blue'];
// The numbers per hero (everything else is code that is the same for all):
//   size  grows (or shrinks) the body that was fitted to the kid's height (top of ears or hat counts)
//   reach the arm length wanted, as a multiple of a kid's 0.50 (big heads need longer arms to get the hand clearly over the head at a spike)
//   arm   most the arms may be stretched along their length so the hands reach where a kid's do (a kid's shoulder to hand is about 0.50)
//   lift  feet raised (world units) when the skin sinks into the sand
//   kit   a kid in the green play clothes: wears the team's colours like the other kids (green is also the other side's colour)
export const FIT = {
  teddy: {size: 1.41, reach: 1.4, arm: 1.9, lift: 0}, bunny: {size: 1.41, reach: 1.4, arm: 1.9, lift: 0}, foxcat: {size: 1.39, reach: 1.4, arm: 1.9, lift: 0}, frog: {size: 1.41, reach: 1.2, arm: 1.9, lift: 0},
  finn: {size: 1.25, reach: 1.1, arm: 1.9, lift: 0, kit: true}, ruby: {size: 1.25, reach: 1.15, arm: 1.9, lift: 0, kit: true}, max: {size: 1.25, reach: 1.15, arm: 1.9, lift: 0, kit: true}, daisy: {size: 1.25, reach: 1.15, arm: 1.9, lift: 0, kit: true},
  'sprout-red': {size: 1.34, reach: 1.3, arm: 1.9, lift: 0.1},
  'sprout-yellow': {size: 1.34, reach: 1.3, arm: 1.9, lift: 0.1}, 'sprout-green': {size: 1.34, reach: 1.3, arm: 1.9, lift: 0.1}, 'sprout-blue': {size: 1.34, reach: 1.3, arm: 1.9, lift: 0.1},
  usagi: {size: 1.41, reach: 1.4, arm: 1.9, lift: 0}, neko: {size: 1.41, reach: 1.4, arm: 1.9, lift: 0}, kitsune: {size: 1.41, reach: 1.4, arm: 1.9, lift: 0}, tanuki: {size: 1.41, reach: 1.4, arm: 1.9, lift: 0},
  'runner-red': {size: 1.34, reach: 1.3, arm: 1.9, lift: 0}, 'runner-blue': {size: 1.34, reach: 1.3, arm: 1.9, lift: 0}, 'runner-green': {size: 1.34, reach: 1.3, arm: 1.9, lift: 0}, 'runner-yellow': {size: 1.34, reach: 1.3, arm: 1.9, lift: 0},
  // grown-ups (12-30): a head taller than the kids, reach and rules unchanged. Numbers are the first guess, set by the contact-sheet stills.
  mags: {size: 1.55, reach: 1.2, arm: 1.9, lift: 0}, dez: {size: 1.6, reach: 1.2, arm: 1.9, lift: 0}, wren: {size: 1.5, reach: 1.2, arm: 1.9, lift: 0}, 'nana-bea': {size: 1.45, reach: 1.2, arm: 1.9, lift: 0},
  butcher: {size: 1.65, reach: 1.2, arm: 1.9, lift: 0}, suit: {size: 1.6, reach: 1.2, arm: 1.9, lift: 0},
  'show-host': {size: 1.6, reach: 1.2, arm: 1.9, lift: 0}, 'show-hostess': {size: 1.55, reach: 1.2, arm: 1.9, lift: 0}, 'show-red': {size: 1.55, reach: 1.2, arm: 1.9, lift: 0}, 'show-blue': {size: 1.6, reach: 1.2, arm: 1.9, lift: 0},
};
export const KID = {ARM: 0.50};   // shoulder to hand of the volley kids, measured 0.46 to 0.54

// number saved by the arcade (save.data.picks.avatar) -> {id, url} or null
export function heroOf(num) {
  const c = charOf(num);
  if (!c || !SUPPORTED.includes(c.id) || !FIT[c.id]) return null;
  return {id: c.id, wide: c.wide || 0, url: new URL(c.file + '.glb', new URL('../arcade/', import.meta.url)).href};
}
// id (as in CHARS) -> {id, url} or null
export const heroById = (id) => { const i = CHARS.findIndex((c) => c.id === id); return i < 0 ? null : heroOf(100 + i); };

import {savedHeroNumber} from '../arcade/wear.js';
export {savedHeroNumber};
// the whole chain for the page: number -> hero or null
export const savedHero = (storage, tab) => heroOf(savedHeroNumber(storage, tab));
