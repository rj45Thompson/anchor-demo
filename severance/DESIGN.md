# SEVERANCE PACKAGE

Terrible bosses fly up at you and you chop them apart. A phone or laptop camera watches you and your arms are the blades; a mouse or a finger works too.

## Rules
- A boss who falls off the screen unsliced is a strike. So is slicing Timmy the Intern or Biscuit the office dog, and so is a stapler to the face.
- Three strikes and you have been let go. Beating a quarter boss shreds one strike.
- A year is four quarters. Each ends in a boss who takes many cuts: Tiffany Alignment, Dirk Deliverables, Gordon Clawback, Maximilian Goldenparachute III. After Q4 the next year is faster.
- Several kills in one swing are a combo and pay extra.
- Staplers fly at where your head was when they were thrown. Move your head off the mark before they land. Later bosses throw volleys, get angrier at half health, and two of them hide behind someone you must not cut.
- After Q4 you can retire or work another year.
- Gore: bodies split along the swing, pieces can be cut again, limbs, geysers, splatter on the lens, a pool on the floor, and words fall out of people. Biscuit is never shown hurt. Blood off turns all of it into paperwork.

## Ways to play
- Laptop webcam, phone propped up (front camera), or mouse/finger. All three are the same page.
- Phone as the camera with the game on another screen is not in yet: the PhonePad relay accepts phone sockets only from its own address (`allowedPhone` in its `rules.js`; checked against the deployed relay, a phone socket from github.io gets 403). Until then, screen mirroring from a propped phone puts it on a TV.

## Files
- `js/core.js` rules, no DOM (tested in Node)
- `js/cast.js` who the bosses are and what they say
- `js/art.js` every picture, drawn with canvas paths
- `js/gore.js` blood, splitting bodies, limbs, paperwork
- `js/main.js` the page: loop, drawing, screens, mouse and touch
- `js/body.js` pose landmarks to blades and a head, no DOM (tested in Node)
- `js/pose.js` the camera and MediaPipe Pose Landmarker (Google, Apache 2.0, loaded from jsDelivr when the player turns the camera on)
- `js/bodymode.js` calibration and the letter openers in your hands
- `ui/` button plates, panel and logo, drawn by `tools/make-ui.mjs`

## Tests
- `node severance/tests/rules.test.mjs`
- `node severance/tests/play.browser.mjs <screenshot folder>` (headless system Chrome)
- `node severance/tools/make-person.mjs <person.mjpeg>` then `node severance/tests/body.browser.mjs <person.mjpeg> <screenshot folder>` (the real tracker, a fake camera filming a rigged character who raises and swings both arms)
