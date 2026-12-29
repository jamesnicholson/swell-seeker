# Swell Seeker

Pixel-art surfing prototype for the browser (Android first). Milestone 1 of a surfing exploration RPG: the wave and the surfing only.

Play: https://jamesnicholson.github.io/swell-seeker/

    npm install
    node build.mjs --serve   # http://localhost:5195, rebuilds on every refresh
    node build.mjs           # dist/index.html, one self-contained file
    npm run deploy           # build and put it on the live site (gh-pages branch)
    npm test                 # bots play the game through the real inputs

## Controls
| | Touch | Keyboard |
|---|---|---|
| Steer / paddle | left thumb, stick appears where you press | arrows or WASD |
| Paddle harder in the water, pop up on the wave, pump while riding | PADDLE / POP UP / PUMP | Space or J |
| Stall for the barrel, grab in the air, duck-dive in the water | STALL / GRAB / DUCK | Shift or K |
| Pause, restart, slow-mo, debug, dev panel, mute | top right (first two + DEV) | P, R, T, B, Tab, M |

Catching: paddle to the TAKE-OFF marker, keep paddling as the wave arrives (stick, button or both), then press as the ring
closes on the surfer. A perfect pop-up is the fastest drop; early, late or no press still gets you up, but slower.

On a phone: swipe or drag anywhere to steer, tap anywhere to paddle, pop up, pump, or grab in the air. The buttons do the same jobs. Upright and sideways are both framed for play: turn the phone, or tap TURN if rotation is locked.

The stick points where the board should go. Let go and the surfer trims on their own.
Leaving a wave: hold stall and go up and over the back. Once CLOSEOUT is called, going up is enough.
In the barrel: let go to drift deeper, point down the line to hold, pump to drive out.
In the air: left/right spins, up/down flips, let go to spot the landing. Grab with the stick up = superman, down = tail, back = method, otherwise indy.

## How it fits together
- `src/config.js` every tunable; the dev panel is generated from it
- `WAVES` in `src/config.js` the kinds of wave: sections, feel, board, framing, look and goal. `SECTIONS` is what a stretch of wave can be
- `src/surfer/goal.js` what each wave asks for, three stars. `src/render/looks.js` places and the clock: 24 h of sky, sun, moon and light
- `src/wave/profile.js` cross-section keyframes, by a section's age since its lip pitched
- `src/render/track.js` the line the board cuts in the water; `actor.js` `contact()` is where the board meets the wave
- `src/wave/wave.js` the wave's life: peel, sections, closeout; builds the mesh and answers physics queries
- `src/surfer/` movement and state machine, trick names and combos, poses. No DOM or drawing
- `src/render/` WebGL shaders, spray, surfer rasteriser. `src/ui/` touch, HUD, dev panel, sound

The renderer and the physics read the same wave object, so the collision surface is what you see.
