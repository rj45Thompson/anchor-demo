// Who gets sliced. Every one of them is made up. Looks for art.js, words for the screen; the rules are in core.js.
export const CAST = {
  steve: { name: 'Synergy Steve', title: 'VP of Alignment', skin: '#f1c3a0', hair: '#5b3418', style: 'swoop', top: '#2f4a6b', shirt: '#dfe8f2', tie: null, pants: '#c3a878', acc: ['headset', 'vest'], mouth: 'grin',
    words: ["Let's circle back on thi-", "I'll take this offline", 'This is a misalignment!', 'Ping me in the afterlife', 'Great bandwidth on that swing'] },
  micro: { name: 'The Micromanager', title: 'Director of Your Elbows', skin: '#e9b48f', hair: '#222', style: 'comb', top: '#7d8b3c', shirt: '#f4f0d8', tie: '#8a1f1f', pants: '#4a4a3b', acc: ['glasses', 'moustache'], mouth: 'smirk',
    words: ["You're slicing it wrong", 'Did you log that cut?', 'CC me on this', 'Where is your form?', 'I want a status update'] },
  mini: { name: 'Micromanager (minor)', title: '', skin: '#e9b48f', hair: '#222', style: 'comb', top: '#7d8b3c', shirt: '#f4f0d8', tie: '#8a1f1f', pants: '#4a4a3b', acc: ['glasses', 'moustache'], mouth: 'o',
    words: ['there are more of me', 'noted', 'escalating', 'per my last'] },
  karl: { name: 'HR Karl', title: 'Human Resources', skin: '#f6d0b5', hair: '#b9862f', style: 'buzz', top: '#8d6aa0', shirt: '#fff', tie: '#e8c547', pants: '#3d3d55', acc: ['clipboard'], mouth: 'flat',
    words: ['This is going in your file', 'Was this consensual?', 'We are a family here', 'Please complete an exit survey', 'I am formally uncomfortable'] },
  rebecca: { name: 'Reply-All Rebecca', title: 'Communications', skin: '#c88a5e', hair: '#1d1210', style: 'bun', top: '#d1495b', shirt: '#ffe9ec', tie: null, pants: '#2b2b33', acc: ['phone', 'earrings'], mouth: 'shout',
    words: ['Please remove me from this thread', 'REPLY ALL: ow', 'Adding everyone for visibility', 'Unsubscribe', 'Sent from my other half'] },
  brad: { name: 'Brad from Finance', title: 'Cost Optimizer', skin: '#eab08a', hair: '#d9b44a', style: 'spiky', top: '#1f6b52', shirt: '#eef7f2', tie: '#d4af37', pants: '#22303a', acc: ['shades'], mouth: 'smirk',
    words: ["This wasn't in the budget", 'Can we amortize my torso?', 'Bro, my equity', 'I vest in March', 'Write me off'] },
  pam: { name: 'Pizza Party Pam', title: 'Morale Officer', skin: '#f3c9ae', hair: '#b5532a', style: 'bob', top: '#e98a15', shirt: '#fff3da', tie: null, pants: '#5a4636', acc: ['pizza', 'earrings'], mouth: 'grin',
    words: ['But I ordered pizza!', 'It was instead of a raise', 'One slice per person!', 'Ironic', 'There is cake in the breakroom'] },
  chad: { name: 'Crypto Chad', title: 'Head of Web7', skin: '#d99a6c', hair: '#111', style: 'fade', top: '#3b2d6e', shirt: '#111', tie: null, pants: '#666', acc: ['chain', 'cap'], mouth: 'shout',
    words: ['I am buying this dip', 'Forking myself', 'This is good for the coin', 'Decentralized!', 'Few understand'] },
  intern: { name: 'Timmy the Intern', title: 'Unpaid', skin: '#f5caa8', hair: '#8a5a2b', style: 'mop', top: '#9fc4e8', shirt: '#fff', tie: null, pants: '#8a7a5c', acc: ['coffees', 'lanyard'], mouth: 'o',
    words: ["I'm not even paid!", 'I brought your coffee...', 'My mom was so proud', 'I needed the credits', 'Is this college credit?'] },
  dog: { name: 'Biscuit', title: 'Chief Good Boy', dog: true,
    words: ['boof?', 'i was a good employee', 'monster.', '...bork'] },
  vibes: { name: 'Tiffany Alignment', title: 'SVP of Vibes', skin: '#f0b9a0', hair: '#d63a7a', style: 'bob', top: '#22b3a6', shirt: '#fff', tie: null, pants: '#2a2a3a', acc: ['headset', 'earrings'], mouth: 'shout',
    words: ['The vibes... are off'], taunt: 'I am sensing resistance.' },
  consult: { name: 'Dirk Deliverables', title: 'External Consultant, $900/hr', skin: '#e3a985', hair: '#9aa3ad', style: 'swoop', top: '#39414f', shirt: '#cfe0f5', tie: '#c4452f', pants: '#2a303b', acc: ['glasses', 'phone'], mouth: 'smirk',
    words: ['I recommend... fewer of me'], taunt: 'Have you considered firing yourself?' },
  cfo: { name: 'Gordon Clawback', title: 'Chief Financial Officer', skin: '#eab59a', hair: '#777', style: 'bald', top: '#4b1f24', shirt: '#f3ead9', tie: '#d4af37', pants: '#27181a', acc: ['monocle', 'moustache'], mouth: 'shout',
    words: ['Depreciating... rapidly'], taunt: 'Your bonus was a clerical error.' },
  ceo: { name: 'Maximilian Goldenparachute III', title: 'Chief Executive Officer', skin: '#f2a878', hair: '#f4d35e', style: 'swoop', top: '#141414', shirt: '#fff', tie: '#e0112b', pants: '#141414', acc: ['crown', 'chain', 'parachute'], mouth: 'grin',
    words: ['Tell the board... I want a bigger bonus'], taunt: 'We are all going to have to make sacrifices. You first.' },
};

