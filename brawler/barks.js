// What the street says. Each kind has lines for three moments: before a blow (taunt), when hit (pain) and going down (ko). A shuffled bag
// per kind and moment hands them out, so a line never comes back until the rest have been heard, and never twice in a row.
export const BARKS = {
  pigeon: {
    taunt: ['Docks belong to us.', 'You lost, pal.', 'Wrong street, wrong night.', 'Nice gloves. Mine now.', 'Hey, hey, over here.', 'Five on one, you know.', 'Pay the toll.', 'Go home, tourist.', 'Say hi to the water.', 'I bite.', 'Big talk, small girl.', 'Boss says hello.'],
    pain: ['Ow, my ribs!', 'Hey, not the face!', 'That one counted.', 'Okay, okay!', 'Cheap shot!', 'Ugh.', 'I felt that in my teeth.', 'Not fair!'],
    ko: ['This is not over.', 'They will come for you.', 'You should have stayed home.', 'Walk away while you can.', 'Docks belong to us.', 'Tell my mum I was brave.', 'I want my coat back.', 'Worth it.', 'Nobody saw that.', 'Ow.'],
  },
  baker: {
    taunt: ['Fresh from the block.', 'You will not like the cleaver.', 'Meat Row, meet your end.', 'I have carved bigger.', 'Hold still.', 'Mother Iron sends regards.', 'Tender, are we?', 'Hands off the counter.', 'I do this all day.', 'Slow and steady.', 'Come here, little cut.', 'Closed for you.'],
    pain: ['Hmph.', 'You hit hard.', 'Mind the apron.', 'That bruises.', 'Rude.', 'Again, I dare you.', 'Hnnh!', 'My shift is not over.'],
    ko: ['She will hear about this.', 'You hit hard.', 'Meat Row never forgets.', 'Stay off this street.', 'Next time, bring more.', 'Tell Mother Iron I tried.', 'Lights out.', 'My knees.', 'Take the pork, take it all.', 'Nobody tips anymore.'],
  },
  karate: {
    taunt: ['Mr Starch pays for worse.', 'Noted.', 'You are on the list.', 'This will be brief.', 'Please stand still.', 'I was trained for this.', 'Nothing personal.', 'Eyes forward.', 'You are being audited.', 'Ledger Row is closed.', 'Procedure, then pain.', 'Do not make it messy.'],
    pain: ['Adequate.', 'A clean hit.', 'Hm.', 'Logged.', 'Interesting.', 'You will regret that.', 'Again.', 'Sloppy of me.'],
    ko: ['You have made a mistake.', 'Mr Starch pays for worse.', 'Noted.', 'There are more of us.', 'You cannot reach the top.', 'Invoice sent.', 'Please file a complaint.', 'I resign.', 'That was off the record.', 'Ow, professionally.'],
  },
  presser: {
    taunt: ['He is waiting for you.', 'Turn around.', 'Last warning.', 'This is the way out. Down.', 'Starch Tower, no visitors.', 'I press hard.', 'You are late.', 'Take the stairs. Not mine.', 'Ten floors of us.', 'Nobody climbs this tower.', 'Smile for the camera.', 'Get her out of my sight, boss said.'],
    pain: ['Not bad.', 'Harder than I thought.', 'Keep going, kid.', 'Pressure works both ways.', 'Gah!', 'Mind the suit.', 'That is coming out of your pay.', 'Okay.'],
    ko: ['He is waiting for you.', 'Turn around.', 'You will not leave the tower.', 'I did my job.', 'It only gets worse.', 'Tell Starch I held the door.', 'Overtime.', 'I want a transfer.', 'My back.', 'Floor nine, going down.'],
  },
  bigcoo: {
    taunt: ['Take the docks. You cannot keep them.', 'I built these cranes.', 'Come on, little one.', 'Every ship pays me.', 'You swing like a gull.', 'The water is deep.', 'Cole does not fall.', 'Try the left side.', 'I have a van and a long memory.', 'Nobody leaves my pier.', 'Go on, hit me.', 'The tide is mine.'],
    pain: ['Ha! Again!', 'You can hit.', 'Hm, now we dance.', 'Cole feels that.', 'Lucky.', 'Ugh, my pier.', 'More!', 'Heh.'],
    ko: ['Take the docks. You cannot keep them.', 'Ask the Butcher.', 'The van went east.', 'Mind the water on the way out.', 'Fair fight. Almost.', 'Meat Row is meaner than me.'],
  },
  crumb: {
    taunt: ['Nana raised you well.', 'Sit. Eat. Then bleed.', 'I knead and I cut.', 'You smell like bread, child.', 'My cold room is waiting.', 'Fresh wounds, fresh bread.', 'Slap, fold, repeat.', 'I know every recipe for pain.', 'Come, taste.', 'Iron does not bend.', 'Nobody leaves hungry.', 'The oven is hot.'],
    pain: ['Hah!', 'Careful, dear.', 'You will pay for that.', 'The dough fights back.', 'Mm, spicy.', 'Ow, you brute.', 'Again, again.', 'Rolling pin ready.'],
    ko: ['Nana raised you well.', 'Tell the Auditor I kept the books.', 'She was in the cold room. Warm now.', 'Take the pass. Take it.', 'My ovens will outlast you.', 'Eat something, child.'],
  },
  auditor: {
    taunt: ['Then the debt is yours.', 'Your balance is overdue.', 'Everything is accounted for.', 'We will settle this.', 'Interest accrues.', 'Sign here.', 'The numbers do not lie.', 'You are a liability.', 'Please hold.', 'Your name is on the list.', 'Zero tolerance.', 'Debit, credit, defeat.'],
    pain: ['A discrepancy.', 'Hm, a write-off.', 'That will be itemised.', 'Entry noted.', 'Unplanned expense.', 'Impressive. Costly.', 'Reconcile that.', 'Ah.'],
    ko: ['Then the debt is yours.', 'The list says top floor.', 'Balance... forward.', 'Audit complete.', 'Wren is above. Pay up.', 'Close the books.'],
  },
  starch: {
    taunt: ['This city will make another me.', 'You burned nothing. I burned everything.', 'Do you know what a block costs?', 'I am Starch. I do not fold.', 'Come closer, child.', 'You climbed all this way.', 'I like a loud fight.', 'Look at the skyline. Mine.', 'Wren is a good girl.', 'Say it: I am sorry.', 'Nobody saves anybody.', 'Kneel.'],
    pain: ['Good.', 'You surprise me.', 'Marks the coat.', 'Ah, there it is.', 'Do that again.', 'My own tower fights me.', 'Enough!', 'Hm.'],
    ko: ['This city will make another me.', 'Take her. Take the block.', 'It was only a building.', 'Check the top floor.', 'Another will come.'],
  },
};
// what the Enforcer and the Butcher say on the first street, where there is no tower and no Meat Row yet
export const FIRST_BARKS = {
  presser: {
    taunt: ['Starch owns this block.', 'Rent is due.', 'Go on. Hit me.', 'You will not get through.', 'Is that all you have?', 'I can stand here all night.', 'Last warning.'],
    ko: ['I did my job.', 'Mr Starch will hear of this.', 'It only gets worse.', 'I want a transfer.', 'My back.', 'Fine. Keep the block.'],
  },
  baker: {
    taunt: ['Hold still.', 'One is enough.', 'Hands up will not help you.', 'I have carved bigger.', 'Slow and steady.', 'Here it comes.'],
    ko: ['You hit hard.', 'Next time, bring more.', 'Lights out.', 'My knees.', 'You would not stand still.'],
  },
};
// names for the gang: each one fought is somebody
export const NAMES = {
  pigeon: ['Pidge', 'Moth', 'Hook', 'Nib', 'Sprat', 'Tuck', 'Gull', 'Ratchet', 'Mudge', 'Skip'],
  baker: ['Chopper', 'Suet', 'Brisket', 'Sausage Sal', 'Gristle', 'Lard', 'Hock', 'Marrow', 'Tallow'],
  karate: ['Mr Vane', 'Mr Pike', 'Mr Rook', 'Ms Crane', 'Mr Finch', 'Mr Slate', 'Ms Voss', 'Mr Dray'],
  presser: ['Dutch', 'Ox', 'Rafe', 'Gunnar', 'Bale', 'Torque', 'Vice', 'Crank'],
};
const last = new Map();
// the next line for (kind, moment): a shuffled bag, never the line just said
export function pick(g, kind, moment, rnd = Math.random) {
  const first = g.area === 'spin' && FIRST_BARKS[kind]?.[moment], list = first || BARKS[kind]?.[moment]; if (!list) return null;
  g.bags ||= {}; const key = (first ? 'first:' : '') + kind + ':' + moment; let bag = g.bags[key];
  if (!bag || !bag.length) {
    bag = list.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    if (bag.length > 1 && bag[bag.length - 1] === g.lastBark?.[key]) bag.unshift(bag.pop());
    g.bags[key] = bag;
  }
  const i = bag.pop(); (g.lastBark ||= {})[key] = i; return list[i];
}
export function nameFor(g, kind) {
  const n = NAMES[kind]; if (!n) return null;
  g.nameCount ||= {}; const c = g.nameCount[kind] = (g.nameCount[kind] || 0) + 1; return n[(c - 1) % n.length];
}
