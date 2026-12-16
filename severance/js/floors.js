// The tower, floor by floor. Data only: core.js plays it, world.js builds it.
//
// `path` is the walk, one letter per 4 m: F forward, L and R turn that way and step.
// `beats` happen at a distance (metres) along the walk. A beat is a fight (`fight`) or a scare (`scare`).
// In a fight, each monster has: kind, from (where it comes out), after (seconds into the fight), reach (seconds it
// takes to get to you once it has jumped out).

const m = (kind, from, after, reach, extra = {}) => ({ kind, from, after, reach, ...extra });

export const KINDS = {
  temp:    { name: 'Temp', model: 'buyer', hp: 3, height: 1.78, words: ['is this... billable', 'i was temp to perm', 'did i get the job', 'my badge still works'] },
  rebecca: { name: 'Reply-All Rebecca', model: 'sidekick', hp: 3, height: 1.7, words: ['please remove me from this thread', 'adding everyone', 'per my last email', 'unsubscribe'] },
  manager: { name: 'Middle Manager', model: 'docfee', hp: 4, height: 1.82, words: ['got a minute?', "let's circle back", 'quick sync', 'that could have been an email'] },
  auditor: { name: 'The Auditor', model: 'bookie', hp: 4, height: 1.86, words: ['this does not reconcile', 'receipts', 'write me off', 'you are a liability'] },
  karl:    { name: 'HR KARL', model: 'docfee', boss: true, hp: 26, height: 2.25, eyes: 0xff2a12, words: ['this is going in your file'] },
  steve:   { name: 'SYNERGY STEVE', model: 'buyer', boss: true, hp: 34, height: 2.3, eyes: 0x9dff3a, words: ['great... bandwidth'] },
  gordon:  { name: 'GORDON CLAWBACK', model: 'bookie', boss: true, hp: 42, height: 2.4, eyes: 0xffb020, words: ['depreciating... rapidly'] },
  ceo:     { name: 'THE CEO', model: 'docfee', boss: true, hp: 70, height: 2.55, eyes: 0xfff2a0, crown: true, words: ['tell the board... i want my bonus'] },
};

export const FLOORS = [
  {
    number: 13, name: 'HUMAN RESOURCES', path: 'FFFFFRFFFFLFFFFF',
    memo: ['RE: Recent deaths', 'Following last week, staff are reminded that being dead is not grounds for leaving early. Deceased managers will continue to manage.'],
    beats: [
      { at: 3.5, scare: 'breath' },
      { at: 8, fight: [m('temp', 'dark', 0.6, 5.0)] },
      { at: 15, scare: 'door' },
      { at: 18.5, scare: 'eyes' },
      { at: 21, fight: [m('manager', 'door-l', 0.3, 3.8), m('temp', 'dark', 2.4, 4.6)] },
      { at: 30, scare: 'blackout' },
      { at: 35, fight: [m('rebecca', 'side-r', 0.2, 3.1), m('temp', 'door-l', 1.9, 3.6), m('manager', 'dark', 3.6, 4.2)] },
      { at: 46, scare: 'figure' },
      { at: 54, fight: [m('karl', 'dark', 1.4, 5.5)] },
    ],
  },
  {
    number: 27, name: 'SALES', path: 'FFFRFFFFLFFFLFFFFRFFF',
    memo: ['RE: Q4 targets', 'Sales headcount is down 100 percent and morale has never been more stable. Any screaming heard on 27 is motivational.'],
    beats: [
      { at: 5, scare: 'printer' },
      { at: 10, fight: [m('rebecca', 'ceiling', 0.2, 3.0), m('temp', 'dark', 2.2, 4.2)] },
      { at: 20, scare: 'figure' },
      { at: 26, fight: [m('manager', 'door-r', 0.2, 3.2), m('rebecca', 'side-l', 1.4, 2.8), m('temp', 'low', 3.3, 3.0)] },
      { at: 39, scare: 'fakeout' },
      { at: 45, fight: [m('temp', 'low', 0.1, 2.7), m('manager', 'door-l', 1.3, 3.1), m('rebecca', 'ceiling', 3.0, 2.6), m('temp', 'dark', 4.4, 3.5)] },
      { at: 59, scare: 'blackout' },
      { at: 72, fight: [m('steve', 'dark', 1.4, 5.0)] },
    ],
  },
  {
    number: 41, name: 'FINANCE', path: 'FFFLFFFFRFFFRFFFFLFFFF',
    memo: ['RE: Headcount reconciliation', 'We currently have more employees than we have living employees. Finance considers this a rounding error. Do not count them aloud.'],
    beats: [
      { at: 4, scare: 'whisper' },
      { at: 9, fight: [m('auditor', 'side-l', 0.2, 2.9), m('auditor', 'side-r', 1.6, 2.9)] },
      { at: 19, scare: 'printer' },
      { at: 27, fight: [m('manager', 'ceiling', 0.2, 2.6), m('auditor', 'door-r', 1.3, 2.8), m('rebecca', 'low', 2.8, 2.4), m('temp', 'dark', 4.0, 3.2)] },
      { at: 41, scare: 'blackout' },
      { at: 48, fight: [m('rebecca', 'door-l', 0.1, 2.4), m('rebecca', 'door-r', 0.9, 2.4), m('auditor', 'dark', 2.3, 3.0), m('manager', 'low', 3.9, 2.5)] },
      { at: 57, scare: 'fakeout' },
      { at: 62, scare: 'figure' },
      { at: 68, scare: 'eyes' },
      { at: 76, fight: [m('gordon', 'dark', 1.4, 4.6)] },
    ],
  },
  {
    number: 66, name: 'EXECUTIVE', path: 'FFFFRFFFFLFFFFLFFFFRFFFFF',
    memo: ['RE: Your performance review', 'Come up. I have been waiting for you. Bring a pen. You will not need your legs. Warm regards, the CEO.'],
    beats: [
      { at: 5, scare: 'whisper' },
      { at: 11, fight: [m('manager', 'door-l', 0.1, 2.4), m('manager', 'door-r', 1.0, 2.4), m('auditor', 'dark', 2.5, 2.9)] },
      { at: 23, scare: 'fakeout' },
      { at: 31, fight: [m('rebecca', 'ceiling', 0.1, 2.2), m('temp', 'low', 0.9, 2.3), m('auditor', 'side-r', 2.0, 2.4), m('manager', 'side-l', 3.2, 2.4), m('rebecca', 'dark', 4.5, 2.7)] },
      { at: 48, scare: 'blackout' },
      { at: 56, fight: [m('auditor', 'door-l', 0.1, 2.2), m('auditor', 'door-r', 0.8, 2.2), m('manager', 'ceiling', 2.0, 2.2), m('temp', 'low', 3.0, 2.1), m('rebecca', 'dark', 4.2, 2.5)] },
      { at: 66, scare: 'eyes' },
      { at: 72, scare: 'breath' },
      { at: 79, scare: 'blackout' },
      { at: 89, fight: [m('ceo', 'dark', 2.0, 4.5)] },
    ],
  },
];
