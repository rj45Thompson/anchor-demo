// story.js - the story as data (USE_CASES.md UC-DS). Pure: no DOM, so story.test.mjs reads it in node.
export const CARS = {                                   // UC-DS DS-R2: the clean models with turning wheels
  tripo_muscle: { short: 'Muscle', img: 'img/muscle.webp' },
  tripo_hotrod: { short: 'Hot Rod', img: 'img/hotrod.webp' },
  tripo_import: { short: 'Tuner', img: 'img/import.webp' },
  tripo_supercar: { short: 'Supercar', img: 'img/supercar.webp' },
  tripo_muscle_red: { short: 'Red Muscle', img: 'img/muscle.webp' },
  tripo_hotrod_teal: { short: 'Teal Hot Rod', img: 'img/hotrod.webp' },
};
const G = 'tripo_muscle', W = 'tripo_hotrod', I = 'tripo_hotrod';

// say: [speaker, line]. 'you' is the player, '' the narrator. choice: replies, each with the rival's answer.
export const CHAPTERS = [
  { title: 'The Night Lot', car: G, rival: 'marge', rivalCar: G, intro: [
    ['', 'Edmonton, a little after midnight. The dealer has locked up. The strip behind the lot has not.'],
    ['', 'Your uncle left you a red Muscle and one rule: never race for money you cannot lose.'],
    ['Marge', 'New face. Nice car. Too nice for someone who parks it like that.'],
    ['Marge', "Nobody climbs this ladder without going past me first. Five of us. You're talking to the bottom."],
    { choice: [
      ['I just want to learn.', 'Then learn this: watch the tree, not me.'],
      ["Bottom rung? I won't be long.", "Oh, I like you. I'll like you less at the line."],
      ["Who's at the top?", "Vee. Don't ask to meet her. Earn it."],
    ] },
    ['Marge', 'Three ambers, then green. Leave on the green. Early is a red light and you go home.'],
  ], win: [
    ['Marge', 'Well. Look at you. Clean off the line.'],
    ['Marge', "Dez will want a look at you now. Dez doesn't do clean."],
  ], lose: [['Marge', 'You waited to be sure it was green. It was. It had been for a while.']] },

  { title: 'Mirror Match', car: G, rival: 'dez', rivalCar: G, intro: [
    ['', 'Another Muscle rolls up beside yours. Same paint. Same wheels.'],
    ['Dez', "Same car. So when you lose, you can't blame the car."],
    { choice: [
      ['Then it comes down to the driver.', "It always does. That's your problem."],
      ['You bought a Muscle to make a point?', 'I bought it to make this point. Line up.'],
    ] },
    ['Dez', 'Shift when the light says, not when the engine screams. Unless you want to watch me shift.'],
  ], win: [
    ['Dez', 'No. No, run that back in your head. That was luck.'],
    ['Dez', "...It wasn't luck. Take the Hot Rod. I can't look at it tonight."],
  ], unlock: W, lose: [['Dez', 'Same car. Told you.']] },

  { title: 'Heavy Metal', car: W, rival: 'lou', rivalCar: W, intro: [
    ['', 'The Hot Rod has more shove than you are used to. The rear tyres let you know.'],
    ['Big Lou', 'Dez gave you the Hot Rod? Dez is soft. I have one too, and mine has never been given away.'],
    { choice: [
      ['Mine neither, from tonight.', 'Ha! A speech. I eat speeches.'],
      ['How long have you held this rung?', 'Since before the strip had lights. We used phone torches.'],
    ] },
    ['Big Lou', 'Two and a half tonnes, kid. Launch it gently or it just sits there smoking.'],
  ], win: [
    ['Big Lou', "You didn't light them up. You listened. I hate that you listened."],
    ['Big Lou', "Nigel drives something quicker than yours. Don't be quick. Be first."],
  ], lose: [['Big Lou', 'All that noise and no movement. Again, when your tyres have cooled.']] },

  { title: 'The Quicker Car', car: W, rival: 'nigel', rivalCar: I, intro: [
    ['', 'A yellow Hot Rod idles without a sound. The driver is drinking tea from a flask.'],
    ['Nigel', 'On paper I am a quarter of a second quicker than you. I do enjoy paper.'],
    { choice: [
      ['Paper does not have to react.', 'Neither do I, much. It is rather the flaw in my game.'],
      ['Then why race me at all?', 'Because Vee asked how you drive. I said I would find out.'],
    ] },
    ['Nigel', 'Shall we? I leave at my leisure. I suggest you do not.'],
  ], win: [
    ['Nigel', 'I say. Beaten to the tree and never got it back.'],
    ['Nigel', 'The Hot Rod is yours until she is done with you. She is waiting at the far end.'],
  ], unlock: I, lose: [['Nigel', 'Splendid effort. The arithmetic was against you. Only just, mind.']] },

  { title: 'Vee', car: I, rival: 'vee', rivalCar: I, intro: [
    ['', 'No music. No crowd. One other Hot Rod, and a woman leaning on it.'],
    ['Vee', 'Your uncle beat me once. Once. He never gave me the rematch.'],
    { choice: [
      ['So this is the rematch.', "It's as close as I'll get."],
      ["He told me never to race what I can't lose.", 'Good. Then what are you willing to lose tonight?'],
      ["I'm not him.", 'No. He talked less.'],
    ] },
    ['Vee', "Same car. Same road. I don't miss shifts. Do you?"],
  ], win: [
    ['Vee', '...There it is. He left like that.'],
    ['Vee', 'The top rung is yours. Somebody new will pull in tomorrow. Be kinder to them than I was.'],
  ], lose: [['Vee', 'Not yet. Again.']] },
];
