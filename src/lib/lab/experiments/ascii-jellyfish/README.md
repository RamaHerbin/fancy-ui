# ASCII Jellyfish

A procedural jellyfish drawn only with monospace glyphs on a dark teal grid. The bell
pulses, eight tentacles trail and sway, and the creature swims away from the pointer.

## Technique

- **Sim (`sim.ts`)**: a fixed 60 Hz step with an accumulator.
  - The body is a point with velocity, a heading angle and an angular spring.
  - The pulse follows a contraction curve: a fast close (30 % of the period) and a
    smooth release. Thrust comes only from the rising edge of the contraction, so the
    animal moves in strokes and glides between them.
  - Steering mixes a slowly roaming target, soft walls, a flee vector from the pointer
    and keyboard nudges. While calm, the heading is clamped to ±18° from vertical.
    Fear lifts that clamp, drops the roaming target and shortens the period, so a
    frightened animal leaves in a straight line, away from the pointer.
  - The tentacles are eight verlet chains of 22 points: four long marginal tentacles
    and four frilled oral arms. Each point keeps its verlet inertia (damping 0.9), then
    eases toward a target one segment from its parent, along a trailing angle plus a
    small travelling wave. That angular spring is 3× stiffer at the root than at the
    tip. The trailing angle sits behind the bell, and bends toward "behind the motion"
    only while the bell travels forward, so the passive sink between strokes cannot
    flip the tentacles up. Fear raises the spring gain (×2.6) and narrows the splay,
    so the whole bundle streams back toward the pointer.
  - Constraints: a follow-the-leader pass keeps each segment's length and limits the
    bend to 25° per segment and 45° off the trailing axis, so a chain cannot loop.
    Nodes that enter the bell SDF are pushed out: below the rim near the margin, or
    radially when they are up in the crown. Anchors sit on the scalloped rim and move
    with the pulse.
- **Renderer (`render.ts`)**: a density field with one value per character cell (8 × 14
  px by default).
  - The bell is a polar SDF: a squashed disc with a 14-lobe scallop, cut by a wavy rim
    that hangs lower at the sides than in the middle. It is scaled by the pulse (width
    −35 %, height +20 %), and at peak contraction the lobes and the rim scallops deepen
    and bunch. Its shading combines lambert light from the upper left, a fresnel rim,
    four gonad lobes, radial canals, per-cell hash noise and a slow texture in the
    bell's polar frame (concentric rings plus faint meridians), so the stripes follow
    the dome's curvature. The subumbrella half near the margin is 40 % darker and a
    bright lip traces the rim, so the opening stays readable at any tilt.
  - Tentacles are capsule SDFs splatted along each segment's bounding box, with noise
    that leaves gaps so they read as ragged ribbons.
  - Click rings, drifting specks and a faint glyph ring at the pointer (shown while it
    is within reach of the creature) are splatted into the same field.
  - Density picks a glyph from ` .:-=+*#%@`. A per-cell fringe value picks one of 8
    colour bands, from pale aqua at the core through teal to the fringe colour. The
    densest core cells use a lit block tile.
  - Tiles are pre-rendered once into an atlas (10 glyphs + 2 block tiles × 8 bands) and
    blitted with `drawImage`.
  - Glow: the frame is downsampled to 1/4 and then 1/12. The wide blur is folded into
    the tight one, and the result is added back once with `globalCompositeOperation =
"lighter"`.
  - The field gradient and the cell grid are CSS backgrounds on the canvas, so the
    canvas carries light only.

## Tunables

| key        | what                                      | default   |
| ---------- | ----------------------------------------- | --------- |
| `pulse`    | pulse period in seconds (1.6–5)           | 2.6       |
| `cell`     | cell width in px (6–14); height is 1.75 × | 8         |
| `reach`    | tentacle length multiplier (0.5–1.6)      | 1         |
| `skittish` | flee strength and fear response (0–2)     | 1         |
| `glow`     | additive glow amount (0–1.5)              | 0.85      |
| `fringe`   | colour of the outer glyph bands           | `#8f6bff` |

## Interaction

- Pointer and touch: the creature steers away and gets a direct push when the pointer
  comes within about 3.4 bell radii.
- Click, Space or Enter: a strong stroke that always drives upward, plus an expanding
  ring of glyphs.
- Arrow keys, with the canvas focused: nudge the creature. These keys are kept from the
  stage's previous/next navigation while the canvas has focus.
- Reduced motion: a composed still pose with the bell upright and the tentacles fanned.
  The loop does not run: one frame is painted, and again only when a control changes.
  There is no swimming, pointer chase or input.
- Inactive: the loop stops and the last frame stays on the canvas.

## Cost

At 1440 × 900, the field is 180 × 64 cells. Each frame stamps the bell's bounding box
and about 170 capsules, then blits about 1–3 k tiles. Headless Chromium with software
rasterisation measured about 2.4 ms of script per frame and ran at about 57 fps. Most of
the remaining task time is software compositing of the blits and the glow pass. A GPU
canvas should be well under budget. DPR is capped at 2.

## Limits

- Glyph metrics come from the platform monospace stack (`ui-monospace`, Menlo,
  Consolas…). The look shifts slightly between systems.
- The glow comes from bilinear downsampling, not a true gaussian. At large `cell`
  values it can show soft blocky halos.
- Tentacles do not collide with each other, so two chains can still cross. The bell
  push-out works per node, so a segment between two nodes can graze the rim during
  a sharp turn.
- When fleeing sideways, the bell turns up to ~90°. Seen side-on it reads as a
  flattened dome with a comet tail, not a top-down jellyfish.
- The page background is not themed: the experiment paints its own field
  (`background: "own"`).
