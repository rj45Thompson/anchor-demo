// which devices get the light picture from the start: no smoothing of edges, plain depth, fewer cloud steps, a short glow. A phone or tablet, and a Chromebook: most of them draw with the
// graphics built into the processor, but they have a mouse and a plain screen, so the game took them for a big PC. ?light and ?fullpicture choose by hand.
const ask = new URLSearchParams(globalThis.location?.search || ''), nav = globalThis.navigator;
export const TOUCH = !!globalThis.matchMedia?.('(pointer:coarse)').matches;
export const CHROMEBOOK = nav?.userAgentData?.platform === 'Chrome OS' || /\bCrOS\b/.test(nav?.userAgent || '');
export const LIGHT = ask.has('fullpicture') ? false : ask.has('light') || TOUCH || CHROMEBOOK;
