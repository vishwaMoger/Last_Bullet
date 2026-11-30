# Last Bullet

A side-view, pixel-art ricochet trick-shot puzzle game for the browser, playable on desktop and on phones in landscape.

The dead are rising in a neon-gothic city. You are a monster hunter with a plasma pistol and only a few shots per level. Bounce shots off stone and metal, knock over crates, cut chains, set off barrels and fire through portals until every skeleton is down.

## Features

- **60 hand-built levels across 5 worlds**, each set at day, dusk or night
  - Neon Rooftops: ricochets, multi-kills, toppling crates, glass.
  - Wildwood: sunlit forests, sea cliffs and mountain sunsets; rope-hung logs, rolling boulders, rockslides and a keeper to protect.
  - Old Town: explosive barrels, chains, bulletproof sentries, townsfolk you must not hit, domino chains.
  - The Graveyard: portals, metal deflectors and combo puzzles under a blood moon.
  - Red District: soul crystals that split bullets in three, and bone brutes with 3 HP.
- **Dynamic lighting:** a real-time 2D light map with shadow casting. The bullet, muzzle flashes and explosions throw moving shadows, and neon signs, street lamps and crystals light the scene.
- **Side-view pixel art** with layered parallax, rain, embers, wisps and ash, and skeletons that rise out of the ground and shatter into bone fragments when hit.
- **Plays in portrait and landscape** on phones, with a sci-fi sprite UI. Pinch with two fingers (or use the mouse wheel) to zoom and pan; one finger aims.
- **Instant replay:** re-watch your winning shot with a letterboxed slow-motion camera.
- **15 achievements** with pop-up toasts and a trophy room.
- **Unlockable hunter:** Kade, earned with stars.
- **Fits every screen:** each level is framed to fill the available space on phones (portrait and landscape), tablets and ultra-wide monitors.
- **Every level is machine-verified.** `tools/solve.js` brute-forces shot angles to prove each level can be cleared within its par.
- **Real physics** from [Matter.js](https://brm.io/matter-js/). Ricochets use exact raycasting, so the bounce is the same every time you take the shot.
- **Stars:** three stars for clearing a level at par.
- **Polish:** parallax backgrounds, slow-motion on the final kill, hit-stop, trick-shot callouts, camera follow, screen shake, combo popups, ragdolls, flinching enemies, sound effects and music.
- **Responsive:** works with touch and mouse, and with the keyboard (arrows to aim, Space to fire, R to restart, P to pause).

## Ads

`src/ads.js` is one ad API with two backends: the Playgama Bridge SDK when the host page has loaded it, and a
clearly labelled placeholder ad everywhere else, so every flow can be tested.

- **+1 Bullet** (rewarded): out of ammo? Watch an ad and carry on, once per attempt, never after a civilian is hit.
- **Show me the shot** (rewarded, after 2 fails): the level restarts with the verified winning shot drawn as a golden
  ghost path. The paths come from the solver: `node tools/solve.js all --json=sol.json && node tools/hints.js sol.json`.
- **Skip level** (rewarded, after 3 fails): unlocks the next level without stars.
- **Between levels** (interstitial): on Next / Levels / Title after a win, never in the first four levels or after a loss;
  the SDK decides how often. The game pauses and goes silent while any ad is open.

## Run it

It is a static site with no build step.

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

Developer URL options:
- `?level=7` jumps straight to a level.
- `?unlock=1` unlocks every level.
- `?level=3&auto=-18` auto-fires the listed angles, in degrees.

## Project layout

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | Page shell and the raster 9-slice UI |
| `src/sim.js` | Core simulation: physics world, bullet raycasting, kills, explosions, win/lose. Has no DOM code, so it also runs in Node. |
| `src/levels.js` | All level data |
| `src/render.js` | Canvas renderer: parallax layers, blocks, characters, effects |
| `src/main.js` | Screens, input, game loop, camera direction, progress saving |
| `src/audio.js` | Sound effects (WebAudio) and music |
| `tools/solve.js` | Level solver (multi-threaded beam search over shot angles) |
| `tools/trace.js` | Prints the event log for a given shot sequence |
| `tools/shot.js`, `tools/sheet.js` | Playwright screenshots and level contact sheets |
| `tools/build_px.py` | Rebuilds `assets/` from the original packs: slices sprites, cuts the aiming arms, builds animation strips, draws pixel icons |

### Level format

```js
{
  name: 'Kaboom!', world: 'desert', shots: 3, par: 1, hero: [130, 640],
  ground:  [[x, y, w, h]],                        // terrain rectangles
  blocks:  [{ m: 'stone'|'metal'|'wood'|'glass'|'tnt'|'prism', x, y, w, h, a, s, shape }],
  enemies: [['z'|'r'|'c'|'b', x, feetY]],         // skeleton, sentry, townsperson, bone brute
  ropes:   [[anchorX, anchorY, blockIndex]],
  portals: [[x1, y1, facingDeg1, x2, y2, facingDeg2, colour]],
}
```

To check your edits, run `node tools/solve.js all`. Each level should report `OK`.

## Credits

See [CREDITS.md](CREDITS.md). All art, sound and music is CC0.
