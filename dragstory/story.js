// story.js - the story as data (USE_CASES.md UC-DS). Pure: no DOM, so story.test.mjs reads it in node.
export const CARS = {                                   // UC-DS DS-R2: the clean models with turning wheels
  rolls_royce_ghost_2014: { short: 'Ghost', img: 'img/ghost.webp' },
  rolls_royce_wraith_2017: { short: 'Wraith', img: 'img/wraith.webp' },
  bmw_i8_2016: { short: 'i8', img: 'img/i8.webp' },
};
const G = 'rolls_royce_ghost_2014', W = 'rolls_royce_wraith_2017', I = 'bmw_i8_2016';

// say: [speaker, line]. 'you' is the player, '' the narrator. choice: replies, each with the rival's answer.
export const CHAPTERS = [
  { title: 'The Night Lot', car: G, rival: 'marge', rivalCar: G, intro: [
    ['', 'Edmonton, a little after midnight. The dealer has locked up. The strip behind the lot has not.'],
    ['', 'Your uncle left you a black Ghost and one rule: never race for money you cannot lose.'],
    ['Marge', 'New face. Nice car. Too nice for someone who parks it like that.'],
    ['Marge', 'Nobody climbs this ladder without going past me first. Five of us. You are talking to the bottom.'],
    { choice: [
      ['I just want to learn.', 'Then learn this: watch the tree, not me.'],
      ['Bottom rung? I will not be long.', 'Oh, I like you. I will like you less at the line.'],
      ['Who is at the top?', 'Vee. Do not ask to meet her. Earn it.'],
    ] },
    ['Marge', 'Three ambers, then green. Leave on the green. Early is a red light and you go home.'],
  ], win: [
    ['Marge', 'Well. Look at you. Clean off the line.'],
    ['Marge', 'Dez will want a look at you now. Dez does not do clean.'],
  ], lose: [['Marge', 'You waited to be sure it was green. It was. It had been for a while.']] },

  { title: 'Mirror Match', car: G, rival: 'dez', rivalCar: G, intro: [
    ['', 'Another Ghost rolls up beside yours. Same paint. Same wheels.'],
    ['Dez', 'Same car. So when you lose, you cannot blame the car.'],
    { choice: [
      ['Then it comes down to the driver.', 'It always does. That is your problem.'],
      ['You bought a Ghost to make a point?', 'I bought it to make this point. Line up.'],
    ] },
    ['Dez', 'Shift when the light says, not when the engine screams. Unless you want to watch me shift.'],
  ], win: [
    ['Dez', 'No. No, run that back in your head. That was luck.'],
    ['Dez', '...It was not luck. Take the Wraith. I cannot look at it tonight.'],
  ], unlock: W, lose: [['Dez', 'Same car. Told you.']] },

  { title: 'Heavy Metal', car: W, rival: 'lou', rivalCar: W, intro: [
    ['', 'The Wraith has more shove than you are used to. The rear tyres let you know.'],
    ['Big Lou', 'Dez gave you the Wraith? Dez is soft. I have one too, and mine has never been given away.'],
    { choice: [
      ['Mine neither, from tonight.', 'Ha! A speech. I eat speeches.'],
      ['How long have you held this rung?', 'Since before the strip had lights. We used phone torches.'],
    ] },
    ['Big Lou', 'Two and a half tonnes, kid. Launch it gently or it just sits there smoking.'],
  ], win: [
    ['Big Lou', 'You did not light them up. You listened. I hate that you listened.'],
    ['Big Lou', 'Nigel drives something quicker than yours. Do not be quick. Be first.'],
  ], lose: [['Big Lou', 'All that noise and no movement. Again, when your tyres have cooled.']] },

  { title: 'The Quicker Car', car: W, rival: 'nigel', rivalCar: I, intro: [
    ['', 'A white i8 idles without a sound. The driver is drinking tea from a flask.'],
    ['Nigel', 'On paper I am a quarter of a second quicker than you. I do enjoy paper.'],
    { choice: [
      ['Paper does not have to react.', 'Neither do I, much. It is rather the flaw in my game.'],
      ['Then why race me at all?', 'Because Vee asked how you drive. I said I would find out.'],
    ] },
    ['Nigel', 'Shall we? I leave at my leisure. I suggest you do not.'],
  ], win: [
    ['Nigel', 'I say. Beaten to the tree and never got it back.'],
    ['Nigel', 'The i8 is yours until she is done with you. She is waiting at the far end.'],
  ], unlock: I, lose: [['Nigel', 'Splendid effort. The arithmetic was against you. Only just, mind.']] },

  { title: 'Vee', car: I, rival: 'vee', rivalCar: I, intro: [
    ['', 'No music. No crowd. One other i8, and a woman leaning on it.'],
    ['Vee', 'Your uncle beat me once. Once. He never gave me the rematch.'],
    { choice: [
      ['So this is the rematch.', 'It is as close as I will get.'],
      ['He told me never to race what I cannot lose.', 'Good. Then what are you willing to lose tonight?'],
      ['I am not him.', 'No. He talked less.'],
    ] },
    ['Vee', 'Same car. Same road. I do not miss shifts. Do you?'],
  ], win: [
    ['Vee', '...There it is. He left like that.'],
    ['Vee', 'The top rung is yours. Somebody new will pull in tomorrow. Be kinder to them than I was.'],
  ], lose: [['Vee', 'Not yet. Again.']] },
];
