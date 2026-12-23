import { quizCore } from './_quiz.js'; import { quizBuild, quizUpdate } from './quickmaths.js';
const W = ['RED', 'BLUE', 'GOLD', 'LIME'], INK = ['#ff5a3c', '#2f9bff', '#ffd23a', '#3ddc84']; // answer slots: left=RED right=BLUE up=GOLD down=LIME
export default { models: ['answer-plate', 'sprout-red', 'sprout-blue', 'sprout-yellow', 'sprout-green'], sign: 'PICK THE INK COLOUR', hint: 'TAP THE INK COLOUR, NOT THE WORD!', id: 'clash', lag: .02, mood: 'sunset', name: 'COLOUR CLASH', rule: 'TAP THE INK COLOUR, NOT THE WORD!', controls: 'LEFT RED  RIGHT BLUE  UP GOLD  DOWN LIME', secs: 30, fitP: { w: 16.6, h: 17, cy: 4.2, tilt: .7, ptilt: .7, pup: -1.2, pw: .8 }, fit: { pull: 1.2, up: 2.9, w: 14.5, h: 11, cy: 3.4 },
  make(seed) { return quizCore(seed, 30, (r) => { const w = Math.floor(r() * 4); let ink = Math.floor(r() * 4); if (r() < .75) ink = (w + 1 + Math.floor(r() * 3)) % 4; return { p: W[w], ink: INK[ink], ch: W.slice(), ok: ink }; }, .8); },
  build: quizBuild, update: quizUpdate };
