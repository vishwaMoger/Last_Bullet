# Ricochet Rangers

A 2D ricochet trick-shot puzzle game for the browser, playable on desktop and on phones in landscape.

A zombie outbreak has hit the kingdom. You are a ranger with a cork rifle and only a few bullets per level. Bounce shots off stone and metal, knock over planks, cut ropes, set off TNT and fire through portals until every zombie is down.

## Features

- **32 hand-built levels across 4 worlds**
  - Mossy Meadow: ricochets, multi-kills, toppling wood, glass.
  - Dustbowl Dunes: TNT, ropes, bulletproof robots, civilians you must not hit, domino chains.
  - Frosty Keep: portals, metal deflectors and combo puzzles.
  - Twilight Hollow: prisms that split bullets in three, and giant zombies with 3 HP.
- **Instant replay:** re-watch your winning shot with a letterboxed slow-motion camera.
- **15 achievements** with pop-up toasts and a trophy room.
- **5 unlockable heroes** (Rex, Juno, Milo, Bolt and Zed), earned with stars.
- **Weather per world:** pollen, desert dust, snowfall and fireflies.
- **Every level is machine-verified.** `tools/solve.js` brute-forces shot angles to prove each level can be cleared within its par.
- **Real physics** from [Matter.js](https://brm.io/matter-js/). Ricochets use exact raycasting, so the bounce is the same every time you take the shot.
- **Stars:** three stars for clearing a level at par.
- **Polish:** parallax backgrounds, slow-motion on the final kill, hit-stop, trick-shot callouts, camera follow, screen shake, combo popups, ragdolls, flinching enemies, sound effects and music.
- **Responsive:** works with touch and mouse, and with the keyboard (arrows to aim, Space to fire, R to restart, Esc to pause).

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
| `tools/build_assets.py` | Rebuilds `assets/` from the original CC0 packs |

### Level format

```js
{
  name: 'Kaboom!', world: 'desert', shots: 3, par: 1, hero: [130, 640],
  ground:  [[x, y, w, h]],                        // terrain rectangles
  blocks:  [{ m: 'stone'|'metal'|'wood'|'glass'|'tnt'|'prism', x, y, w, h, a, s, shape }],
  enemies: [['z'|'r'|'c'|'b', x, feetY]],         // zombie, robot, civilian, giant
  ropes:   [[anchorX, anchorY, blockIndex]],
  portals: [[x1, y1, facingDeg1, x2, y2, facingDeg2, colour]],
}
```

To check your edits, run `node tools/solve.js all`. Each level should report `OK`.

## Credits

See [CREDITS.md](CREDITS.md). All art, sound and music is CC0.
