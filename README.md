# Swell Seeker

Pixel-art surfing prototype for the browser (Android first). Milestone 1 of a surfing exploration RPG: the wave and the surfing only.

Play: https://jamesnicholson.github.io/swell-seeker/

    npm install
    node build.mjs --serve   # http://localhost:5195, rebuilds on every refresh
    node build.mjs           # dist/index.html, one self-contained file
    npm run deploy           # build and put it on the live site (gh-pages branch); open pages pick it up by themselves (src/fresh.js)
    npm test                 # bots play the game through the real inputs

## Controls
| | Touch | Keyboard |
|---|---|---|
| Steer / paddle | swipe or drag anywhere | arrows or WASD |
| Paddle harder in the water, pop up on the wave, pump while riding | tap anywhere | Space or J |
| Power turn: hold to load, let go at the lip (or at the bottom for speed) | tap, then press again and hold; or hold a second finger | hold Space or J |
| Stall for the barrel, hand in the wall inside it, walk to the nose | press and hold still; steering ends it | Shift or K |
| Grab in the air | tap, or hold as long as you like | Shift or K |
| Let a wave go and duck under it | swipe down | Shift or K |
| Bail out of an air, over the back | tap twice | Space or J |
| Pause, restart, slow-mo, debug, dev panel, mute | top right; on a phone, pausing opens a menu with sound, music, tips, vibration, heats, full screen and turn, either way up | P, R, T, B, Tab, M |

Catching: paddle to the buoy, keep paddling as the wave arrives (swipes, taps or both), then press as the bubble
fills to the brim. A perfect pop-up is the fastest drop; early, late or no press still gets you up, but slower.

On a phone: swipe or drag anywhere to steer, tap anywhere to paddle, pop up, pump, or grab in the air. There are no buttons. Upright and sideways are both framed for play: turn the phone, or tap TURN if rotation is locked.

The stick points where the board should go. Let go and the surfer trims on their own.
The first bottom turn: after the pop-up the surfer rides the drop to the bottom, then leans into one long arc back up. Steer to start it sooner.
Leaving the page mid-ride (a call, a message) pauses the game.

The weather changes by itself as you surf. The dev panel (Tab, or DEV PANEL in the pause menu) can hold any one: Weather, next to Time of day.
Weight: the stick is read from the board's point of view. In the drop, pull up to sit back and keep the nose clear; straight down buries it. While riding, a harder push leans harder, a softer one draws a longer turn that keeps its speed. When the nose is going under the surfer says so. Android phones feel it too; where the browser cannot vibrate there is a soft knock instead.

Kinds of wave: Classic, Big waves, Small waves, Messy onshore, No barrels (a soft, spilling cruiser), Closeouts, Point break, Barrel reef (a slab), and four more that each play their own way. Beach break is an A-frame, a triangle with one high point and a shoulder falling away on each side: it breaks at the point first and peels both ways, and the side of the peak you paddle to is the way you ride. Shore dump heaves onto the sand: a short fast barrel, then out over the top. Double-up is two waves, one climbing onto the other: you see two crests come in, then a wall with a step in the middle of it, which jumps up and throws. Ride down off the step for a step drop. Surge hardly breaks: it lifts and sinks, and a pump on the lift is worth far more.
Leaving a wave: stall, then go up and over the back (hold still for a moment, then pull straight up). Once CLOSEOUT is called, going up is enough.
Caught in the foam: it drags you back and pulls you under, and steering will not save you. Tap fast, anywhere, to fill the bubble and burst back out to the clean face; stop and it empties. Going under ends your run of tricks, and each escape on a wave is worth less than the last. Bigger waves pull harder, and so does every time after the first. Once the closeout is called there is no face left, so breaking free takes you out over the back.
In the barrel: let go to drift deeper, point down the line to hold, pump to drive out. It is never still: the wall sucks you up toward the lip, then the ceiling presses you down, so keep steering back to the middle (water running up the wall or raining off the ceiling shows which way). The space closes in the longer you stay. There is a sweet spot, mid-face and clear of the foam ball: the water off the tail runs white in it and turns coral when you leave it, and the surfer says which way you have strayed. Too high and you go over the falls, too low and the lip lands on you, too deep and it swallows you, unless you pump back out: BACK FROM THE DEEP, the best trick in there.
Deeper pays more but the line gets tighter, and the tube spits: be near the mouth when it does and it fires you out.
Flow builds beside the curl and with linked moves, and drains on the shoulder. Full means more speed, spray and sound.
Waves come in sets of three. The bars top left show this one and the two behind it; bigger waves score more.
A heat is three minutes, best two waves count. Tap 3 MIN HEAT while waiting in the water.
Turns you wind up (tap, then hold): let go at the lip for a power hit, or mid-face in a turn for a layback. Pull back as you let go and the fins slide instead: a tailslide at the lip, a surface 360 on the face. On No barrels you ride a longboard: cutbacks are drop-knee turns, hold still to walk to the nose (hang five, then hang ten), and tap then keep holding to lie down in a coffin ride.

