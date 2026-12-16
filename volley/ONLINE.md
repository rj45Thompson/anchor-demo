# Online 2v2: how it works

## What the other games in the arcade do
- **Juke Box Legend** turns phones into controllers for one screen, through our `phonepad-relay` Cloudflare worker (QR code + 4-letter code),
  with a WebRTC channel for the guitar. Right for "several people, one TV". Not for two people in two places.
- **Suds & Thunder** does two people in two places with no server of ours: Trystero finds the other browser over public relays and connects
  the two by WebRTC. The host's browser runs the game; the guest sends what they press and draws what the host sends back. A
  `BroadcastChannel` stands in for the network in its tests (`?net=local`, localhost only).

## What Saltwater Slam uses
The Suds & Thunder shape. It fits this game exactly: `core.js` is already a pure simulation that takes inputs per seat.

- **Transport:** Trystero 0.26 (WebRTC), loaded only when someone opens PLAY WITH A FRIEND. Nothing to deploy.
- **Who simulates:** the host, always. The guest never steps the match.
- **Messages:** guest to host `{mx, mz, a, b}` every frame it changes or presses; host to guest a snapshot about 30 times a second
  (score, phase, ball, four players) plus the events since the last one, so the guest plays the same sounds and call-outs.
- **Room code flow:** PLAY > PLAY WITH A FRIEND > HOST shows a 4-letter code. The friend picks JOIN, types it, and the match starts.
- **If someone leaves:** the guest's kid goes back to the computer and the host plays on; if the host leaves, the guest is told.

## Steps
1. This document.
2. Co-op: host is seat 0, the friend is seat 1 (your teammate). Tested with two headless pages in `tests/online.py`.
3. Versus by room code (guest takes seat 2), and four players: up to three guests in one room, one kid and one input each; the host presses START. All in `tests/online.py`.

## Known limits
- Public relays can be slow to pair (a few seconds) and some strict networks block WebRTC without a TURN server.
- The guest sees their own kid move one round trip late. If that feels bad on real phones, predict the guest's own kid locally.
