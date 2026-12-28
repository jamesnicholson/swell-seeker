# Milestone 1 plan and status

Engine decision (2026-12-28): browser instead of Unity for now. View decision: looking at the wave face from the
water, so left/right, cutbacks and barrels all work; a side-on cross-section cannot offer them.

| Stage | Status |
|---|---|
| 1 Ocean and procedural wave | built |
| 2 Lip, barrel, whitewater | built |
| 3 Pixel surfer and poses | built; redrawn 2026-12-28: sits astride with a real waterline, idle behaviour, sprung joints, face and gaze |
| 4 Paddling and wave catching | built; reworked 2026-12-28: timed pop-up, power strokes, no snap onto the wave, reasons for a miss |
| 5 Riding physics | built |
| 6 Turns, carving, pumping | built |
| 7 Barrel riding | built |
| 8 Airs, tricks, landings | built |
| 9 Wipeout, recovery, effects | built |
| 10 Polish and Android testing | **open**: not yet run on a real phone; feel needs hands-on tuning |

Art lives in three places: poses and idle timing in `src/surfer/pose.js`, the surfer's palette and waterline in
`src/render/sprite.js`, sea, sky, sun and land in `src/render/shaders.js`. None of it feeds back into the physics.

Take-off tuning lives at the top of `src/surfer/surfer.js` (`CRUISE`, `POP_OPEN`, `POP_AUTO`, `DROPS`).

Not built: a wave reforming after it breaks, nested wave sets, saved tuning presets.
Out of scope for this milestone: shops, inventory, quests, characters, progression.