Backdoor (Beach break): take off beside the peak, then pull straight back toward it. You turn and go the other way, under the peak as it throws. Hold the middle and pump to come out the far side. In a barrel with your back to the wave, a hand in the wall makes it a pig-dog.

Spins and flips have names: forward is an air reverse, all the way round backward is an alley-oop (grab it for a kerrupt flip), and a diagonal swipe is a rodeo flip (reach for both rails for a sushi roll).

In the air: a real air is popped. Pump for speed, pull up the face, and lift your thumb (or tap) just as the board meets the lip. Well timed, how high you go depends on how fast you hit it, up to about seven metres. Hold on through the lip and it is only a hop, worth nothing; let go too soon or too late and it throws the board crooked, and you have to nudge it straight before you land. Dragging down at the top is still just a turn. Left/right spins, up/down flips. The board has to come down pointing along the wave: sideways, nose first, tail first or upside down is a wipeout, and the further you fall the straighter it must be. Let go of the stick and the grab in good time (half a second is safe for a spin, a little more for a flip) and the surfer brings it round, as long as it is nearly there; a spin or flip stopped half way stays half way: a fine thread of water off the tail runs white when it will stick and breaks up coral when it will not (they shout too), and the band drops back in as you land. Still holding on, or still spinning, and you wipe out. Tap twice (space) up there to fly out over the back and paddle for another; it pays less than riding it out. At the lip, one big hit is always fine, but hit after hit without settling and it throws you. `cfg.ride.risk` scales all this, 0 = off. Grab with the stick up = superman, down = tail, back = method, otherwise indy.

## How it fits together
- `src/config.js` every tunable; the dev panel is generated from it
- `WAVES` in `src/config.js` the kinds of wave: sections, feel, board, framing, look and goal. `SECTIONS` is what a stretch of wave can be
- `src/surfer/goal.js` what each wave asks for, three stars. `src/render/looks.js` places and the clock: 24 h of sky, sun, moon and light
- `src/render/weather.js` the weather: seven skies, what each place gets, and how one drifts into the next. Looks and sound only, the waves never read it. Clouds, coast and sail are banks at different distances in `SKY_FS`, so they slide by at different speeds
- `src/surfer/weight.js` where the surfer's weight is, where it should be, the nose and the grip of the rail (`cfg.ride.weight`, 0 = off; `cfg.ride.assist`). `src/ui/haptics.js` turns it into vibration (`cfg.touch.haptics`)
- `src/surfer/soup.js` the fight to get out of the foam (`cfg.ride.foam`, 0 = off)
- `src/surfer/flow.js` the flow meter. `src/session.js` heats. The Ride sliders (`cfg.ride`: flow, power, tube, sets) scale each feature; at 0 the riding is exactly as it was without them
- `src/wave/profile.js` cross-section keyframes, by a section's age since its lip pitched
- `src/render/track.js` the line the board cuts in the water; `actor.js` `contact()` is where the board meets the wave
- `src/wave/wave.js` the wave's life: peel, sections, closeout; builds the mesh and answers physics queries
- `src/surfer/stance.js` how the body moves on its feet: springs pushed by the ride (eyes, then front arm and chest, then hips, back arm last). `afloat.js` is the same for sitting, paddling and the moves between. `grab.js` is the four air grabs. `fall.js` is wipeouts (four kinds, picked by what went wrong) and climbing back on. `pose.js` ties them together and holds the set pieces, like nose riding. None of it is read by the physics
- `src/surfer/` movement and state machine, trick names and combos, poses. No DOM or drawing
- Upright has its own layout (`Hud.upright`): everything to read sits in the sky, the lower third is for thumbs. Add the page to the Home Screen on an iPhone, or pick FULL SCREEN on Android, to lose the browser bars
- `src/render/camera.js` the view: where it sits in each phase, the upright swing between the curl and the wave ahead, and the safe zone that keeps the surfer in the picture. Sliders in `cfg.camera`: swing (0 = always look back at the curl) and react (speed, flow, power hits)
- `src/render/` WebGL shaders, spray, surfer rasteriser. `src/ui/` touch, dev panel, `voice.js` what the surfer says and when (one bubble at a time, tips taught twice, everything up long enough to read), `hud.js` how it looks, sound (`audio.js` the sea and the moves, `music.js` the band: a tune for each wave, written as it plays and mixed to the ride)

The renderer and the physics read the same wave object, so the collision surface is what you see.
