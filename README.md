# Heartbeat Battle — cute fighting games made from code alone

English · [한국어](README.ko.md)

A 1v1 fighting game and a four-player platform fighter built with three.js. Twelve characters, twelve home stages, every effect and every sound are generated in code. There are no image, 3D model or sound files: faces, hair, skirts, animal hoodies, a baseball bat and a volleyball are all written as functions.

Play: https://heartbeat.neonprecinct.com

![The twelve characters](docs/img/cast.jpg)

| | |
|---|---|
| ![Character select](docs/img/select.jpg) | ![Stages](docs/img/stages.jpg) |

## The game
- **12 characters**, each with three light attacks that chain, a heavy attack, an air attack, two specials and a super with a cut-in. Kicks, fireballs, a magic wand, heart landmines, a fox spirit's blue foxfire, a baseball bat that hits real baseballs, volleyball serves and spikes, a star-fairy's boomerang.
- **Arcade ladder**: six random opponents (the first four at normal difficulty, then a little harder), then the boss Max, then his big brother Max T who comes for revenge. Max T's super is a tag-team move: his little brother jumps in from off screen and they slam you together.
- **Clear it** and you go back to your own home stage for fireworks, and the two wrestlers become playable.
- Each character fights on the **opponent's home stage**: rooftop, boxing gym, castle, neon street, park, moon, shrine, galaxy, ballpark, gym and two wrestling rings.
- Korean, English and Japanese. The first visit follows the browser language; the choice is remembered.
- Phones: on-screen stick and buttons, full screen on start. Desktop: keyboard.

| Key | Action |
|---|---|
| A / D or ← / → | Move (hold away from the opponent to guard) |
| W, ↑ or Space | Jump |
| J / K | Light / heavy |
| U / I | Special 1 / special 2 |
| L or O | Super (when the pink meter is full) |

## Heartbeat Smash — the same cast, knocked off the stage
A second game in the same repo (`src/smash/`), in the style of platform fighters like MultiVersus and Smash Bros. Same characters, moves, sounds and effects; different rules.

Play: https://heartbeat.neonprecinct.com/smash/

![Heartbeat Smash](docs/img/smash.jpg)

- **Knock them out of the arena.** Hits raise a damage percentage instead of draining a health bar; the higher it is, the farther the next hit sends you. Fly past the edge of the screen and you lose one of three stocks.
- **Up to four players**: 1 vs 1, three- or four-player free-for-all, or **2 vs 2 teams** (you and a CPU partner against two CPUs). No friendly fire.
- **A floating island** with three pass-through platforms. Double jump, a recovery move in the air, fast fall, ledge hanging, drop through platforms.
- **Shield, grab, dodge.** Hold shield to block (the bubble shrinks and breaks into a dizzy stun), attack while shielding to grab and throw, roll, spot dodge and air dodge.
- **Items**: heart (heals damage), bomb (pick up and throw), star (brief invincibility), glowing orb (fills the super meter).
- **Team moves** in 2 vs 2: pull a teammate back from off stage with a heart rope, a per-character support (shield, heal, power, speed or a star) and a high five. CPU partners use them too.
- Landscape only on phones; on slow devices it lowers the glow and then the resolution on its own.

| | |
|---|---|
| ![Team match](docs/img/smash-team.jpg) | ![High five](docs/img/smash-highfive.jpg) |

| Key | Action |
|---|---|
| A / D or ← / → | Move |
| W, ↑ or Space | Jump, again in the air for a double jump |
| S or ↓ | Drop through a platform, fast fall |
| J / K | Light / heavy (while shielding: grab) |
| U / I | Special 1 / special 2 (in the air: recovery) |
| L or O | Super |
| H or Shift | Shield (in the air: air dodge) |

## How the characters are made
Every body is **lofted**: a path runs along each bone, and at points along that path a cross-section is given as width, front depth, back depth and roundness (a superellipse). Torso, limbs, sleeves, skirts, hair strands, ears and tails are all lofts. The lofts that make up the skin are joined into one surface through a smooth union of their distance fields and meshed with surface nets; everything else (hair, ribbons, the bat) stays a separate clean tube.

