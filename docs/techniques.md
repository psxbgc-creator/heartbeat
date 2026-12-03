# Techniques used

How the characters, stages and effects are made, and where each piece lives.

## Characters

### Lofts (`src/loftkit.js`)
A loft is a path (usually along one or two bones) plus a list of cross-sections along it. Each cross-section is `[distance along the path, half width, front depth, back depth, roundness]`; the outline is a superellipse, so roundness 2 is an ellipse and higher values get boxier. Between keys the values are interpolated smoothly, and a `shift` function can push the centre sideways (a belly, a bent knee).

| What | How |
|---|---|
| One skin | The lofts that form the body are turned into distance fields and joined with a smooth minimum (`blendK`), so shoulders, hips and the neck flow into each other. The joined field is meshed once with surface nets on a 8 mm grid |
| Separate pieces | Hair strands, bangs, ribbons, a cap brim, a bat are `solo` lofts: clean tubes meshed directly, not blended into the skin |
| Legs | The two thighs are kept in separate blend groups (`sep`) so they never melt together at the crotch |
| Ownership | Every triangle belongs to one loft (for its colour). A majority vote over neighbours smooths the borders so seams don't zig-zag |
| Colour | Each loft gets a tile of a 2048² atlas. A colour function `(position along the path, angle around it, point)` paints it: jersey stripes and numbers, pinstripes, seams, fold shading |
| Skin weights | A surface point takes weights from the bones of the lofts it is close to, faded by distance. Arms bend with the arm, a skirt follows the hips and thighs |

### Body (`src/bodykit.js`, `src/girl.js`)
- Proportions come from tables measured on MPFB2 human models: width and depth of the torso every few centimetres from hip joint to neck, and of each limb along its bone. Several tables can be mixed (`mixTable`).
- `girl.js` rescales that body to about 5.6 heads tall, adds the head, neck, hair, clothes and face, builds the skeleton and the spring bones.
- Body shape is a few numbers: `waistIn`, `hipOut`, `glute`, `thighOut`, `legSpread`, plus `front` / `back` depth curves.

### Clothes and hair (`src/look.js`)
Every character is a spec: palette, proportions, colour functions per body part, and extra lofts.

| What | How |
|---|---|
| A-line skirts | A loft from the waist down whose cross-section widens smoothly, with a flat hem so the legs show below |
| Puff sleeves, collars, belts | Painted on the torso or sleeve tile by height and angle, sometimes with a small extra loft for volume |
| Bangs | Solo lofts per strand, tips split into points |
| Animal hoodies (`bunny.js`, `animal.js`) | The hood is part of the head; ears and tails are lofts with spring bones |
| Round mascots (`blob.js`) | One ball loft for the body with stubby limbs, the face painted on the ball |
| Equipment | Nari's bat is a solo loft on the right hand bone; Soi's volleyball is a sphere that follows her left hand and leaves it when she serves |

### Faces (`src/cuteface.js`, `src/rin_eyes.js`, `src/sdf2d.js`)
Faces are drawn into a 512² texture with 2D distance functions: ellipses for eyes and irises, arcs for lashes and brows, a heart for heart-shaped pupils. Distances give even line thickness and smooth edges. Four versions are drawn per character (normal, blink, hurt, happy) and swapped at runtime.

### Motion (`src/moves.js`, `src/anim.js`)
- Every move is a list of keyframes of joint angles with easing (`A(duration, keys)`), built from small helpers so a pose reads like `T(-56, 8, 6)` for the torso twist and lean.
- The poser keeps the lower foot on the floor.
- Hair, ears and tails swing on spring bones.

## Fighting (`src/game.js`)
| What | How |
|---|---|
| Moves | Each move names its animation and lists hit windows `{ time, duration, box, damage, level, knockback }`, optional chains into the next move, movement, and a function for special behaviour |
| Supers | A freeze with a cut-in band, then usually a "lock": the opponent is held while a scripted sequence plays |
| Projectiles | Fireballs, foxfire that weaves, a star boomerang that comes back and hits twice, real sphere baseballs and volleyballs that spin and bounce |
| Tag-team super | Max T's super creates a second Max, who leaps in from off screen; the two play the same lift-and-slam animation from opposite sides |
| AI | Reads distance and the opponent's state; one number (`skill`) sets reaction time and how often it blocks and punishes |

## Stages (`src/stage.js`)
| What | How |
|---|---|
| Sky | One shader with a function per theme: crowd stands, castle walls, neon signs, torii gates and maple leaves, planets, scoreboard and floodlights |
| Floor | One shader, themed: ring canvas, field and dirt, gym boards with court lines, stone, grass |
| Ambient particles | 260 points in one draw call; a per-theme kind (fireflies, petals, leaves, rain, confetti, twinkling stars, embers) is chosen in the shader |
| Depth | A haze strip where floor meets background, light shafts over the rings, ballpark and gym |

## Effects (`src/fx.js`)
| What | How |
|---|---|
| Particles and shapes | Pooled particles (glow, flame, star, heart, petal, streak) and quads (slash, ring, burst, beam, star, magic circle) drawn with shaders |
| Glow | Only the effects layer is rendered again at half size, blurred twice at quarter size and added on top, so fire and slashes glow while characters stay crisp. Turned off automatically if frames get slow |
| Hit feel | Hit-stop, camera shake, slow motion on knockouts and supers, a screen flash, combo counter |
| Ending | Fireworks are rings of glowing particles with drag and gravity |

## Opening and menus (`src/game.js`, `src/index.html`)
- The opening is a 2D canvas: hearts pop in until they cover the screen, burst outward, and a big heart beats behind the title. The 3D scene pauses while it plays.
- Character portraits are rendered by the game from its own characters (`makeBust`) and stored in `src/busts.json`, so the select screen appears without computing every body.