// what the quarter bosses say while you work on them
export const TAUNTS = {
  vibes: ['Your energy is very Q3', 'Smile more while you murder', 'Let us hold space for this', 'I am noticing some friction', 'This could have been an email'],
  consult: ['I will need a bigger invoice', 'Slide 4 predicted this', 'Have you tried offshoring the knife?', 'That cut was not scalable', 'I bill in six minute increments'],
  cfo: ['That swing is not tax deductible', 'I am capitalizing this injury', 'Your arms are a cost center', 'Do you know what blood costs now?', 'Deny. Delay. Depreciate.'],
  ceo: ['I will still get my bonus', 'We are all making sacrifices', 'I started with nothing but a small emerald empire', 'You will never work in this torso again', 'Is this about the yacht?', 'I feel terrible. About the share price'],
};

// what the ones you must not touch say on the way up
export const PLEAS = {
  intern: ['I am just shadowing!', 'Please, I have four roommates', 'Not me, not me, not me', 'I only do the coffee', 'I have an exam on Thursday'],
  dog: ['boof', 'i am doing my best', 'hello friend', 'is this agile?'],
};

// what falls out of them
export const INNARDS = {
  steve: ['SYNERGY', 'KPI', 'BANDWIDTH', 'ALIGNMENT'],
  micro: ['FORM 27B', 'CC', 'STATUS?', 'DRAFT v9'],
  mini: ['cc', 'fyi', 'eod'],
  karl: ['POLICY', 'WRITE-UP', 'NDA', 'PIP'],
  rebecca: ['RE: RE: RE:', '@everyone', 'FWD', '+1'],
  brad: ['EBITDA', '$$$', 'ROI', 'EQUITY'],
  pam: ['PEPPERONI', 'MORALE', 'RAFFLE'],
  chad: ['HODL', 'NFT', 'WAGMI', '-99%'],
  intern: ['COLLEGE CREDIT', 'HOPE', 'DREAMS'],
  dog: [],
  vibes: ['VIBES', 'MINDFULNESS', 'WELLNESS', 'CRYSTALS'],
  consult: ['INVOICE', 'DECK', 'LEVERAGE', 'FRAMEWORK'],
  cfo: ['DIVIDENDS', 'OFFSHORE', '$$$', 'AUDIT'],
  ceo: ['BONUS', 'YACHT', 'STOCK', 'THIRD YACHT', 'ALIBI'],
};