- **Proportions** come from cross-section tables measured on MPFB2 human models (CC0), then reshaped to a 5.6-heads-tall cartoon figure. Waist slightly in, hips slightly out.
- **Colour** is painted by functions into each loft's tile of a 2048² texture atlas: stripes, numbers on jerseys, pinstripes, seams, shading in folds.
- **Faces** are 2D distance functions (after Inigo Quilez's formulas) drawn into a face texture: eyes with irises, highlights and thick lashes, brows, mouths, blush. Each face has normal, blink, hurt and happy versions.
- **Skin weights** come from which bones' lofts each surface point is closest to, so arms, skirts and hair bend with the bones they belong to.
- **Hands** are three pre-sculpted shapes (fist, open, pointing) swapped per pose.
- **Motion** is hand-keyed joint angles (`src/moves.js`), with feet kept on the ground and spring bones on hair, ears and tails.

More detail in [docs/techniques.md](docs/techniques.md).

![Max T's tag-team super](docs/img/brother-buster.jpg)

## Getting started
```
npm install
npm run build      # dist/heartbeat.html and dist/heartbeat-smash.html — one file each (about 1.5 MB), bodies are computed in the browser
npm run site       # site/ and site/smash/ — bakes the bodies first (about 2 minutes), then builds the web versions
```
`dist/heartbeat.html` opens straight from disk. It computes each character in a Web Worker the first time it is needed, which takes a few seconds per character on a phone.
`npm run site` runs the same body code in Node ahead of time (`tools/bake.mjs` → `data/<name>.json`, 1.2–1.6 MB each) and puts it next to the page, so the web version only downloads the characters a match needs. Upload `site/` to any static host.

## Layout
```
src/
  game.js        the game: fighters, moves and hitboxes, AI, camera, HUD, menus, opening, ladder, ending
  smash/         Heartbeat Smash: its own game.js (platforms, % knockback, stocks, shield/grab, items, teams),
                 stage.js (floating-island version), i18n.js and index.html; everything else is shared
  moves.js       every animation as keyframed joint angles
  look.js        what each character looks like: proportions, outfits, hair, colours, faces
  girl.js        assembles a character: body + head + hair + clothes + face, skeleton and springs
  loftkit.js     lofts, smooth union, surface nets, skin weights, texture atlas
  bodykit.js     the human body from cross-section tables (femTable.json, maleTable.json)
  hand.js        fist / open / pointing hands
  blob.js        round mascot bodies (Mochi, Poyong)
  bunny.js       animal-hoodie bodies (Luna, Haru); animal.js has ears and tails
  cuteface.js    rin_eyes.js  sdf2d.js   faces drawn with 2D distance functions
  stage.js       the twelve stages (sky shader, floor, ring ropes, ambient particles, light shafts)
  fx.js          particles, slashes, rings, beams, hit sparks, cut-ins
  audio.js       synthesized sound effects and music
  i18n.js        Korean / English / Japanese
  bodies.live.js compute bodies in a Web Worker (worker.js)   ← single-file build
  bodies.data.js load baked bodies from d/<name>.json         ← web build
  busts.json     the select-screen portraits (rendered by the game itself, WebP, 140 KB)
  index.html     page shell, styles, touch controls
tools/
  build.mjs      bundle with esbuild
  bake.mjs       bake bodies in Node
docs/            techniques and screenshots
```

## Test URL parameters
`?auto=1` CPU vs CPU · `?p=rin&vs=maya` straight into a match · `?th=shrine` force a stage · `?skill=0.7` CPU strength (0–1) · `?lang=ja` language · `?unlock=1` show the hidden characters

Smash only: `?n=3` number of players · `?team=1` 2 vs 2 · `?vs=maya,luna,soi` pick the CPUs · `?noitem=1` no items

## Good to know
- `look.js` still holds design samples that are not in the game (alternative eyes, three animal hoodies, two more mascots). They show what the parameters can do; the bake only builds the twelve characters in the game.
- The select-screen portraits are stored pictures, but they are pictures the game drew of its own characters; they are kept so the menu appears without computing every body first.
- Shader (GLSL) strings have long lines. The JavaScript is formatted; the shader strings are left as written.
- On slow devices the effect glow switches itself off. Feel on phones varies by device and hasn't been checked across many.
- Test bots and screenshot scripts used during development are not included.

## Origins
This is a sibling of [extreme](https://github.com/psxbgc-creator/extreme), five sports games made the same way. The idea of games made from code alone started from [Cold Smoke](https://github.com/huiskylabs/cold-smoke).

## License
MIT — see [LICENSE](LICENSE). Code and data from other projects are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
